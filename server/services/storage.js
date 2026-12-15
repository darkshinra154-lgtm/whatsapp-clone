/**
 * File storage: local disk in development, Cloudinary when CLOUDINARY_* env vars are set.
 */
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const env = require('../config/env');

const UPLOAD_ROOT = path.join(__dirname, '..', 'uploads');

let cloudinary = null;
function getCloudinary() {
  if (!cloudinary) {
    cloudinary = require('cloudinary').v2;
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
      secure: true,
    });
  }
  return cloudinary;
}

/** Saves a buffer and returns { url, publicId, storage, resourceType } */
async function saveBuffer(buffer, { folder, ext, kind }) {
  if (env.useCloudinary) {
    const resourceType = kind === 'image' ? 'image' : kind === 'document' ? 'raw' : 'video';
    const result = await new Promise((resolve, reject) => {
      const stream = getCloudinary().uploader.upload_stream(
        { folder: `chatly/${folder}`, resource_type: resourceType, public_id: crypto.randomUUID() + (resourceType === 'raw' ? ext : '') },
        (err, res) => (err ? reject(err) : resolve(res))
      );
      stream.end(buffer);
    });
    return { url: result.secure_url, publicId: result.public_id, storage: 'cloudinary', resourceType };
  }
  const dir = path.join(UPLOAD_ROOT, folder);
  await fs.mkdir(dir, { recursive: true });
  const name = crypto.randomUUID() + ext;
  await fs.writeFile(path.join(dir, name), buffer);
  return { url: `/uploads/${folder}/${name}`, publicId: `${folder}/${name}`, storage: 'local' };
}

async function removeOne(storage, publicId, resourceType) {
  if (!publicId) return;
  if (storage === 'cloudinary') {
    if (!env.useCloudinary) return;
    await getCloudinary().uploader.destroy(publicId, { resource_type: resourceType || 'image' });
    return;
  }
  const full = path.join(UPLOAD_ROOT, publicId);
  if (!full.startsWith(UPLOAD_ROOT + path.sep)) return; // never leave the uploads folder
  await fs.unlink(full);
}

/** Deletes a media object's file(s). Errors are logged, never thrown. */
async function removeMedia(media) {
  if (!media) return;
  try {
    await removeOne(media.storage, media.publicId, media.resourceType);
    if (media.thumbnailUrl && media.storage === 'local' && media.thumbnailUrl !== media.url) {
      await removeOne('local', media.thumbnailUrl.replace(/^\/uploads\//, ''));
    }
  } catch (err) {
    if (err.code !== 'ENOENT') console.error('Failed to delete file:', err.message);
  }
}

module.exports = { saveBuffer, removeMedia, UPLOAD_ROOT };
