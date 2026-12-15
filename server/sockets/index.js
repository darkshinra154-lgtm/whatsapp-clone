const { Server } = require('socket.io');
const env = require('../config/env');
const { Conversation, User } = require('../models');
const { userFromToken } = require('../middleware/auth');
const { tokenFromHeaders } = require('../utils/tokens');
const realtime = require('../services/realtime');
const { markDeliveredOnConnect } = require('../services/message.service');
const registerChatHandlers = require('./chat');
const registerCallHandlers = require('./call');

/** Wraps a handler: validates the payload with zod, catches errors and always answers the ack. */
function handler(schema, fn) {
  return async (payload, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    try {
      const data = schema ? schema.parse(payload ?? {}) : payload;
      const result = await fn(data);
      reply({ ok: true, ...(result || {}) });
    } catch (err) {
      const message = err.issues ? 'Invalid data' : err.expose ? err.message : 'Something went wrong';
      if (!err.expose && !err.issues && !env.isTest) console.error('Socket error:', err);
      reply({ ok: false, error: message });
    }
  };
}

/** Simple per-socket rate limiter (token bucket). */
function rateLimiter(limit, intervalMs) {
  let tokens = limit;
  let last = Date.now();
  return () => {
    const now = Date.now();
    tokens = Math.min(limit, tokens + ((now - last) / intervalMs) * limit);
    last = now;
    if (tokens < 1) return false;
    tokens -= 1;
    return true;
  };
}

/** Presence is only shared with people who have a private chat with the user, according to privacy settings. */
async function broadcastPresence(user, online) {
  if (user.privacy?.online === 'nobody' && online) return;
  const convs = await Conversation.find({ type: 'private', participants: user._id }, { _id: 1 }).lean();
  const io = realtime.getIO();
  if (!io || !convs.length) return;
  const rooms = convs.map((c) => `conv:${c._id}`);
  if (online) io.to(rooms).emit('user:online', { userId: String(user._id) });
  else {
    io.to(rooms).emit('user:offline', {
      userId: String(user._id),
      lastSeen: user.privacy?.lastSeen === 'nobody' ? null : user.lastSeen,
    });
  }
}

function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: env.CLIENT_URLS, credentials: true },
    maxHttpBufferSize: 1e6,
    pingInterval: 20000,
    pingTimeout: 20000,
  });
  realtime.setIO(io);

  // Every connection must carry a valid JWT (httpOnly cookie, or auth.token for API clients/tests)
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || tokenFromHeaders(socket.handshake.headers);
      const user = await userFromToken(token);
      if (!user) return next(new Error('unauthorized'));
      socket.data.user = user;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', async (socket) => {
    const user = socket.data.user;
    const userId = String(user._id);
    socket.join(`user:${userId}`);

    // Register handlers synchronously so no early event is lost
    const ctx = { io, socket, user, handler, limit: rateLimiter(30, 10000) };
    registerChatHandlers(ctx);
    registerCallHandlers(ctx);

    // Join a room for every conversation the user belongs to (rooms = authorization for typing etc.)
    const convs = await Conversation.find({ participants: user._id }, { _id: 1 }).lean();
    for (const c of convs) socket.join(`conv:${c._id}`);

    if (realtime.addSocket(userId, socket.id)) {
      await User.updateOne({ _id: user._id }, { isOnline: true });
      broadcastPresence(user, true).catch(() => {});
    }
    markDeliveredOnConnect(userId).catch((e) => console.error('delivery sync failed', e.message));

    socket.emit('ready', { userId });

    socket.on('disconnect', async () => {
      if (realtime.removeSocket(userId, socket.id)) {
        const lastSeen = new Date();
        await User.updateOne({ _id: user._id }, { isOnline: false, lastSeen }).catch(() => {});
        user.lastSeen = lastSeen;
        const fresh = await User.findById(user._id, { privacy: 1, lastSeen: 1 }).catch(() => null);
        broadcastPresence(fresh || user, false).catch(() => {});
      }
    });
  });

  return io;
}

module.exports = { initSocket };
