const bcrypt = require('bcryptjs');
const env = require('../config/env');
const { User } = require('../models');
const { badRequest, unauthorized, conflict } = require('../utils/AppError');
const { signAuthToken, setAuthCookie, clearAuthCookie, sha256, randomToken } = require('../utils/tokens');
const { normalizePhone } = require('../utils/validators');
const { selfUser } = require('../services/serialize');
const { processUpload } = require('../services/media.service');
const { sendMail } = require('../services/email');
const realtime = require('../services/realtime');

const BCRYPT_ROUNDS = env.isTest ? 4 : 12;
const DUMMY_HASH = bcrypt.hashSync('timing-attack-protection', 4);
const RESET_TTL_MS = 15 * 60 * 1000;

async function uniqueUsername(seed) {
  const base = (seed || 'user').toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 18).padEnd(3, '0');
  for (let i = 0; i < 20; i++) {
    const candidate = i === 0 ? base : `${base}${Math.floor(1000 + Math.random() * 9000)}`;
    if (!(await User.exists({ username: candidate }))) return candidate;
  }
  return `${base}${Date.now().toString(36)}`;
}

function startSession(res, user) {
  const token = signAuthToken(user);
  setAuthCookie(res, token);
  return token;
}

async function register(req, res) {
  const { name, email, phone, password } = req.body;
  const [emailTaken, phoneTaken] = await Promise.all([User.exists({ email }), User.exists({ phone })]);
  if (emailTaken) throw conflict('An account with this email already exists');
  if (phoneTaken) throw conflict('An account with this phone number already exists');
  let username = req.body.username;
  if (username && (await User.exists({ username }))) throw conflict('This username is taken');
  if (!username) username = await uniqueUsername(email.split('@')[0]);

  const avatar = req.file ? await processUpload(req.file, { purpose: 'avatar' }) : undefined;
  const user = await User.create({
    name,
    email,
    phone,
    username,
    avatar,
    passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
  });
  const token = startSession(res, user);
  res.status(201).json({ user: selfUser(user), token });
}

async function login(req, res) {
  const { identifier, password } = req.body;
  const query = identifier.includes('@') ? { email: identifier.toLowerCase() } : { phone: normalizePhone(identifier) };
  const user = await User.findOne(query).select('+passwordHash +tokenVersion');
  const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH); // same timing either way
  if (!user || !ok) throw unauthorized('Invalid email/phone or password');
  const token = startSession(res, user);
  res.json({ user: selfUser(user), token });
}

async function logout(req, res) {
  clearAuthCookie(res);
  res.json({ ok: true });
}

/** Invalidates every token ever issued for this user (all devices). */
async function logoutAll(req, res) {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  clearAuthCookie(res);
  realtime.disconnectUser(req.user._id);
  res.json({ ok: true });
}

async function forgotPassword(req, res) {
  const user = await User.findOne({ email: req.body.email });
  const response = { message: 'If an account with that email exists, a reset link has been sent.' };
  if (user) {
    const token = randomToken(32);
    await User.updateOne({ _id: user._id }, { resetPasswordTokenHash: sha256(token), resetPasswordExpires: new Date(Date.now() + RESET_TTL_MS) });
    const url = `${env.CLIENT_URLS[0]}/reset-password/${token}`;
    const result = await sendMail({
      to: user.email,
      subject: 'Reset your Chatly password',
      text: `Hi ${user.name},\n\nUse this link to reset your password (valid for 15 minutes):\n${url}\n\nIf you didn't request this, you can ignore this email.`,
      html: `<p>Hi ${user.name},</p><p><a href="${url}">Click here to reset your Chatly password</a> (valid for 15 minutes).</p><p>If you didn't request this, ignore this email.</p>`,
    });
    // Local development without SMTP: return the link so the flow can be tested
    if (!result.delivered && env.isDev) response.devResetUrl = url;
  }
  res.json(response);
}

async function resetPassword(req, res) {
  const { token, password } = req.body;
  const user = await User.findOne({ resetPasswordTokenHash: sha256(token), resetPasswordExpires: { $gt: new Date() } }).select('+tokenVersion');
  if (!user) throw badRequest('This reset link is invalid or has expired');
  user.passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  user.resetPasswordTokenHash = undefined;
  user.resetPasswordExpires = undefined;
  user.tokenVersion += 1; // log out everywhere
  await user.save();
  realtime.disconnectUser(user._id);
  startSession(res, user);
  res.json({ user: selfUser(user) });
}

async function changePassword(req, res) {
  const user = await User.findById(req.user._id).select('+passwordHash +tokenVersion');
  if (!(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) throw badRequest('Current password is incorrect');
  user.passwordHash = await bcrypt.hash(req.body.newPassword, BCRYPT_ROUNDS);
  user.tokenVersion += 1; // other devices are logged out
  await user.save();
  realtime.disconnectUser(user._id);
  startSession(res, user); // this device stays logged in
  res.json({ ok: true });
}

module.exports = { register, login, logout, logoutAll, forgotPassword, resetPassword, changePassword };
