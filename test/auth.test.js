const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { createApp } = require('../src/app');

async function start(pool) {
  const server = createServer(createApp(pool, 'test-key'));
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
      if (sql.includes('FROM app_users')) return { rows: stored ? [stored] : [] };
      throw new Error(`Unexpected query: ${sql}`);
    },
  });
  const headers = { 'content-type': 'application/json', 'x-api-key': 'test-key' };
  try {
    const registered = await fetch(`${server.url}/api/auth/register`, { method: 'POST', headers, body: JSON.stringify({ fullName: 'Amina Example', email: 'AMINA@example.test', password: 'sample-passphrase-123' }) });
    assert.equal(registered.status, 201);
    assert.notEqual(stored.password_hash, 'sample-passphrase-123');
    assert.ok(stored.password_salt);
    const login = await fetch(`${server.url}/api/auth/login`, { method: 'POST', headers, body: JSON.stringify({ email: 'amina@example.test', password: 'sample-passphrase-123' }) });
    assert.equal(login.status, 200);
    const badLogin = await fetch(`${server.url}/api/auth/login`, { method: 'POST', headers, body: JSON.stringify({ email: 'amina@example.test', password: 'incorrect-password' }) });
    assert.equal(badLogin.status, 401);
  } finally { await server.close(); }
});

test('prevents public admin self-registration', async () => {
  const server = await start({ async query() { throw new Error('Must reject before database access.'); } });
  try {
    const response = await fetch(`${server.url}/api/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': 'test-key' }, body: JSON.stringify({ fullName: 'Admin User', email: 'admin@example.test', password: 'sample-passphrase-123', role: 'admin' }) });
    assert.equal(response.status, 403);
  } finally { await server.close(); }
});
