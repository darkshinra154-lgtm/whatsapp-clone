const { Status } = require('../models');
const { badRequest, forbidden } = require('../utils/AppError');
const { processUpload } = require('../services/media.service');
const { removeMedia } = require('../services/storage');
const { mediaOut, publicUser } = require('../services/serialize');
const { STATUS_TTL_MS, audienceOf, loadViewable } = require('../services/status.service');
const { contactIdsOf } = require('../services/conversation.service');
const realtime = require('../services/realtime');

function statusOut(s, viewerId) {
  const own = String(s.user._id || s.user) === String(viewerId);
  return {
    id: String(s._id),
    userId: String(s.user._id || s.user),
    type: s.type,
    text: s.text,
    backgroundColor: s.backgroundColor,
    caption: s.caption,
    media: mediaOut(s.media),
    privacy: own ? s.privacy : undefined,
    viewed: own || s.viewers.some((v) => String(v.user) === String(viewerId)),
    viewerCount: own ? s.viewers.length : undefined,
    createdAt: s.createdAt,
    expiresAt: s.expiresAt,
  };
}

async function create(req, res) {
  const { type, text, backgroundColor, caption, duration } = req.body;
  const privacy = req.body.privacy || req.user.privacy?.status || 'contacts';
  let media;
  if (type === 'text') {
    if (!text) throw badRequest('Write something for your status');
  } else {
    media = await processUpload(req.file, { purpose: 'status', duration });
    if (media.kind !== type) throw badRequest(`Please upload a ${type}`);
  }
  const status = await Status.create({
    user: req.user._id,
    type,
    text: type === 'text' ? text : '',
    backgroundColor,
    caption: type === 'text' ? '' : caption,
    media,
    privacy,
    expiresAt: new Date(Date.now() + STATUS_TTL_MS),
  });
  const { contacts, everyone } = await audienceOf(req.user._id);
  realtime.toUsers([...(privacy === 'everyone' ? everyone : contacts)], 'status:new', { userId: String(req.user._id) });
  res.status(201).json({ status: statusOut(status, req.user._id) });
}

/** Status feed: my statuses + statuses from people I'm allowed to see, grouped by user. */
async function feed(req, res) {
  const me = req.user._id;
  const { contacts, everyone } = await audienceOf(me);
  const now = new Date();
  const [mine, others, contactIds] = await Promise.all([
    Status.find({ user: me, expiresAt: { $gt: now } }).sort({ createdAt: 1 }),
    Status.find({
      expiresAt: { $gt: now },
      $or: [
        { user: { $in: [...contacts] }, privacy: { $in: ['contacts', 'everyone'] } },
        { user: { $in: [...everyone] }, privacy: 'everyone' },
      ],
    })
      .sort({ createdAt: 1 })
      .populate('user', 'name username avatar privacy about lastSeen'),
    contactIdsOf(me),
  ]);
  const groups = new Map();
  for (const s of others) {
    const uid = String(s.user._id);
    if (!groups.has(uid)) groups.set(uid, { user: publicUser(s.user, me, contactIds), statuses: [] });
    groups.get(uid).statuses.push(statusOut(s, me));
  }
  const updates = [...groups.values()].map((g) => ({
    ...g,
    allViewed: g.statuses.every((s) => s.viewed),
    lastAt: g.statuses[g.statuses.length - 1].createdAt,
  }));
  updates.sort((a, b) => a.allViewed - b.allViewed || new Date(b.lastAt) - new Date(a.lastAt));
  res.json({ mine: mine.map((s) => statusOut(s, me)), updates });
}

async function getOne(req, res) {
  const status = await loadViewable(req.params.id, req.user._id);
  res.json({ status: statusOut(status, req.user._id) });
}

async function view(req, res) {
  const status = await loadViewable(req.params.id, req.user._id);
  const owner = String(status.user._id);
  if (owner !== String(req.user._id) && !status.viewers.some((v) => String(v.user) === String(req.user._id))) {
    const at = new Date();
    await Status.updateOne({ _id: status._id, 'viewers.user': { $ne: req.user._id } }, { $push: { viewers: { user: req.user._id, at } } });
    realtime.toUser(owner, 'status:viewed', { statusId: String(status._id), viewer: { id: String(req.user._id), name: req.user.name }, at });
  }
  res.json({ ok: true });
}

async function viewers(req, res) {
  const status = await Status.findOne({ _id: req.params.id, user: req.user._id }).populate('viewers.user', 'name avatar privacy');
  if (!status) throw forbidden('Only the owner can see who viewed this status');
  const contactIds = await contactIdsOf(req.user._id);
  res.json({
    viewers: status.viewers
      .filter((v) => v.user)
      .sort((a, b) => b.at - a.at)
      .map((v) => ({ user: publicUser(v.user, req.user._id, contactIds), at: v.at })),
  });
}

async function remove(req, res) {
  const status = await Status.findOne({ _id: req.params.id, user: req.user._id });
  if (!status) throw forbidden('You can only delete your own status');
  await Status.deleteOne({ _id: status._id });
  await removeMedia(status.media);
  const { everyone } = await audienceOf(req.user._id);
  realtime.toUsers([...everyone, String(req.user._id)], 'status:deleted', { statusId: String(status._id), userId: String(req.user._id) });
  res.json({ ok: true });
}

module.exports = { create, feed, getOne, view, viewers, remove };
