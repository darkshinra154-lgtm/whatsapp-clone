const { Schema, model, Types } = require('mongoose');
const { mediaSchema } = require('./shared');

/** Per-member settings – every user manages pin/archive/mute/clear independently. */
const memberSettingSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: 'User', required: true },
    joinedAt: { type: Date, default: Date.now },
    pinnedAt: { type: Date, default: null },
    archived: { type: Boolean, default: false },
    mutedUntil: { type: Date, default: null },
    clearedAt: { type: Date, default: null },
    hidden: { type: Boolean, default: false },
  },
  { _id: false }
);

const conversationSchema = new Schema(
  {
    type: { type: String, enum: ['private', 'group'], required: true },
    participants: [{ type: Types.ObjectId, ref: 'User', required: true }],
    // "userA_userB" (sorted) – guarantees only one private chat per pair
    privateKey: { type: String, unique: true, sparse: true },
    name: { type: String, trim: true, maxlength: 60 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    image: { type: mediaSchema, default: undefined },
    admins: [{ type: Types.ObjectId, ref: 'User' }],
    createdBy: { type: Types.ObjectId, ref: 'User' },
    settings: {
      onlyAdminsCanSend: { type: Boolean, default: false },
      onlyAdminsCanEdit: { type: Boolean, default: true },
    },
    lastMessage: { type: Types.ObjectId, ref: 'Message', default: null },
    lastMessageAt: { type: Date, default: Date.now },
    memberSettings: [memberSettingSchema],
  },
  { timestamps: true }
);

conversationSchema.index({ participants: 1, lastMessageAt: -1 });
conversationSchema.index({ type: 1, name: 1 });

conversationSchema.methods.isMember = function isMember(userId) {
  return this.participants.some((p) => String(p._id || p) === String(userId));
};
conversationSchema.methods.isAdmin = function isAdmin(userId) {
  return this.admins.some((a) => String(a._id || a) === String(userId));
};
conversationSchema.methods.settingsFor = function settingsFor(userId) {
  let s = this.memberSettings.find((m) => String(m.user) === String(userId));
  if (!s) {
    this.memberSettings.push({ user: userId, joinedAt: this.createdAt || new Date() });
    s = this.memberSettings[this.memberSettings.length - 1];
  }
  return s;
};

module.exports = model('Conversation', conversationSchema);
