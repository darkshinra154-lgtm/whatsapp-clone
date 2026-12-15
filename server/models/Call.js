const { Schema, model, Types } = require('mongoose');

const callSchema = new Schema(
  {
    caller: { type: Types.ObjectId, ref: 'User', required: true },
    receiver: { type: Types.ObjectId, ref: 'User', required: true },
    conversation: { type: Types.ObjectId, ref: 'Conversation', required: true },
    type: { type: String, enum: ['voice', 'video'], required: true },
    status: {
      type: String,
      enum: ['ringing', 'ongoing', 'completed', 'missed', 'rejected', 'cancelled', 'busy', 'failed'],
      default: 'ringing',
    },
    startedAt: { type: Date, default: Date.now },
    answeredAt: Date,
    endedAt: Date,
    duration: { type: Number, default: 0 }, // seconds
    endedReason: String,
  },
  { timestamps: true }
);

callSchema.index({ caller: 1, startedAt: -1 });
callSchema.index({ receiver: 1, startedAt: -1 });

module.exports = model('Call', callSchema);
