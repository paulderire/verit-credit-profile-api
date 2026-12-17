const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { createHmac } = require('node:crypto');
const { createApp } = require('../src/app');

const TEST_SECRET = 'test-jwt-secret-must-be-at-least-32-characters-long';
function testToken(role = 'borrower') {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub: '9e6fe77f-7e49-45f1-9fc7-16d1ba6c7e10', role, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url');
  const signature = createHmac('sha256', TEST_SECRET).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${signature}`;
}

async function startTestServer(pool) {
  const server = createServer(createApp(pool, TEST_SECRET));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    close: async () => {
      server.closeAllConnections();
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    },
  };
}

test('requires a bearer token and blocks lender profile access without consent', async () => {
  const borrowerId = '1';
  let sharingConsent = false;
  const pool = {
    async query(sql, params) {
      assert.match(sql, /FROM profile_shares/);
      assert.equal(params[1], '9e6fe77f-7e49-45f1-9fc7-16d1ba6c7e10');
      return { rows: sharingConsent ? [{ id: 1, type: null, sources: ['bank'] }] : [] };
    },
  };
  const server = await startTestServer(pool);
  const url = `${server.baseUrl}/api/lender/borrowers/${borrowerId}/profile`;

  try {
    assert.equal((await fetch(url)).status, 401);
    assert.equal((await fetch(url, { headers: { authorization: `Bearer ${testToken()}` } })).status, 403);
    const headers = { authorization: `Bearer ${testToken('lender')}` };
    assert.equal((await fetch(url, { headers })).status, 403);
    sharingConsent = true;
    const allowed = await fetch(url, { headers });
    assert.equal(allowed.status, 200);
    assert.deepEqual((await allowed.json()).includedSources, ['bank']);
  } finally {
    await server.close();
  }
});

test('serves the browser workspace without requiring an API key', async () => {
  const server = await startTestServer({ async query() { return { rows: [] }; } });

  try {
    const response = await fetch(`${server.baseUrl}/`);
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.match(html, /Verit \| Credit profile workspace/);
  } finally {
    await server.close();
  }
});

test('serves Swagger UI and the OpenAPI specification', async () => {
  const server = await startTestServer({ async query() { return { rows: [] }; } });

  try {
    const docsResponse = await fetch(`${server.baseUrl}/api-docs/`);
    const docsHtml = await docsResponse.text();
    assert.equal(docsResponse.status, 200);
    assert.match(docsHtml, /Swagger UI/);

    const specResponse = await fetch(`${server.baseUrl}/openapi.json`);
    const spec = await specResponse.json();
    assert.equal(specResponse.status, 200);
    assert.equal(spec.openapi, '3.0.3');
    assert.equal(spec.components.securitySchemes.BearerAuth.scheme, 'bearer');
    assert.equal(spec.components.schemas.Borrower.properties.id.type, 'integer');
    assert.ok(spec.paths['/api/borrowers/{borrowerId}/profile']);
  } finally {
    await server.close();
  }
});

test('returns a numeric borrower ID and rejects UUID borrower IDs in routes', async () => {
  const pool = {
    async query(sql) {
      if (sql.includes('INSERT INTO borrowers')) {
        return { rows: [{ id: 1, fullName: 'Amina Example', email: 'amina@example.test', sharingConsent: false, createdAt: '2026-12-17T00:00:00Z' }] };
      }
      throw new Error(`Unexpected query: ${sql}`);
    },
  };
  const server = await startTestServer(pool);
  const headers = { authorization: `Bearer ${testToken()}`,'content-type': 'application/json' };

  try {
    const created = await fetch(`${server.baseUrl}/api/borrowers`, {
      method: 'POST', headers,
      body: JSON.stringify({ fullName: 'Amina Example', email: 'amina@example.test' }),
    });
    const borrower = await created.json();
    assert.equal(created.status, 201);
    assert.equal(borrower.id, 1);
    assert.equal(typeof borrower.id, 'number');

    const legacyId = await fetch(`${server.baseUrl}/api/borrowers/a6f83d90-cc62-4b99-8908-1c146fc75f21`, { headers });
    assert.equal(legacyId.status, 400);
  } finally {
    await server.close();
  }
});

test('rejects invalid calendar dates before writing a transaction', async () => {
  const pool = {
    async query(sql) {
      if (sql.includes('FROM borrowers WHERE id')) return { rows: [{ id: 1 }] };
      throw new Error('Invalid input must not reach a write query.');
    },
  };
  const server = await startTestServer(pool);

  try {
    const response = await fetch(
      `${server.baseUrl}/api/borrowers/1/transactions`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${testToken()}`,
        },
        body: JSON.stringify({
          type: 'bill',
          amount: 100,
          category: 'utilities',
          occurredOn: '2026-02-31',
          billPaidOnTime: true,
        }),
      },
    );
    assert.equal(response.status, 400);
  } finally {
    await server.close();
  }
});

test('validates transaction ownership and supports transaction CRUD', async () => {
  const borrowerId = '1';
  const transactionId = 'b7f83d90-cc62-4b99-8908-1c146fc75f21';
  let updated = false;
  let deleted = false;
  const pool = {
    async query(sql) {
      if (sql.includes('FROM borrowers WHERE id')) return { rows: [{ id: Number(borrowerId) }] };
      if (sql.includes('FROM transactions WHERE borrower_id')) return { rows: [{ id: transactionId, type: 'income', amount: '100.00' }] };
      if (sql.includes('UPDATE transactions')) { updated = true; return { rows: [{ id: transactionId, borrowerId: Number(borrowerId), type: 'income' }] }; }
      if (sql.includes('DELETE FROM transactions')) { deleted = true; return { rowCount: 1 }; }
      throw new Error(`Unexpected query: ${sql}`);
    },
  };
  const server = await startTestServer(pool);
  const headers = { authorization: `Bearer ${testToken()}`,'content-type': 'application/json' };
  const transaction = { type: 'income', amount: 120, category: 'salary', occurredOn: '2026-12-01' };
  try {
    const list = await fetch(`${server.baseUrl}/api/borrowers/${borrowerId}/transactions`, { headers });
    assert.equal(list.status, 200);
    const edit = await fetch(`${server.baseUrl}/api/borrowers/${borrowerId}/transactions/${transactionId}`, { method: 'PATCH', headers, body: JSON.stringify(transaction) });
    assert.equal(edit.status, 200);
    assert.equal(updated, true);
    const remove = await fetch(`${server.baseUrl}/api/borrowers/${borrowerId}/transactions/${transactionId}`, { method: 'DELETE', headers });
    assert.equal(remove.status, 204);
    assert.equal(deleted, true);
  } finally { await server.close(); }
});
