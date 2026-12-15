const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

before(h.startServer);
after(h.stopServer);

test('registers a user and hides sensitive fields', async () => {
  const { user, token } = await h.createUser({ name: 'Ayesha' });
  assert.equal(user.name, 'Ayesha');
  assert.ok(token);
  assert.equal(user.passwordHash, undefined);
  assert.equal(user.tokenVersion, undefined);
});

test('rejects duplicate email and duplicate phone', async () => {
  const a = await h.createUser();
  const dup = await h.api().post('/api/auth/register').send({ name: 'X', email: a.email, phone: '+923339998887', password: 'Password123', confirmPassword: 'Password123' });
  assert.equal(dup.status, 409);
  const dupPhone = await h.api().post('/api/auth/register').send({ name: 'X', email: 'new@x.com', phone: a.phone, password: 'Password123', confirmPassword: 'Password123' });
  assert.equal(dupPhone.status, 409);
});

test('validates input (phone format, weak password, mismatched confirmation)', async () => {
  const base = { name: 'V', email: 'v@x.com', phone: '+923331234567', password: 'Password123', confirmPassword: 'Password123' };
  assert.equal((await h.api().post('/api/auth/register').send({ ...base, phone: '12ab' })).status, 400);
  assert.equal((await h.api().post('/api/auth/register').send({ ...base, password: 'short', confirmPassword: 'short' })).status, 400);
  assert.equal((await h.api().post('/api/auth/register').send({ ...base, confirmPassword: 'Different123' })).status, 400);
});

test('logs in with email or phone; rejects wrong password', async () => {
  const a = await h.createUser();
  const byEmail = await h.api().post('/api/auth/login').send({ identifier: a.email, password: a.password });
  assert.equal(byEmail.status, 200);
  assert.match(byEmail.headers['set-cookie'][0], /chatly_token=.*HttpOnly/i);
  const byPhone = await h.api().post('/api/auth/login').send({ identifier: a.phone, password: a.password });
  assert.equal(byPhone.status, 200);
  const wrong = await h.api().post('/api/auth/login').send({ identifier: a.email, password: 'Wrong12345' });
  assert.equal(wrong.status, 401);
});

test('blocks NoSQL operator injection in login', async () => {
  const res = await h.api().post('/api/auth/login').send({ identifier: { $gt: '' }, password: { $gt: '' } });
  assert.equal(res.status, 400);
});

test('protected routes require authentication', async () => {
  assert.equal((await h.api().get('/api/users/me')).status, 401);
  assert.equal((await h.api().get('/api/conversations')).status, 401);
  assert.equal((await h.api().get('/api/users/me').set('Authorization', 'Bearer not-a-token')).status, 401);
});

test('logout from all sessions invalidates old tokens', async () => {
  const a = await h.createUser();
  assert.equal((await h.authed(a.token).get('/api/users/me')).status, 200);
  assert.equal((await h.authed(a.token).post('/api/auth/logout-all')).status, 200);
  assert.equal((await h.authed(a.token).get('/api/users/me')).status, 401);
});

test('forgot + reset password with a one-time, time-limited token', async () => {
  const a = await h.createUser();
  const { outbox } = require('../services/email');
  const res = await h.api().post('/api/auth/forgot-password').send({ email: a.email });
  assert.equal(res.status, 200);
  const mail = outbox.findLast((m) => m.to === a.email);
  const token = mail.text.match(/reset-password\/([a-f0-9]{64})/)[1];
  const reset = await h.api().post('/api/auth/reset-password').send({ token, password: 'NewPass456', confirmPassword: 'NewPass456' });
  assert.equal(reset.status, 200);
  assert.equal((await h.api().post('/api/auth/login').send({ identifier: a.email, password: 'NewPass456' })).status, 200);
  // token cannot be reused, old JWT is revoked
  assert.equal((await h.api().post('/api/auth/reset-password').send({ token, password: 'Other789x', confirmPassword: 'Other789x' })).status, 400);
  assert.equal((await h.authed(a.token).get('/api/users/me')).status, 401);
  // unknown email gets the same generic answer
  const unknown = await h.api().post('/api/auth/forgot-password').send({ email: 'nobody@nowhere.com' });
  assert.equal(unknown.body.message, res.body.message);
});

test('change password requires the current password', async () => {
  const a = await h.createUser();
  const bad = await h.authed(a.token).post('/api/auth/change-password').send({ currentPassword: 'nope', newPassword: 'Changed123', confirmPassword: 'Changed123' });
  assert.equal(bad.status, 400);
  const ok = await h.authed(a.token).post('/api/auth/change-password').send({ currentPassword: a.password, newPassword: 'Changed123', confirmPassword: 'Changed123' });
  assert.equal(ok.status, 200);
});

test('privacy settings hide profile data from non-contacts', async () => {
  const a = await h.createUser();
  const b = await h.createUser();
  await h.authed(a.token).put('/api/users/privacy').send({ about: 'nobody', lastSeen: 'contacts' });
  const seen = await h.authed(b.token).get(`/api/users/${a.user.id}`);
  assert.equal(seen.body.user.about, null);
  assert.equal(seen.body.user.lastSeen, null);
  assert.equal(seen.body.user.phone, undefined);
});
