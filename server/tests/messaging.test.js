const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

let A, B, C, sa, sb, conversationId;

before(async () => {
  await h.startServer();
  [A, B, C] = await Promise.all([h.createUser({ name: 'Alice' }), h.createUser({ name: 'Bob' }), h.createUser({ name: 'Carol' })]);
  const res = await h.authed(A.token).post('/api/conversations').send({ userId: B.user.id });
  conversationId = res.body.conversation.id;
  [sa, sb] = await Promise.all([h.connectSocket(A.token), h.connectSocket(B.token)]);
  await h.wait(200);
});
after(async () => {
  sa?.close();
  sb?.close();
  await h.stopServer();
});

test('browsers can connect with the httpOnly login cookie', async () => {
  const { io: ioClient } = require('socket.io-client');
  const login = await h.api().post('/api/auth/login').send({ identifier: A.email, password: A.password });
  const cookie = login.headers['set-cookie'][0].split(';')[0];
  const s = await new Promise((resolve, reject) => {
    const c = ioClient(h.url(), { transports: ['websocket'], extraHeaders: { cookie }, forceNew: true, reconnection: false });
    c.once('ready', () => resolve(c));
    c.once('connect_error', reject);
  });
  s.close();
});

test('socket connection without a valid token is rejected', async () => {
  await assert.rejects(h.connectSocket('invalid'), /unauthorized/);
});

test('sends and receives a message in real time, then persists it', async () => {
  const incoming = h.once(sb, 'message:new');
  const ack = await h.emit(sa, 'message:send', { conversationId, text: 'Hello Bob 👋' });
  assert.equal(ack.ok, true);
  assert.equal(ack.message.status, 'delivered'); // Bob is online
  const msg = await incoming;
  assert.equal(msg.text, 'Hello Bob 👋');
  assert.equal(msg.senderId, A.user.id);

  const history = await h.authed(B.token).get(`/api/messages/${conversationId}`);
  assert.equal(history.status, 200);
  assert.ok(history.body.messages.some((m) => m.id === msg.id));
});

test('read receipts update the sender', async () => {
  const readEvent = h.once(sa, 'message:read');
  await h.emit(sb, 'message:read', { conversationId });
  const ev = await readEvent;
  assert.ok(ev.updates.length >= 1);
  assert.ok(ev.updates.every((u) => u.status === 'read'));
  const list = await h.authed(A.token).get('/api/conversations');
  assert.equal(list.body.conversations.find((c) => c.id === conversationId).lastMessage.status, 'read');
});

test('typing indicator reaches the other member only', async () => {
  const typing = h.once(sb, 'typing:start');
  sa.emit('typing:start', { conversationId });
  const ev = await typing;
  assert.equal(ev.userId, A.user.id);
});

test('edit, react, star, reply and delete messages', async () => {
  const sent = await h.emit(sa, 'message:send', { conversationId, text: 'Typo mesage' });
  const id = sent.message.id;
  const edit = h.once(sb, 'message:edit');
  assert.equal((await h.emit(sa, 'message:edit', { messageId: id, text: 'Typo message' })).ok, true);
  assert.equal((await edit).text, 'Typo message');

  // only the sender can edit
  assert.equal((await h.emit(sb, 'message:edit', { messageId: id, text: 'hacked' })).ok, false);

  const react = await h.authed(B.token).post(`/api/messages/${id}/reactions`).send({ emoji: '❤️' });
  assert.deepEqual(react.body.reactions, [{ userId: B.user.id, emoji: '❤️' }]);

  const star = await h.authed(B.token).post(`/api/messages/${id}/star`);
  assert.equal(star.body.starred, true);
  const starred = await h.authed(B.token).get('/api/messages/starred');
  assert.ok(starred.body.messages.some((m) => m.id === id));

  const reply = await h.emit(sb, 'message:send', { conversationId, text: 'Replying', replyTo: id });
  assert.equal(reply.message.replyTo.id, id);

  const del = h.once(sb, 'message:delete');
  const res = await h.authed(A.token).delete(`/api/messages/${id}?scope=everyone`);
  assert.equal(res.status, 200);
  assert.equal((await del).scope, 'everyone');
  const after = await h.authed(B.token).get(`/api/messages/${conversationId}`);
  const m = after.body.messages.find((x) => x.id === id);
  assert.equal(m.deleted, true);
  assert.equal(m.text, '');
});

test('forwarding copies a message to another chat', async () => {
  const other = await h.authed(A.token).post('/api/conversations').send({ userId: C.user.id });
  const sent = await h.emit(sa, 'message:send', { conversationId, text: 'Forward me' });
  const res = await h.authed(A.token).post(`/api/messages/${sent.message.id}/forward`).send({ conversationIds: [other.body.conversation.id] });
  assert.equal(res.status, 201);
  assert.equal(res.body.messages[0].forwarded, true);
});

test('pagination returns older pages', async () => {
  for (let i = 0; i < 12; i++) await h.emit(sa, 'message:send', { conversationId, text: `page ${i}` });
  const first = await h.authed(A.token).get(`/api/messages/${conversationId}?limit=5`);
  assert.equal(first.body.messages.length, 5);
  assert.equal(first.body.hasMore, true);
  const older = await h.authed(A.token).get(`/api/messages/${conversationId}?limit=5&before=${first.body.messages[0].id}`);
  assert.equal(older.body.messages.length, 5);
  assert.ok(older.body.messages.at(-1).id < first.body.messages[0].id);
});

test('outsiders cannot read, send to or search a private conversation', async () => {
  assert.equal((await h.authed(C.token).get(`/api/messages/${conversationId}`)).status, 404);
  assert.equal((await h.authed(C.token).get(`/api/conversations/${conversationId}`)).status, 404);
  const sc = await h.connectSocket(C.token);
  const ack = await h.emit(sc, 'message:send', { conversationId, text: 'intruder' });
  assert.equal(ack.ok, false);
  // C does not receive typing events from a room it is not in
  let leaked = false;
  sc.on('typing:start', () => (leaked = true));
  sa.emit('typing:start', { conversationId });
  await h.wait(200);
  assert.equal(leaked, false);
  const search = await h.authed(C.token).get('/api/search?q=Hello');
  assert.equal(search.body.messages.length, 0);
  sc.close();
});

test('message search only covers my conversations', async () => {
  const res = await h.authed(B.token).get('/api/search?q=hello');
  assert.ok(res.body.messages.some((m) => m.conversationId === conversationId));
});

test('chat management: pin, archive, mute, clear', async () => {
  for (const action of ['pin', 'mute', 'archive']) {
    const res = await h.authed(A.token).put(`/api/conversations/${conversationId}`).send({ action, muteHours: 8 });
    assert.equal(res.status, 200);
  }
  const c = (await h.authed(A.token).get(`/api/conversations/${conversationId}`)).body.conversation;
  assert.equal(c.archived, true);
  assert.equal(c.muted, true);
  await h.authed(A.token).put(`/api/conversations/${conversationId}`).send({ action: 'clear' });
  const msgs = await h.authed(A.token).get(`/api/messages/${conversationId}`);
  assert.equal(msgs.body.messages.length, 0);
  // Bob still has his history
  assert.ok((await h.authed(B.token).get(`/api/messages/${conversationId}`)).body.messages.length > 0);
});

test('notifications are created for new messages', async () => {
  const res = await h.authed(B.token).get('/api/notifications');
  assert.ok(res.body.notifications.some((n) => n.type === 'message'));
});
