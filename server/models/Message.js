const { Schema, model, Types } = require('mongoose');
const { mediaSchema } = require('./shared');

const receiptSchema = new Schema({ user: { type: Types.ObjectId, ref: 'User' }, at: { type: Date, default: Date.now } }, { _id: false });

const messageSchema = new Schema(
  {
    conversation: { type: Types.ObjectId, ref: 'Conversation', required: true },
    sender: { type: Types.ObjectId, ref: 'User', required: true },
    type: {
      type: String,
      enum: ['text', 'image', 'video', 'audio', 'voice', 'document', 'system', 'call'],
      default: 'text',
    },
    text: { type: String, maxlength: 5000, default: '' },
    media: { type: mediaSchema, default: undefined },
    replyTo: { type: Types.ObjectId, ref: 'Message', default: null },
    forwarded: { type: Boolean, default: false },
    forwardedFrom: { type: Types.ObjectId, ref: 'Message', default: null },
    reactions: [{ user: { type: Types.ObjectId, ref: 'User' }, emoji: { type: String, maxlength: 16 }, at: { type: Date, default: Date.now }, _id: false }],
    editedAt: { type: Date, default: null },
    deletedFor: [{ type: Types.ObjectId, ref: 'User' }],
    deletedForEveryone: { type: Boolean, default: false },
    deliveredTo: [receiptSchema],
    readBy: [receiptSchema],
    starredBy: [{ type: Types.ObjectId, ref: 'User' }],
    call: {
      type: new Schema({ callId: Types.ObjectId, callType: String, status: String, duration: Number }, { _id: false }),
      default: undefined,
    },
  },
  { timestamps: true }
);

messageSchema.index({ conversation: 1, _id: -1 });
messageSchema.index({ conversation: 1, createdAt: -1 });
messageSchema.index({ starredBy: 1, createdAt: -1 });
messageSchema.index({ 'media.url': 1 }, { sparse: true });

module.exports = model('Message', messageSchema);
