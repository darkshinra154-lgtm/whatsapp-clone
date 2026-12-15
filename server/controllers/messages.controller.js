const svc = require('../services/message.service');
const { Message } = require('../models');
const { notFound } = require('../utils/AppError');

module.exports = {
  async list(req, res) {
    res.json(await svc.listMessages(req.user._id, req.params.conversationId, req.q));
  },
  async send(req, res) {
    res.status(201).json({ message: await svc.sendMessage(req.user, req.body) });
  },
  async edit(req, res) {
    res.json(await svc.editMessage(req.user, req.params.id, req.body.text));
  },
  async remove(req, res) {
    res.json(await svc.deleteMessage(req.user, req.params.id, req.q.scope));
  },
  async react(req, res) {
    res.json(await svc.reactToMessage(req.user, req.params.id, req.body.emoji));
  },
  async star(req, res) {
    res.json(await svc.toggleStar(req.user, req.params.id));
  },
  async starred(req, res) {
    res.json({ messages: await svc.listStarred(req.user._id) });
  },
  async forward(req, res) {
    res.status(201).json({ messages: await svc.forwardMessage(req.user, req.params.id, req.body.conversationIds) });
  },
  async info(req, res) {
    res.json(await svc.messageInfo(req.user, req.params.id));
  },
  async read(req, res) {
    const msg = await Message.findById(req.params.id, { conversation: 1 }).lean();
    if (!msg) throw notFound('Message not found');
    res.json(await svc.markConversationRead(req.user._id, msg.conversation));
  },
};
