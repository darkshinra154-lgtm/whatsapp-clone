const { isValidObjectId } = require('mongoose');
const { Conversation, User, Message } = require('../models');
const { badRequest, forbidden, notFound } = require('../utils/AppError');
const { processUpload } = require('../services/media.service');
const { removeMedia } = require('../services/storage');
const { conversationView, broadcastConversation } = require('../services/conversation.service');
const { createSystemMessage } = require('../services/message.service');
const { notify } = require('../services/notification.service');
const realtime = require('../services/realtime');

const MAX_MEMBERS = 256;

async function loadGroup(id, userId) {
  if (!isValidObjectId(id)) throw notFound('Group not found');
  const conv = await Conversation.findOne({ _id: id, type: 'group', participants: userId });
  if (!conv) throw notFound('Group not found');
  return conv;
}
function requireAdmin(conv, userId) {
  if (!conv.isAdmin(userId)) throw forbidden('Only group admins can do this');
}
async function existingUsers(ids) {
  const users = await User.find({ _id: { $in: ids } }, { name: 1 }).lean();
  return users;
}
const names = (users) => users.map((u) => u.name).join(', ');

async function create(req, res) {
  const { name, description, participantIds } = req.body;
  const others = await existingUsers(participantIds.filter((id) => id !== String(req.user._id)));
  if (!others.length) throw badRequest('Add at least one valid member');
  if (others.length + 1 > MAX_MEMBERS) throw badRequest(`Groups can have at most ${MAX_MEMBERS} members`);
  const image = req.file ? await processUpload(req.file, { purpose: 'group' }) : undefined;
  const members = [req.user._id, ...others.map((u) => u._id)];
  const conv = await Conversation.create({
    type: 'group',
    name,
    description,
    image,
    participants: members,
    admins: [req.user._id],
    createdBy: req.user._id,
    memberSettings: members.map((user) => ({ user, joinedAt: new Date(Date.now() - 1000) })),
  });
  realtime.joinConversation(members, conv._id);
  await createSystemMessage(conv, req.user, `${req.user.name} created group "${name}"`);
  await broadcastConversation(conv._id);
  await Promise.all(others.map((u) => notify(u._id, { type: 'group_added', sender: req.user._id, conversation: conv._id, text: `${req.user.name} added you to "${name}"` })));
  res.status(201).json({ conversation: await conversationView(conv._id, req.user._id) });
}

async function update(req, res) {
  const conv = await loadGroup(req.params.id, req.user._id);
  const isAdmin = conv.isAdmin(req.user._id);
  const { name, description, onlyAdminsCanSend, onlyAdminsCanEdit } = req.body;
  if ((onlyAdminsCanSend !== undefined || onlyAdminsCanEdit !== undefined) && !isAdmin) throw forbidden('Only admins can change group settings');
  if ((name !== undefined || description !== undefined || req.file) && conv.settings.onlyAdminsCanEdit && !isAdmin) {
    throw forbidden('Only admins can edit group info');
  }
  const changes = [];
  if (name !== undefined && name !== conv.name) {
    conv.name = name;
    changes.push(`${req.user.name} changed the group name to "${name}"`);
  }
  if (description !== undefined && description !== conv.description) {
    conv.description = description;
    changes.push(`${req.user.name} changed the group description`);
  }
  let oldImage = null;
  if (req.file) {
    oldImage = conv.image ? conv.image.toObject() : null;
    conv.image = await processUpload(req.file, { purpose: 'group' });
    changes.push(`${req.user.name} changed the group icon`);
  }
  if (onlyAdminsCanSend !== undefined && onlyAdminsCanSend !== conv.settings.onlyAdminsCanSend) {
    conv.settings.onlyAdminsCanSend = onlyAdminsCanSend;
    changes.push(onlyAdminsCanSend ? `${req.user.name} changed settings: only admins can send messages` : `${req.user.name} changed settings: all members can send messages`);
  }
  if (onlyAdminsCanEdit !== undefined) conv.settings.onlyAdminsCanEdit = onlyAdminsCanEdit;
  await conv.save();
  await removeMedia(oldImage);
  for (const text of changes) await createSystemMessage(conv, req.user, text);
  await broadcastConversation(conv._id);
  res.json({ conversation: await conversationView(conv._id, req.user._id) });
}

async function removeImage(req, res) {
  const conv = await loadGroup(req.params.id, req.user._id);
  if (conv.settings.onlyAdminsCanEdit && !conv.isAdmin(req.user._id)) throw forbidden('Only admins can edit group info');
  const old = conv.image ? conv.image.toObject() : null;
  conv.image = undefined;
  await conv.save();
  await removeMedia(old);
  await createSystemMessage(conv, req.user, `${req.user.name} removed the group icon`);
  await broadcastConversation(conv._id);
  res.json({ conversation: await conversationView(conv._id, req.user._id) });
}

