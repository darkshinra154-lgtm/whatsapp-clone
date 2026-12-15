/** Notifications, calls history, global search and uploads. */
const { isValidObjectId } = require('mongoose');
const env = require('../config/env');
const { Notification, Call, User } = require('../models');
const { notFound } = require('../utils/AppError');
const { serializeNotification, publicUser, mediaOut } = require('../services/serialize');
const { processUpload } = require('../services/media.service');
const { signMediaToken } = require('../utils/tokens');
const { contactIdsOf, listConversations } = require('../services/conversation.service');
const { searchMessages, escapeRegex } = require('../services/message.service');
const realtime = require('../services/realtime');

// ---------------- Notifications ----------------
async function listNotifications(req, res) {
  const filter = { recipient: req.user._id };
  if (req.query.before && isValidObjectId(req.query.before)) filter._id = { $lt: req.query.before };
  const [items, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ updatedAt: -1 }).limit(50).populate([{ path: 'sender', select: 'name' }, { path: 'conversation', select: 'name type' }]),
    Notification.countDocuments({ recipient: req.user._id, isRead: false }),
  ]);
  res.json({ notifications: items.map(serializeNotification), unreadCount });
}

async function markNotificationRead(req, res) {
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, recipient: req.user._id }, { isRead: true }, { returnDocument: 'after' });
  if (!n) throw notFound('Notification not found');
  res.json({ ok: true });
}

async function markAllNotificationsRead(req, res) {
  await Notification.updateMany({ recipient: req.user._id, isRead: false }, { isRead: true });
  realtime.toUser(req.user._id, 'notification:read', { all: true });
  res.json({ ok: true });
}

async function deleteNotification(req, res) {
  await Notification.deleteOne({ _id: req.params.id, recipient: req.user._id });
  res.json({ ok: true });
}

async function clearNotifications(req, res) {
  await Notification.deleteMany({ recipient: req.user._id });
  res.json({ ok: true });
}

// ---------------- Calls ----------------
async function callHistory(req, res) {
  const me = req.user._id;
  const calls = await Call.find({ $or: [{ caller: me }, { receiver: me }], status: { $ne: 'ringing' } })
    .sort({ startedAt: -1 })
    .limit(100)
    .populate('caller receiver', 'name username avatar privacy lastSeen');
  const contactIds = await contactIdsOf(me);
  res.json({
    calls: calls.map((c) => {
      const outgoing = String(c.caller._id) === String(me);
      return {
        id: String(c._id),
        type: c.type,
        status: c.status,
        direction: outgoing ? 'outgoing' : 'incoming',
        peer: publicUser(outgoing ? c.receiver : c.caller, me, contactIds),
        conversationId: String(c.conversation),
        startedAt: c.startedAt,
        duration: c.duration,
      };
    }),
  });
}

function iceConfig(req, res) {
  const iceServers = [{ urls: env.STUN_URLS }];
  if (env.TURN_URLS.length) iceServers.push({ urls: env.TURN_URLS, username: env.TURN_USERNAME, credential: env.TURN_CREDENTIAL });
  res.json({ iceServers, turnConfigured: env.TURN_URLS.length > 0 });
}

// ---------------- Search ----------------
async function globalSearch(req, res) {
  const q = req.q.q;
  if (!q) return res.json({ users: [], chats: [], groups: [], messages: [] });
  const rx = new RegExp(escapeRegex(q), 'i');
  const [convs, users, messages, contactIds] = await Promise.all([
    listConversations(req.user._id),
    User.find({ _id: { $ne: req.user._id }, $or: [{ name: rx }, { username: rx }, { email: q.toLowerCase() }, { phone: q.replace(/[\s\-()]/g, '') }] }).limit(20),
    searchMessages(req.user._id, q, req.query.conversationId),
    contactIdsOf(req.user._id),
  ]);
  const chats = convs.filter((c) => c.type === 'private' && rx.test(c.name));
  const groups = convs.filter((c) => c.type === 'group' && (rx.test(c.name) || rx.test(c.description || '')));
  const chatUserIds = new Set(chats.map((c) => c.otherUserId));
  res.json({
    chats,
    groups,
    users: users.map((u) => publicUser(u, req.user._id, contactIds)).filter((u) => !chatUserIds.has(u.id)),
    messages,
  });
}

// ---------------- Uploads ----------------
async function uploadFile(req, res) {
  const media = await processUpload(req.file, { purpose: 'message', duration: req.body?.duration });
  res.status(201).json({ media: mediaOut(media), mediaToken: signMediaToken(media, req.user._id) });
}

module.exports = {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  clearNotifications,
  callHistory,
  iceConfig,
  globalSearch,
  uploadFile,
};
