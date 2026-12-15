const { Types } = require('mongoose');
const { Status, Conversation } = require('../models');
const { contactIdsOf } = require('./conversation.service');
const { removeMedia } = require('./storage');
const { forbidden, notFound } = require('../utils/AppError');

const STATUS_TTL_MS = 24 * 60 * 60 * 1000;

/** People who share any chat (private or group) with the user, plus the user's contacts. */
async function audienceOf(userId) {
  const convs = await Conversation.find({ participants: userId }, { participants: 1, type: 1 }).lean();
  const contacts = new Set();
  const everyone = new Set();
  for (const c of convs) {
    for (const p of c.participants) {
      const pid = String(p);
      if (pid === String(userId)) continue;
      everyone.add(pid);
      if (c.type === 'private') contacts.add(pid);
    }
  }
  return { contacts, everyone };
}

/**
 * Can `viewerId` see `status`?
 *  - "contacts": people who have a private chat with the owner
 *  - "everyone": anyone who shares a private or group chat with the owner
 */
async function canView(status, viewerId) {
  if (String(status.user._id || status.user) === String(viewerId)) return true;
  if (status.expiresAt <= new Date()) return false;
  const { contacts, everyone } = await audienceOf(viewerId);
  const owner = String(status.user._id || status.user);
  return status.privacy === 'everyone' ? everyone.has(owner) : contacts.has(owner);
}

async function loadViewable(statusId, viewerId) {
  if (!Types.ObjectId.isValid(statusId)) throw notFound('Status not found');
  const status = await Status.findById(statusId).populate('user', 'name avatar privacy');
  if (!status || status.expiresAt <= new Date()) throw notFound('Status not found or expired');
  if (!(await canView(status, viewerId))) throw forbidden('You cannot view this status');
  return status;
}

/** Deletes expired statuses and their files (the TTL index removes any leftover documents). */
async function cleanupExpired() {
  const expired = await Status.find({ expiresAt: { $lte: new Date() } }).limit(500);
  for (const s of expired) await removeMedia(s.media);
  if (expired.length) await Status.deleteMany({ _id: { $in: expired.map((s) => s._id) } });
  return expired.length;
}

let timer = null;
function startStatusCleanup(intervalMs = 5 * 60 * 1000) {
  if (timer) return;
  timer = setInterval(() => cleanupExpired().catch((e) => console.error('Status cleanup failed', e.message)), intervalMs);
  timer.unref();
}

module.exports = { STATUS_TTL_MS, audienceOf, canView, loadViewable, cleanupExpired, startStatusCleanup, contactIdsOf };
