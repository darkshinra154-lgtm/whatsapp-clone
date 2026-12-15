const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

let A, B, C, D;

before(async () => {
  await h.startServer();
  [A, B, C, D] = await Promise.all(['Admin', 'Bilal', 'Chand', 'Dua'].map((name) => h.createUser({ name })));
});
after(h.stopServer);

test('group lifecycle: create, add, permissions, promote, remove, leave', async () => {
  const created = await h.authed(A.token).post('/api/groups').field('name', 'Semester Project').field('participantIds', JSON.stringify([B.user.id, C.user.id]));
  assert.equal(created.status, 201);
  const g = created.body.conversation;
  assert.equal(g.participants.length, 3);
  assert.deepEqual(g.admins, [A.user.id]);

  // non-admin cannot add or remove
  assert.equal((await h.authed(B.token).post(`/api/groups/${g.id}/members`).send({ userIds: [D.user.id] })).status, 403);
  assert.equal((await h.authed(B.token).delete(`/api/groups/${g.id}/members/${C.user.id}`)).status, 403);

  assert.equal((await h.authed(A.token).post(`/api/groups/${g.id}/members`).send({ userIds: [D.user.id] })).status, 200);
  assert.equal((await h.authed(A.token).post(`/api/groups/${g.id}/admins/${B.user.id}`)).status, 200);
  assert.equal((await h.authed(B.token).delete(`/api/groups/${g.id}/members/${C.user.id}`)).status, 200);
  assert.equal((await h.authed(C.token).get(`/api/messages/${g.id}`)).status, 404); // removed member lost access

  // new member does not see messages from before joining
  const dMsgs = await h.authed(D.token).get(`/api/messages/${g.id}`);
  assert.ok(!dMsgs.body.messages.some((m) => m.text.includes('created group')));

  // only-admins-can-send setting
  await h.authed(A.token).put(`/api/groups/${g.id}`).send({ onlyAdminsCanSend: true });
  const blocked = await h.authed(D.token).post('/api/messages').send({ conversationId: g.id, text: 'hi' });
  assert.equal(blocked.status, 403);

  assert.equal((await h.authed(A.token).post(`/api/groups/${g.id}/leave`)).status, 200);
  const after = await h.authed(B.token).get(`/api/conversations/${g.id}`);
  assert.ok(after.body.conversation.admins.includes(B.user.id));
});

test('uploads: valid image accepted and attached to a message', async () => {
  const conv = (await h.authed(A.token).post('/api/conversations').send({ userId: B.user.id })).body.conversation;
  const up = await h.authed(A.token).post('/api/uploads').attach('file', await h.pngBuffer(), 'photo.png');
  assert.equal(up.status, 201);
  assert.equal(up.body.media.kind, 'image');
  assert.ok(up.body.media.thumbnailUrl);
  const msg = await h.authed(A.token).post('/api/messages').send({ conversationId: conv.id, type: 'image', mediaToken: up.body.mediaToken, text: 'Look' });
  assert.equal(msg.status, 201);
  assert.equal(msg.body.message.media.kind, 'image');
  // file is served only to logged-in users
  assert.equal((await h.api().get(up.body.media.url)).status, 401);
  assert.equal((await h.authed(B.token).get(up.body.media.url)).status, 200);
});

test('uploads: dangerous or fake files are rejected', async () => {
  const html = await h.authed(A.token).post('/api/uploads').attach('file', Buffer.from('<script>alert(1)</script>'), { filename: 'x.html', contentType: 'image/png' });
  assert.equal(html.status, 400);
  const exe = await h.authed(A.token).post('/api/uploads').attach('file', Buffer.from('MZ\x90\x00\x03\x00\x00\x00'), 'setup.exe');
  assert.equal(exe.status, 400);
  // a media token from one user cannot be used by another user
  const up = await h.authed(A.token).post('/api/uploads').attach('file', await h.pngBuffer(), 'p.png');
  const conv = (await h.authed(B.token).post('/api/conversations').send({ userId: A.user.id })).body.conversation;
  const stolen = await h.authed(B.token).post('/api/messages').send({ conversationId: conv.id, type: 'image', mediaToken: up.body.mediaToken });
  assert.equal(stolen.status, 400);
});

test('status: contacts can view, strangers cannot; viewers are tracked', async () => {
  await h.authed(A.token).post('/api/conversations').send({ userId: B.user.id });
  const st = await h.authed(A.token).post('/api/status').field('type', 'text').field('text', 'Exam tomorrow 📚').field('privacy', 'contacts');
  assert.equal(st.status, 201);
  const id = st.body.status.id;
  assert.ok(new Date(st.body.status.expiresAt) - Date.now() > 23 * 3600e3);

  const feedB = await h.authed(B.token).get('/api/status');
  assert.ok(feedB.body.updates.some((u) => u.user.id === A.user.id));
  assert.equal((await h.authed(B.token).post(`/api/status/${id}/view`)).status, 200);
  const viewers = await h.authed(A.token).get(`/api/status/${id}/viewers`);
  assert.equal(viewers.body.viewers[0].user.id, B.user.id);

  const stranger = await h.createUser();
  assert.equal((await h.authed(stranger.token).get(`/api/status/${id}`)).status, 403);
  assert.equal((await h.authed(B.token).delete(`/api/status/${id}`)).status, 403);
  assert.equal((await h.authed(A.token).delete(`/api/status/${id}`)).status, 200);
});

test('expired statuses are not returned and are cleaned up', async () => {
  const { Status } = require('../models');
  const { cleanupExpired } = require('../services/status.service');
  await Status.create({ user: A.user.id, type: 'text', text: 'old', expiresAt: new Date(Date.now() - 1000) });
  const feed = await h.authed(A.token).get('/api/status');
  assert.ok(!feed.body.mine.some((s) => s.text === 'old'));
  assert.ok((await cleanupExpired()) >= 1);
});
