/**
 * Thin wrapper around the Socket.IO server so REST controllers can push real-time events.
 * Rooms:  user:<userId>  (all devices of a user)   conv:<conversationId>  (all members of a chat)
 */
let io = null;

const presence = new Map(); // userId -> Set<socketId>

module.exports = {
  setIO(instance) {
    io = instance;
  },
  getIO: () => io,

  toUser(userId, event, data) {
    if (io) io.to(`user:${userId}`).emit(event, data);
  },
  toUsers(userIds, event, data) {
    if (io && userIds.length) io.to(userIds.map((id) => `user:${id}`)).emit(event, data);
  },
  toConversation(conversationId, event, data) {
    if (io) io.to(`conv:${conversationId}`).emit(event, data);
  },
  joinConversation(userIds, conversationId) {
    if (!io) return;
    for (const id of userIds) io.in(`user:${id}`).socketsJoin(`conv:${conversationId}`);
  },
  leaveConversation(userIds, conversationId) {
    if (!io) return;
    for (const id of userIds) io.in(`user:${id}`).socketsLeave(`conv:${conversationId}`);
  },
  disconnectUser(userId) {
    if (io) io.in(`user:${userId}`).disconnectSockets(true);
  },

  // ---- presence ----
  addSocket(userId, socketId) {
    const key = String(userId);
    if (!presence.has(key)) presence.set(key, new Set());
    const set = presence.get(key);
    set.add(socketId);
    return set.size === 1; // true → user just came online
  },
  removeSocket(userId, socketId) {
    const key = String(userId);
    const set = presence.get(key);
    if (!set) return false;
    set.delete(socketId);
    if (set.size === 0) {
      presence.delete(key);
      return true; // user went offline
    }
    return false;
  },
  isOnline: (userId) => presence.has(String(userId)),
  socketsOf: (userId) => [...(presence.get(String(userId)) || [])],
};
