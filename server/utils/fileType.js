/**
 * Detects the real file type from its first bytes ("magic numbers").
 * The client-provided MIME type is never trusted on its own; it is only used to
 * tell audio-only from video inside containers that can hold both (MP4 / WebM).
 */
const path = require('path');

const OFFICE_ZIP = {
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};
const OFFICE_OLE = {
  '.doc': 'application/msword',
  '.xls': 'application/vnd.ms-excel',
  '.ppt': 'application/vnd.ms-powerpoint',
};

const LIMITS = {
  image: 10 * 1024 * 1024,
  video: 50 * 1024 * 1024,
  audio: 16 * 1024 * 1024,
  document: 50 * 1024 * 1024,
};

function isProbablyText(buf) {
  const sample = buf.subarray(0, 8192);
  if (sample.includes(0)) return false;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(sample);
    return true;
  } catch {
    return false;
  }
}

function detectFileType(buf, originalName = '', clientMime = '') {
  if (!buf || buf.length < 4) return null;
  const ext = path.extname(originalName).toLowerCase();
  const hex = (o, n) => buf.subarray(o, o + n).toString('hex');
  const ascii = (o, n) => buf.subarray(o, o + n).toString('latin1');
  const audioHint = clientMime.startsWith('audio/');

  // Images
  if (hex(0, 3) === 'ffd8ff') return { kind: 'image', mime: 'image/jpeg', ext: '.jpg' };
  if (hex(0, 8) === '89504e470d0a1a0a') return { kind: 'image', mime: 'image/png', ext: '.png' };
  if (ascii(0, 4) === 'GIF8') return { kind: 'image', mime: 'image/gif', ext: '.gif' };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') return { kind: 'image', mime: 'image/webp', ext: '.webp' };

  // Audio / video containers
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WAVE') return { kind: 'audio', mime: 'audio/wav', ext: '.wav' };
  if (ascii(4, 4) === 'ftyp') {
    const brand = ascii(8, 4);
    if (brand.startsWith('M4A') || brand.startsWith('M4B') || audioHint) return { kind: 'audio', mime: 'audio/mp4', ext: '.m4a' };
    if (brand === 'qt  ') return { kind: 'video', mime: 'video/quicktime', ext: '.mov' };
    return { kind: 'video', mime: 'video/mp4', ext: '.mp4' };
  }
  if (hex(0, 4) === '1a45dfa3') {
    return audioHint ? { kind: 'audio', mime: 'audio/webm', ext: '.webm' } : { kind: 'video', mime: 'video/webm', ext: '.webm' };
  }
  if (ascii(0, 4) === 'OggS') return { kind: 'audio', mime: 'audio/ogg', ext: '.ogg' };
  if (ascii(0, 3) === 'ID3') return { kind: 'audio', mime: 'audio/mpeg', ext: '.mp3' };
  if (buf[0] === 0xff && [0xfb, 0xf3, 0xf2, 0xfa, 0xe3].includes(buf[1])) return { kind: 'audio', mime: 'audio/mpeg', ext: '.mp3' };
  if (buf[0] === 0xff && [0xf1, 0xf9].includes(buf[1])) return { kind: 'audio', mime: 'audio/aac', ext: '.aac' };

  // Documents
  if (ascii(0, 5) === '%PDF-') return { kind: 'document', mime: 'application/pdf', ext: '.pdf' };
  if (hex(0, 4) === '504b0304') {
    if (OFFICE_ZIP[ext]) return { kind: 'document', mime: OFFICE_ZIP[ext], ext };
    return { kind: 'document', mime: 'application/zip', ext: '.zip' };
  }
  if (hex(0, 8) === 'd0cf11e0a1b11ae1') {
    const e = OFFICE_OLE[ext] ? ext : '.doc';
    return { kind: 'document', mime: OFFICE_OLE[e], ext: e };
  }
  if (['.txt', '.csv'].includes(ext) && isProbablyText(buf)) {
    return { kind: 'document', mime: ext === '.csv' ? 'text/csv' : 'text/plain', ext };
  }
  return null; // everything else (exe, html, svg, scripts…) is rejected
}

module.exports = { detectFileType, LIMITS };
