const svc = require('../services/conversation.service');
const messages = require('../services/message.service');

module.exports = {
  async list(req, res) {
    res.json({ conversations: await svc.listConversations(req.user._id) });
  },
  async get(req, res) {
    res.json({ conversation: await svc.conversationView(req.params.id, req.user._id) });
  },
  async createPrivate(req, res) {
    res.status(201).json({ conversation: await svc.findOrCreatePrivate(req.user._id, req.body.userId) });
  },
  async update(req, res) {
    res.json({ conversation: await svc.updateMemberSettings(req.params.id, req.user._id, req.body) });
  },
  async remove(req, res) {
    await svc.updateMemberSettings(req.params.id, req.user._id, { action: 'delete' });
    res.json({ ok: true });
  },
  async markRead(req, res) {
    res.json(await messages.markConversationRead(req.user._id, req.params.id));
  },
  async media(req, res) {
    res.json({ messages: await messages.sharedMedia(req.user._id, req.params.id) });
  },
};
