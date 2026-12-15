const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

let A, B, sa, sb, conversationId;

before(async () => {
  await h.startServer();
  [A, B] = await Promise.all([h.createUser({ name: 'Caller' }), h.createUser({ name: 'Callee' })]);
  conversationId = (await h.authed(A.token).post('/api/conversations').send({ userId: B.user.id })).body.conversation.id;
  [sa, sb] = await Promise.all([h.connectSocket(A.token), h.connectSocket(B.token)]);
});
after(async () => {
  sa?.close();
  sb?.close();
  await h.stopServer();
});

test('signaling: initiate → incoming → accept → offer/answer/ICE → end', async () => {
  const incoming = h.once(sb, 'call:incoming');
  const init = await h.emit(sa, 'call:initiate', { conversationId, type: 'video' });
  assert.equal(init.ok, true);
  const inc = await incoming;
  assert.equal(inc.callId, init.callId);
  assert.equal(inc.caller.name, 'Caller');

  const accepted = h.once(sa, 'call:accept');
  assert.equal((await h.emit(sb, 'call:accept', { callId: init.callId })).ok, true);
  await accepted;

  const offer = h.once(sb, 'call:offer');
  await h.emit(sa, 'call:offer', { callId: init.callId, sdp: { type: 'offer', sdp: 'v=0 fake-offer' } });
  assert.equal((await offer).sdp.sdp, 'v=0 fake-offer');
  const answer = h.once(sa, 'call:answer');
  await h.emit(sb, 'call:answer', { callId: init.callId, sdp: { type: 'answer', sdp: 'v=0 fake-answer' } });
  assert.equal((await answer).sdp.type, 'answer');
  const ice = h.once(sb, 'call:ice-candidate');
  await h.emit(sa, 'call:ice-candidate', { callId: init.callId, candidate: { candidate: 'candidate:1 1 udp 1 1.2.3.4 9 typ host', sdpMid: '0', sdpMLineIndex: 0 } });
  assert.ok((await ice).candidate.candidate.startsWith('candidate:'));

  await h.wait(1100);
  const ended = h.once(sb, 'call:end');
  await h.emit(sa, 'call:end', { callId: init.callId });
  const ev = await ended;
  assert.equal(ev.status, 'completed');
  assert.ok(ev.duration >= 1);

  const history = await h.authed(B.token).get('/api/calls');
  assert.equal(history.body.calls[0].status, 'completed');
  assert.equal(history.body.calls[0].direction, 'incoming');
});

test('rejecting a call notifies the caller', async () => {
  const incoming = h.once(sb, 'call:incoming');
  const init = await h.emit(sa, 'call:initiate', { conversationId, type: 'voice' });
  await incoming;
  const ended = h.once(sa, 'call:end');
  await h.emit(sb, 'call:reject', { callId: init.callId });
  assert.equal((await ended).status, 'rejected');
});

test('a third user cannot hijack or relay signals for a call', async () => {
  const C = await h.createUser();
  const sc = await h.connectSocket(C.token);
  const incoming = h.once(sb, 'call:incoming');
  const init = await h.emit(sa, 'call:initiate', { conversationId, type: 'voice' });
  await incoming;
  assert.equal((await h.emit(sc, 'call:accept', { callId: init.callId })).ok, false);
  assert.equal((await h.emit(sc, 'call:offer', { callId: init.callId, sdp: { type: 'offer', sdp: 'x' } })).ok, false);
  await h.emit(sa, 'call:end', { callId: init.callId });
  sc.close();
});

test('calling an offline user records a missed call and notifies them', async () => {
  sb.close();
  await h.wait(200);
  const res = await h.emit(sa, 'call:initiate', { conversationId, type: 'voice' });
  assert.equal(res.ok, false);
  assert.match(res.error, /not available/);
  const notes = await h.authed(B.token).get('/api/notifications');
  assert.ok(notes.body.notifications.some((n) => n.type === 'call_missed'));
});

test('ICE server configuration endpoint', async () => {
  const res = await h.authed(A.token).get('/api/calls/config');
  assert.ok(res.body.iceServers[0].urls.length > 0);
});
