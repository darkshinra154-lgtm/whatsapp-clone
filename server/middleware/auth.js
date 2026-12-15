const { User } = require('../models');
const { verifyAuthToken, tokenFromHeaders } = require('../utils/tokens');
const { unauthorized } = require('../utils/AppError');

/** Resolves the authenticated user from a JWT (cookie or Bearer header). Returns null if invalid. */
async function userFromToken(token) {
  if (!token) return null;
  let payload;
  try {
    payload = verifyAuthToken(token);
  } catch {
    return null;
  }
  const user = await User.findById(payload.sub).select('+tokenVersion');
  if (!user || user.tokenVersion !== payload.v) return null; // revoked by "logout all" / password change
  return user;
}

async function requireAuth(req, res, next) {
  const user = await userFromToken(tokenFromHeaders(req.headers, req.cookies));
  if (!user) return next(unauthorized());
  req.user = user;
  next();
}

module.exports = { requireAuth, userFromToken };