async function addMembers(req, res) {
  const conv = await loadGroup(req.params.id, req.user._id);
  requireAdmin(conv, req.user._id);
  const newIds = req.body.userIds.filter((id) => !conv.isMember(id));
  const users = await existingUsers(newIds);
  if (!users.length) throw badRequest('No new members to add');
  if (conv.participants.length + users.length > MAX_MEMBERS) throw badRequest(`Groups can have at most ${MAX_MEMBERS} members`);
  const now = new Date();
  for (const u of users) {
    conv.participants.push(u._id);
    conv.memberSettings = conv.memberSettings.filter((m) => String(m.user) !== String(u._id));
    conv.memberSettings.push({ user: u._id, joinedAt: now });
  }
  await conv.save();
  realtime.joinConversation(users.map((u) => u._id), conv._id);
  await createSystemMessage(conv, req.user, `${req.user.name} added ${names(users)}`);
  await broadcastConversation(conv._id);
  await Promise.all(users.map((u) => notify(u._id, { type: 'group_added', sender: req.user._id, conversation: conv._id, text: `${req.user.name} added you to "${conv.name}"` })));
  res.json({ conversation: await conversationView(conv._id, req.user._id) });
}

async function detachMember(conv, userId) {
  conv.participants = conv.participants.filter((p) => String(p) !== String(userId));
  conv.admins = conv.admins.filter((a) => String(a) !== String(userId));
  conv.memberSettings = conv.memberSettings.filter((m) => String(m.user) !== String(userId));
  realtime.leaveConversation([userId], conv._id);
  realtime.toUser(userId, 'conversation:removed', { id: String(conv._id) });
}

async function removeMember(req, res) {
  const conv = await loadGroup(req.p.id, req.user._id);
  requireAdmin(conv, req.user._id);
  if (req.p.userId === String(req.user._id)) throw badRequest('Use "Leave group" to remove yourself');
  if (!conv.isMember(req.p.userId)) throw notFound('This user is not in the group');
  const target = await User.findById(req.p.userId, { name: 1 });
  await detachMember(conv, req.p.userId);
  await conv.save();
  await createSystemMessage(conv, req.user, `${req.user.name} removed ${target?.name || 'a member'}`);
  await broadcastConversation(conv._id);
  res.json({ conversation: await conversationView(conv._id, req.user._id) });
}

async function setAdmin(req, res, promote) {
  const conv = await loadGroup(req.p.id, req.user._id);
  requireAdmin(conv, req.user._id);
  if (!conv.isMember(req.p.userId)) throw notFound('This user is not in the group');
  const target = await User.findById(req.p.userId, { name: 1 });
  if (promote) {
    if (conv.isAdmin(req.p.userId)) throw badRequest('Already an admin');
    conv.admins.push(req.p.userId);
  } else {
    if (!conv.isAdmin(req.p.userId)) throw badRequest('This member is not an admin');
    if (conv.admins.length === 1) throw badRequest('A group needs at least one admin');
    conv.admins = conv.admins.filter((a) => String(a) !== req.p.userId);
  }
  await conv.save();
  await createSystemMessage(conv, req.user, promote ? `${req.user.name} made ${target.name} an admin` : `${req.user.name} dismissed ${target.name} as admin`);
  await broadcastConversation(conv._id);
  res.json({ conversation: await conversationView(conv._id, req.user._id) });
}

async function leave(req, res) {
  const conv = await loadGroup(req.params.id, req.user._id);
  await detachMember(conv, req.user._id);
  if (!conv.participants.length) {
    // last member left → delete the group completely
    const media = await Message.find({ conversation: conv._id, 'media.url': { $exists: true } }, { media: 1 }).lean();
    await Message.deleteMany({ conversation: conv._id });
    await Conversation.deleteOne({ _id: conv._id });
    await Promise.all([...media.map((m) => removeMedia(m.media)), removeMedia(conv.image)]);
    return res.json({ ok: true });
  }
  if (!conv.admins.length) conv.admins = [conv.participants[0]]; // promote the oldest member
  await conv.save();
  await createSystemMessage(conv, req.user, `${req.user.name} left`);
  await broadcastConversation(conv._id);
  res.json({ ok: true });
}

module.exports = {
  create,
  update,
  removeImage,
  addMembers,
  removeMember,
  promote: (req, res) => setAdmin(req, res, true),
  demote: (req, res) => setAdmin(req, res, false),
  leave,
};
