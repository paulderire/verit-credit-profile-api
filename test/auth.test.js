const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { createHmac } = require('node:crypto');
const { createApp } = require('../src/app');

const TEST_SECRET = 'test-jwt-secret-must-be-at-least-32-characters-long';

async function start(pool) {
  const server = createServer(createApp(pool, TEST_SECRET));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    close: async () => { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); },
  };
}

test('registers salted password hashes and verifies logins', async () => {
  let stored;
  const server = await start({
    async query(sql, values) {
      if (sql.includes('INSERT INTO app_users')) {
        stored = { full_name: values[0], email: values[1], password_hash: values[2], password_salt: values[3], role: values[4] };
        return { rows: [{ id: '9e6fe77f-7e49-45f1-9fc7-16d1ba6c7e10', fullName: values[0], email: values[1], role: values[4], createdAt: '2026-12-16T00:00:00Z' }] };
      }
      if (sql.includes('FROM borrowers WHERE id')) return { rows: [{ id: 1, fullName: 'Amina Example', email: 'amina@example.test', sharingConsent: false, createdAt: '2026-12-16T00:00:00Z' }] };
      if (sql.includes('FROM app_users')) return { rows: stored ? [{...stored, id: '9e6fe77f-7e49-45f1-9fc7-16d1ba6c7e10', full_name: stored.full_name, email: stored.email}] : [] };
      throw new Error(`Unexpected query: ${sql}`);
    },
  });
  const headers = { 'content-type': 'application/json' };
  try {
    const registered = await fetch(`${server.url}/api/auth/register`, { method: 'POST', headers, body: JSON.stringify({ fullName: 'Amina Example', email: 'AMINA@example.test', password: 'sample-passphrase-123' }) });
    assert.equal(registered.status, 201);
    assert.notEqual(stored.password_hash, 'sample-passphrase-123');
    assert.ok(stored.password_salt);
    const login = await fetch(`${server.url}/api/auth/login`, { method: 'POST', headers, body: JSON.stringify({ email: 'amina@example.test', password: 'sample-passphrase-123' }) });
    assert.equal(login.status, 200);
    const loginResult = await login.json();
    assert.equal(loginResult.tokenType, 'Bearer');
    assert.equal(loginResult.expiresIn, 3600);
    assert.equal(typeof loginResult.token, 'string');
    assert.equal(loginResult.token.split('.').length, 3);
    const protectedWithToken = await fetch(`${server.url}/api/borrowers/1`, {
      headers: { authorization: `Bearer ${loginResult.token}` },
    });
    assert.equal(protectedWithToken.status, 200);
    const badLogin = await fetch(`${server.url}/api/auth/login`, { method: 'POST', headers, body: JSON.stringify({ email: 'amina@example.test', password: 'incorrect-password' }) });
    assert.equal(badLogin.status, 401);
  } finally { await server.close(); }
});

test('rejects invalid or expired bearer tokens on protected routes', async () => {
  const server = await start({ async query(sql) {
    if (sql.includes('FROM borrowers WHERE id')) return { rows: [{ id: 1, fullName: 'Amina', email: null, sharingConsent: false, createdAt: '2026-12-17T00:00:00Z' }] };
    throw new Error(`Unexpected query: ${sql}`);
  } });
  try {
    for (const token of ['garbage', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyIiwiZXhwIjoxfQ.invalid']) {
      const response = await fetch(`${server.url}/api/borrowers/1`, { headers: { authorization: `Bearer ${token}` } });
      assert.equal(response.status, 401);
    }
  } finally { await server.close(); }
});

test('prevents public admin self-registration', async () => {
  const server = await start({ async query() { throw new Error('Must reject before database access.'); } });
  try {
    const response = await fetch(`${server.url}/api/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fullName: 'Admin User', email: 'admin@example.test', password: 'sample-passphrase-123', role: 'admin' }) });
    assert.equal(response.status, 403);
  } finally { await server.close(); }
});
