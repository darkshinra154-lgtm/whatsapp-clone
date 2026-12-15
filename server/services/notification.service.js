const { Notification, User } = require('../models');
const { serializeNotification } = require('./serialize');
const realtime = require('./realtime');

/**
 * Creates (or, for chat messages, groups into one "3 new messages") an in-app notification
 * and pushes it to the recipient's devices.
 */
async function notify(recipientId, data, { aggregate = false } = {}) {
  let n = null;
  if (aggregate && data.conversation) {
    n = await Notification.findOneAndUpdate(
      { recipient: recipientId, type: data.type, conversation: data.conversation, isRead: false },
      { $set: { sender: data.sender, message: data.message, text: data.text }, $inc: { count: 1 } },
      { returnDocument: 'after', sort: { updatedAt: -1 } }
    );
  }
  if (!n) n = await Notification.create({ recipient: recipientId, ...data });
  await n.populate([{ path: 'sender', select: 'name' }, { path: 'conversation', select: 'name type' }]);
  const out = serializeNotification(n);
  realtime.toUser(recipientId, 'notification:new', out);
  return out;
}

function previewText(msg) {
  switch (msg.type) {
    case 'image': return msg.text ? `📷 ${msg.text}` : '📷 Photo';
    case 'video': return msg.text ? `🎥 ${msg.text}` : '🎥 Video';
    case 'audio': return '🎵 Audio';
    case 'voice': return '🎤 Voice message';
    case 'document': return `📄 ${msg.media?.fileName || 'Document'}`;
    default: return (msg.text || '').slice(0, 200);
  }
}

async function onNewMessage(conv, msg, sender) {
  const recipients = conv.participants.map(String).filter((p) => p !== String(sender._id));
  if (!recipients.length) return;
  const users = await User.find({ _id: { $in: recipients } }, { notificationSettings: 1 }).lean();
  const now = new Date();
  await Promise.all(
    users.map((u) => {
      const s = conv.memberSettings.find((m) => String(m.user) === String(u._id));
      if (s && s.mutedUntil && s.mutedUntil > now) return null;
      const ns = u.notificationSettings || {};
      if (conv.type === 'group' ? ns.groups === false : ns.messages === false) return null;
      const body = ns.showPreview === false ? 'New message' : previewText(msg);
      return notify(
        u._id,
        {
          type: conv.type === 'group' ? 'group_message' : 'message',
          sender: sender._id,
          conversation: conv._id,
          message: msg._id,
          text: conv.type === 'group' ? `${sender.name}: ${body}` : body,
        },
        { aggregate: true }
      );
    })
  );
}

async function markConversationNotificationsRead(userId, conversationId) {
  const res = await Notification.updateMany({ recipient: userId, conversation: conversationId, isRead: false }, { $set: { isRead: true } });
  if (res.modifiedCount) realtime.toUser(userId, 'notification:read', { conversationId: String(conversationId) });
}

module.exports = { notify, onNewMessage, previewText, markConversationNotificationsRead };
