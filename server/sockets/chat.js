const { Types } = require('mongoose');
const { Conversation, Message } = require('../models');
const { schemas } = require('../utils/validators');
const svc = require('../services/message.service');
const { statusContext, messageStatus } = require('../services/serialize');
const { AppError } = require('../utils/AppError');

/** Messaging, typing and room events. The sender is always the authenticated socket user (no spoofing). */
module.exports = function registerChatHandlers({ io, socket, user, handler, limit }) {
  const uid = String(user._id);
  const inRoom = (conversationId) => socket.rooms.has(`conv:${conversationId}`);

  socket.on(
    'message:send',
    handler(schemas.sendMessage, async (data) => {
      if (!limit()) throw new AppError(429, 'You are sending messages too fast');
      const message = await svc.sendMessage(user, data);
      return { message, clientId: data.clientId };
    })
  );

  socket.on('message:read', handler(schemas.conversationRef, (d) => svc.markConversationRead(uid, d.conversationId)));

  // Optional explicit delivery acknowledgement from the client
  socket.on(
    'message:delivered',
    handler(schemas.delivered, async ({ conversationId, messageIds }) => {
      if (!inRoom(conversationId)) return {};
      const me = new Types.ObjectId(uid);
      const ids = messageIds.map((id) => new Types.ObjectId(id));
      const res = await Message.updateMany(
        { _id: { $in: ids }, conversation: conversationId, sender: { $ne: me }, 'deliveredTo.user': { $ne: me } },
        { $push: { deliveredTo: { user: me, at: new Date() } } }
      );
      if (res.modifiedCount) {
        const conv = await Conversation.findById(conversationId).populate('participants', 'privacy');
        const updated = await Message.find({ _id: { $in: ids } }, { sender: 1, readBy: 1, deliveredTo: 1, createdAt: 1 }).lean();
        const ctx = statusContext(conv);
        io.to(`conv:${conversationId}`).emit('message:delivered', {
          conversationId,
          updates: updated.map((m) => ({ id: String(m._id), status: messageStatus(m, ctx) })),
        });
      }
      return {};
    })
  );

  socket.on('message:edit', handler(schemas.socketEdit, (d) => svc.editMessage(user, d.messageId, d.text)));
  socket.on('message:delete', handler(schemas.socketDelete, (d) => svc.deleteMessage(user, d.messageId, d.scope)));
  socket.on('message:reaction', handler(schemas.socketReaction, (d) => svc.reactToMessage(user, d.messageId, d.emoji)));

  const typing = (event) => (payload) => {
    const parsed = schemas.typing.safeParse(payload ?? {});
    if (!parsed.success || !inRoom(parsed.data.conversationId)) return;
    socket.to(`conv:${parsed.data.conversationId}`).emit(event, { conversationId: parsed.data.conversationId, userId: uid, name: user.name, kind: parsed.data.kind });
  };
  socket.on('typing:start', typing('typing:start'));
  socket.on('typing:stop', typing('typing:stop'));

  // Re-join a conversation room (e.g. after being added to a group while the event was missed)
  const join = handler(schemas.conversationRef, async ({ conversationId }) => {
    const ok = await Conversation.exists({ _id: conversationId, participants: user._id });
    if (!ok) throw new AppError(404, 'Conversation not found');
    socket.join(`conv:${conversationId}`);
    return {};
  });
  socket.on('group:join', join);
  socket.on('conversation:join', join);
  socket.on(
    'group:leave',
    handler(schemas.conversationRef, async ({ conversationId }) => {
      socket.leave(`conv:${conversationId}`); // stops live updates; use POST /api/groups/:id/leave to exit the group
      return {};
    })
  );
};
