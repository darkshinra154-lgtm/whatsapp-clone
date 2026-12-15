const sharp = require('sharp');
const { detectFileType, LIMITS } = require('../utils/fileType');
const { saveBuffer } = require('./storage');
const { badRequest } = require('../utils/AppError');

const ALLOWED = {
  message: ['image', 'video', 'audio', 'document'],
  avatar: ['image'],
  group: ['image'],
  status: ['image', 'video'],
};

const cleanName = (name = 'file') =>
  // eslint-disable-next-line no-control-regex
  name.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 120) || 'file';

/**
 * Validates and stores an uploaded file (multer memory file).
 * Images are re-encoded with sharp: strips EXIF, fixes rotation, compresses and creates a thumbnail.
 */
async function processUpload(file, { purpose = 'message', duration } = {}) {
  if (!file) throw badRequest('No file uploaded');
  const detected = detectFileType(file.buffer, file.originalname, file.mimetype || '');
  if (!detected) throw badRequest('This file type is not allowed');
  if (!ALLOWED[purpose].includes(detected.kind)) throw badRequest(`Only ${ALLOWED[purpose].join(' or ')} files are allowed here`);
  if (file.size > LIMITS[detected.kind]) {
    throw badRequest(`File is too large. Max ${Math.round(LIMITS[detected.kind] / 1024 / 1024)} MB for ${detected.kind}s`);
  }

  const folder = purpose === 'message' ? `${detected.kind}s` : `${purpose}s`;
  const media = {
    kind: detected.kind,
    mimeType: detected.mime,
    fileName: cleanName(file.originalname),
    size: file.size,
  };

  if (detected.kind === 'image') {
    let main;
    let thumb;
    try {
      const animated = detected.mime === 'image/gif' || detected.mime === 'image/webp';
      const maxSize = purpose === 'avatar' || purpose === 'group' ? 640 : 1600;
      main = await sharp(file.buffer, { animated })
        .rotate()
        .resize({ width: maxSize, height: maxSize, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true });
      thumb = await sharp(file.buffer).rotate().resize({ width: 320, height: 320, fit: 'inside', withoutEnlargement: true }).webp({ quality: 65 }).toBuffer();
    } catch {
      throw badRequest('The image is corrupted or not supported');
    }
    const saved = await saveBuffer(main.data, { folder, ext: '.webp', kind: 'image' });
    const savedThumb = saved.storage === 'local' ? await saveBuffer(thumb, { folder: 'thumbs', ext: '.webp', kind: 'image' }) : null;
    Object.assign(media, saved, {
      mimeType: 'image/webp',
      size: main.data.length,
      width: main.info.width,
      height: main.info.pageHeight || main.info.height,
      thumbnailUrl: savedThumb ? savedThumb.url : saved.url.replace('/upload/', '/upload/c_limit,w_320,q_auto/'),
    });
    return media;
  }

  const saved = await saveBuffer(file.buffer, { folder, ext: detected.ext, kind: detected.kind });
  Object.assign(media, saved);
  const d = Number(duration);
  if (Number.isFinite(d) && d > 0 && d < 24 * 3600) media.duration = Math.round(d * 10) / 10;
  return media;
}

module.exports = { processUpload };
