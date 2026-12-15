const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');

const COOKIE_NAME = 'chatly_token';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function signAuthToken(user) {
  return jwt.sign({ sub: String(user._id), v: user.tokenVersion || 0, typ: 'auth' }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

function verifyAuthToken(token) {
  const payload = jwt.verify(token, env.JWT_SECRET);
  if (payload.typ !== 'auth') throw new Error('Wrong token type');
  return payload;
}

function cookieOptions() {
  return {
    httpOnly: true, // not readable from JavaScript → protects against token theft via XSS
    secure: env.isProd || env.COOKIE_SAMESITE === 'none',
    sameSite: env.COOKIE_SAMESITE,
    maxAge: MAX_AGE_MS,
    path: '/',
  };
}

function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, cookieOptions());
}

function clearAuthCookie(res) {
  const { maxAge: _maxAge, ...opts } = cookieOptions();
  res.clearCookie(COOKIE_NAME, opts);
}

/** Reads the JWT from the httpOnly cookie or from an "Authorization: Bearer" header (Postman / Thunder Client). */
function tokenFromHeaders(headers = {}, cookies) {
  const auth = headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7);
  if (cookies && cookies[COOKIE_NAME]) return cookies[COOKIE_NAME];
  if (headers.cookie) return parseCookies(headers.cookie)[COOKIE_NAME] || null;
  return null;
}

/** Minimal cookie header parser (used for Socket.IO handshakes, where cookie-parser doesn't run). */
function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const key = part.slice(0, i).trim();
    let value = part.slice(i + 1).trim();
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('hex');

/** Uploads return a short-lived signed token describing the stored file, so clients can't attach arbitrary URLs. */
function signMediaToken(media, userId) {
  return jwt.sign({ typ: 'media', uid: String(userId), media }, env.JWT_SECRET, { expiresIn: '6h' });
}
function verifyMediaToken(token, userId) {
  const payload = jwt.verify(token, env.JWT_SECRET);
  if (payload.typ !== 'media' || payload.uid !== String(userId)) throw new Error('Invalid media token');
  return payload.media;
}

module.exports = {
  COOKIE_NAME,
  signAuthToken,
  verifyAuthToken,
  setAuthCookie,
  clearAuthCookie,
  tokenFromHeaders,
  sha256,
  randomToken,
  signMediaToken,
  verifyMediaToken,
  parseCookies,
};
