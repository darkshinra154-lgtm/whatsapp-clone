const { isValidObjectId, Types } = require('mongoose');
const { Conversation, Message, User } = require('../models');
const { notFound, badRequest } = require('../utils/AppError');
const { serializeConversation } = require('./serialize');
const realtime = require('./realtime');

const USER_FIELDS = 'name username phone avatar about lastSeen isOnline privacy createdAt';
const POPULATE = [
  { path: 'participants', select: USER_FIELDS },
  { path: 'lastMessage', populate: { path: 'sender', select: 'name' } },
];

async function contactIdsOf(userId) {
  const convs = await Conversation.find({ type: 'private', participants: userId }, { participants: 1 }).lean();
  const set = new Set();
  for (const c of convs) for (const p of c.participants) if (String(p) !== String(userId)) set.add(String(p));
  return set;
}

/** Loads a conversation only if the user is a member (prevents access to other people's chats). */
async function getConversationForMember(conversationId, userId, { populate = false } = {}) {
  if (!isValidObjectId(conversationId)) throw notFound('Conversation not found');
  let q = Conversation.findOne({ _id: conversationId, participants: userId });
  if (populate) q = q.populate(POPULATE);
  const conv = await q;
  if (!conv) throw notFound('Conversation not found');
  return conv;
}

/** Earliest message date a member may see (join date or "clear chat" date). */
function visibleSince(conv, userId) {
  const s = (conv.memberSettings || []).find((m) => String(m.user) === String(userId));
  if (!s) return { $gte: new Date(0) };
  if (s.clearedAt && (!s.joinedAt || s.clearedAt > s.joinedAt)) return { $gt: s.clearedAt };
  return { $gte: s.joinedAt || new Date(0) };
}

async function unreadCounts(convs, userId) {
  if (!convs.length) return new Map();
  const uid = new Types.ObjectId(String(userId));
  const rows = await Message.aggregate([
    {
      $match: {
        $or: convs.map((c) => ({ conversation: c._id, createdAt: visibleSince(c, userId) })),
        sender: { $ne: uid },
        type: { $nin: ['system'] },
        deletedForEveryone: false,
        deletedFor: { $ne: uid },
        'readBy.user': { $ne: uid },
      },
    },
    { $group: { _id: '$conversation', count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.count]));
}

async function listConversations(userId) {
  const convs = await Conversation.find({ participants: userId }).populate(POPULATE).sort({ lastMessageAt: -1 }).limit(500);
  const visible = convs.filter((c) => !(c.memberSettings || []).find((m) => String(m.user) === String(userId))?.hidden);
  const [counts, contactIds] = await Promise.all([unreadCounts(visible, userId), contactIdsOf(userId)]);
  return visible.map((c) => serializeConversation(c, userId, { contactIds, unreadCount: counts.get(String(c._id)) || 0 }));
}

async function conversationView(conversationId, userId) {
  const conv = await getConversationForMember(conversationId, userId, { populate: true });
  const [counts, contactIds] = await Promise.all([unreadCounts([conv], userId), contactIdsOf(userId)]);
  return serializeConversation(conv, userId, { contactIds, unreadCount: counts.get(String(conv._id)) || 0 });
}

/** Sends every member their own view of the conversation (names/avatars/settings differ per viewer). */
async function broadcastConversation(conversationId, extraUserIds = []) {
  const conv = await Conversation.findById(conversationId).populate(POPULATE);
  if (!conv) return;
  const ids = [...new Set([...conv.participants.map((p) => String(p._id)), ...extraUserIds.map(String)])];
  await Promise.all(
    ids.map(async (uid) => {
      if (!conv.isMember(uid)) return;
      const contactIds = await contactIdsOf(uid);
      const counts = await unreadCounts([conv], uid);
      realtime.toUser(uid, 'conversation:updated', serializeConversation(conv, uid, { contactIds, unreadCount: counts.get(String(conv._id)) || 0 }));
    })
  );
}

async function findOrCreatePrivate(userId, otherId) {
  if (!isValidObjectId(otherId) || String(otherId) === String(userId)) throw badRequest('Invalid user');
  const other = await User.exists({ _id: otherId });
  if (!other) throw notFound('User not found');
  const key = [String(userId), String(otherId)].sort().join('_');
  let conv = await Conversation.findOne({ privateKey: key });
  if (!conv) {
    try {
      conv = await Conversation.create({
        type: 'private',
        participants: [userId, otherId],
        privateKey: key,
        memberSettings: [{ user: userId }, { user: otherId }],
        createdBy: userId,
      });
      realtime.joinConversation([userId, otherId], conv._id);
    } catch (err) {
      if (err.code !== 11000) throw err;
      conv = await Conversation.findOne({ privateKey: key }); // created concurrently
    }
  }
  const s = conv.settingsFor(userId);
  if (s.hidden) {
    s.hidden = false;
    await conv.save();
  }
  return conversationView(conv._id, userId);
}

const CONV_ACTIONS = ['pin', 'unpin', 'archive', 'unarchive', 'mute', 'unmute', 'clear', 'delete'];

/** Per-user chat management: pin, archive, mute, clear history, delete from list. */
async function updateMemberSettings(conversationId, userId, { action, muteHours }) {
  const conv = await getConversationForMember(conversationId, userId);
  const s = conv.settingsFor(userId);
  const now = new Date();
  switch (action) {
    case 'pin': {
      const pinned = await Conversation.countDocuments({ memberSettings: { $elemMatch: { user: userId, pinnedAt: { $ne: null } } } });
      if (pinned >= 3 && !s.pinnedAt) throw badRequest('You can only pin up to 3 chats');
      s.pinnedAt = now;
      break;
    }
    case 'unpin': s.pinnedAt = null; break;
    case 'archive': s.archived = true; s.pinnedAt = null; break;
    case 'unarchive': s.archived = false; break;
    case 'mute': {
      const hours = Number(muteHours);
      s.mutedUntil = hours > 0 && hours <= 24 * 7 ? new Date(now.getTime() + hours * 3600e3) : new Date('9999-12-31');
      break;
    }
    case 'unmute': s.mutedUntil = null; break;
    case 'clear':
    case 'delete': {
      s.clearedAt = now;
      if (action === 'delete') {
        s.hidden = true;
        s.pinnedAt = null;
        s.archived = false;
      }
      // everything before now counts as read
      await Message.updateMany(
        { conversation: conv._id, sender: { $ne: userId }, 'readBy.user': { $ne: userId } },
        { $push: { readBy: { user: userId, at: now } } }
      );
      break;
    }
    default:
      throw badRequest('Unknown action');
  }
  await conv.save();
  const view = await conversationView(conv._id, userId);
  realtime.toUser(userId, action === 'delete' ? 'conversation:removed' : 'conversation:updated', action === 'delete' ? { id: view.id } : view);
  return view;
}

module.exports = {
  USER_FIELDS,
  POPULATE,
  contactIdsOf,
  getConversationForMember,
  visibleSince,
  unreadCounts,
  listConversations,
  conversationView,
  broadcastConversation,
  findOrCreatePrivate,
  updateMemberSettings,
  CONV_ACTIONS,
};
