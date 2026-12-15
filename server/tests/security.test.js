// Runs in its own process (node --test isolates files) so the low rate limit only applies here.
process.env.TEST_RATE_LIMIT = '5';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

before(h.startServer);
after(h.stopServer);

test('rate limiting blocks brute-force login attempts', async () => {
  const statuses = [];
  for (let i = 0; i < 8; i++) {
    const res = await h.api().post('/api/auth/login').send({ identifier: 'someone@x.com', password: 'Wrong12345' });
    statuses.push(res.status);
  }
  assert.ok(statuses.includes(429), `expected a 429, got ${statuses.join(',')}`);
});

test('security headers are set and internals are not exposed', async () => {
  const res = await h.api().get('/api/health');
  assert.equal(res.headers['x-powered-by'], undefined);
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
});

test('query operators are rejected', async () => {
  const res = await h.api().get('/api/health?$where=1');
  assert.equal(res.status, 400);
});
