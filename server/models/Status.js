const { Schema, model, Types } = require('mongoose');
const { mediaSchema } = require('./shared');

const statusSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['text', 'image', 'video'], required: true },
    text: { type: String, maxlength: 700, default: '' },
    backgroundColor: { type: String, match: /^#[0-9a-fA-F]{6}$/, default: '#075E54' },
    media: { type: mediaSchema, default: undefined },
    caption: { type: String, maxlength: 300, default: '' },
    viewers: [{ user: { type: Types.ObjectId, ref: 'User' }, at: { type: Date, default: Date.now }, _id: false }],
    privacy: { type: String, enum: ['contacts', 'everyone'], default: 'contacts' },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

// MongoDB deletes the document automatically once expiresAt has passed (TTL index).
statusSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
statusSchema.index({ user: 1, createdAt: -1 });

module.exports = model('Status', statusSchema);
