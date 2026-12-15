/**
 * WebRTC call signaling (1-to-1 voice & video).
 * Media flows peer-to-peer; the server only relays offers/answers/ICE candidates and records call history.
 */
const { Call, User } = require('../models');
const { schemas } = require('../utils/validators');
const { AppError } = require('../utils/AppError');
const { getConversationForMember } = require('../services/conversation.service');
const { createCallMessage } = require('../services/message.service');
const { notify } = require('../services/notification.service');
const { mediaOut } = require('../services/serialize');
const realtime = require('../services/realtime');

const RING_TIMEOUT_MS = 45 * 1000;
const sessions = new Map(); // callId -> session
const busy = new Map(); // userId -> callId

const peerInfo = (u) => ({ id: String(u._id), name: u.name, avatar: u.privacy?.profilePhoto === 'nobody' ? null : mediaOut(u.avatar) });

async function finishCall(callId, status, reason) {
  const s = sessions.get(callId);
  if (!s) return;
  sessions.delete(callId);
  clearTimeout(s.timer);
  busy.delete(s.callerId);
  busy.delete(s.calleeId);
  const endedAt = new Date();
  const duration = s.answeredAt ? Math.round((endedAt - s.answeredAt) / 1000) : 0;
  const call = await Call.findByIdAndUpdate(callId, { status, endedAt, duration, endedReason: reason }, { returnDocument: 'after' });
  const payload = { callId, status, reason, duration };
  realtime.toUser(s.callerId, 'call:end', payload);
  realtime.toUser(s.calleeId, 'call:end', payload);
  if (call) await afterCall(call, s.conv);
}

async function afterCall(call, conv) {
  await createCallMessage(conv, call.caller, call).catch(() => {});
  if (call.status === 'missed' || call.status === 'busy') {
    const [caller, callee] = await Promise.all([User.findById(call.caller, { name: 1 }), User.findById(call.receiver, { notificationSettings: 1 })]);
    if (callee?.notificationSettings?.calls !== false) {
      await notify(call.receiver, {
        type: 'call_missed',
        sender: call.caller,
        conversation: call.conversation,
        call: call._id,
        text: `Missed ${call.type} call from ${caller?.name || 'someone'}`,
      });
    }
  }
}

module.exports = function registerCallHandlers({ io, socket, user, handler }) {
  const uid = String(user._id);

  const sessionFor = (callId) => {
    const s = sessions.get(callId);
    if (!s || (s.callerId !== uid && s.calleeId !== uid)) throw new AppError(404, 'Call not found or already ended');
    return s;
  };
  const otherSocket = (s) => (s.callerId === uid ? s.calleeSocket : s.callerSocket);

  socket.on(
    'call:initiate',
    handler(schemas.callInitiate, async ({ conversationId, type }) => {
      const conv = await getConversationForMember(conversationId, uid);
      if (conv.type !== 'private') throw new AppError(400, 'Group calls are not supported yet');
      const calleeId = conv.participants.map(String).find((p) => p !== uid);
      if (!calleeId) throw new AppError(400, 'Nobody to call');
      if (busy.has(uid)) throw new AppError(409, 'You are already in a call');

      const call = await Call.create({ caller: uid, receiver: calleeId, conversation: conv._id, type, status: 'ringing' });
      const callId = String(call._id);
      const callee = await User.findById(calleeId, { name: 1, avatar: 1, privacy: 1 });

      if (!realtime.isOnline(calleeId) || busy.has(calleeId)) {
        const status = busy.has(calleeId) ? 'busy' : 'missed';
        Object.assign(call, { status, endedAt: new Date(), endedReason: status === 'busy' ? 'busy' : 'offline' });
        await call.save();
        await afterCall(call, conv);
        throw new AppError(409, status === 'busy' ? `${callee.name} is on another call` : `${callee.name} is not available right now`);
      }

      const session = { id: callId, callerId: uid, calleeId, callerSocket: socket.id, calleeSocket: null, type, conv, answeredAt: null };
      session.timer = setTimeout(() => finishCall(callId, 'missed', 'no-answer').catch(() => {}), RING_TIMEOUT_MS);
      sessions.set(callId, session);
      busy.set(uid, callId);
      busy.set(calleeId, callId);

      realtime.toUser(calleeId, 'call:incoming', { callId, type, conversationId: String(conv._id), caller: peerInfo(user) });
      return { callId, callee: peerInfo(callee) };
    })
  );

  socket.on(
    'call:accept',
    handler(schemas.callRef, async ({ callId }) => {
      const s = sessionFor(callId);
      if (s.calleeId !== uid || s.answeredAt) throw new AppError(400, 'This call cannot be accepted');
      clearTimeout(s.timer);
      s.answeredAt = new Date();
      s.calleeSocket = socket.id;
      await Call.updateOne({ _id: callId }, { status: 'ongoing', answeredAt: s.answeredAt });
      io.to(s.callerSocket).emit('call:accept', { callId });
      socket.to(`user:${uid}`).emit('call:end', { callId, status: 'ongoing', reason: 'answered-elsewhere' }); // stop ringing on my other devices
      return {};
    })
  );

  socket.on(
    'call:reject',
    handler(schemas.callRef, async ({ callId }) => {
      const s = sessionFor(callId);
      if (s.calleeId !== uid || s.answeredAt) throw new AppError(400, 'This call cannot be rejected');
      await finishCall(callId, 'rejected', 'rejected');
      return {};
    })
  );

  socket.on(
    'call:end',
    handler(schemas.callRef, async ({ callId }) => {
      const s = sessionFor(callId);
      await finishCall(callId, s.answeredAt ? 'completed' : 'missed', s.answeredAt ? 'hangup' : 'cancelled');
      return {};
    })
  );

  // ---- WebRTC signaling relay (only between the two sockets of an answered call) ----
  const relay = (event, schema) =>
    handler(schema, async (data) => {
      const s = sessionFor(data.callId);
      const target = otherSocket(s);
      if (!target) throw new AppError(400, 'Call is not connected yet');
      io.to(target).emit(event, { ...data, from: uid });
      return {};
    });
  socket.on('call:offer', relay('call:offer', schemas.callSignal));
  socket.on('call:answer', relay('call:answer', schemas.callSignal));
  socket.on('call:ice-candidate', relay('call:ice-candidate', schemas.callIce));
  socket.on('call:media-state', relay('call:media-state', schemas.callMediaState));

  socket.on('disconnect', () => {
    for (const s of sessions.values()) {
      const mine = s.callerSocket === socket.id || s.calleeSocket === socket.id;
      if (mine) finishCall(s.id, s.answeredAt ? 'completed' : 'missed', 'disconnected').catch(() => {});
    }
  });
};

module.exports.sessions = sessions;
