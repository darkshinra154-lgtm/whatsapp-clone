const { Schema, model, Types } = require('mongoose');

const notificationSchema = new Schema(
  {
    recipient: { type: Types.ObjectId, ref: 'User', required: true },
    sender: { type: Types.ObjectId, ref: 'User' },
    type: {
      type: String,
      enum: ['message', 'group_message', 'call_incoming', 'call_missed', 'group_added', 'status'],
      required: true,
    },
    conversation: { type: Types.ObjectId, ref: 'Conversation' },
    message: { type: Types.ObjectId, ref: 'Message' },
    call: { type: Types.ObjectId, ref: 'Call' },
    text: { type: String, maxlength: 300, default: '' },
    count: { type: Number, default: 1 },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, isRead: 1 });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 }); // auto-clean after 30 days

module.exports = model('Notification', notificationSchema);
