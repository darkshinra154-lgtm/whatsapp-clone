const { Schema } = require('mongoose');

/** Metadata stored for every uploaded file (local disk or Cloudinary). */
const mediaSchema = new Schema(
  {
    url: { type: String, required: true },
    thumbnailUrl: String,
    publicId: String,
    storage: { type: String, enum: ['local', 'cloudinary'], default: 'local' },
    resourceType: String,
    kind: { type: String, enum: ['image', 'video', 'audio', 'document'] },
    mimeType: String,
    fileName: { type: String, maxlength: 255 },
    size: Number,
    width: Number,
    height: Number,
    duration: Number,
  },
  { _id: false }
);

module.exports = { mediaSchema };
