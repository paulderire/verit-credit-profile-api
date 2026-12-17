const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { Pool } = require('pg');
const { createApp } = require('../src/app');

const databaseUrl = process.env.VERIT_TEST_DATABASE_URL;

test('imports statements and enforces account, lender, and source boundaries in PostgreSQL', {
  skip: !databaseUrl && 'Set VERIT_TEST_DATABASE_URL to a migrated test database',
}, async (t) => {
  const pool = new Pool({ connectionString: databaseUrl });
  const server = createApp(pool, 'a synthetic integration test secret of at least 32 characters').listen(0, '127.0.0.1');
  const emails = [];
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    try {
      await pool.query('DELETE FROM borrowers WHERE owner_id IN (SELECT id FROM app_users WHERE email = ANY($1))', [emails]);
      await pool.query('DELETE FROM app_users WHERE email = ANY($1)', [emails]);
    } finally { await pool.end(); }
  });
  await once(server, 'listening');

  async function call(path, status, { token, method = 'GET', body } = {}) {
    const headers = { 'content-type': 'application/json' };
    if (token) headers.authorization = `Bearer ${token}`;
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = response.status === 204 ? null : await response.json();
    assert.equal(response.status, status, `${method} ${path} ${JSON.stringify(data)}`);
    return data;
  }

  async function createAccount(role) {
    const email = `${randomUUID()}@example.test`;
    emails.push(email);
    const password = randomUUID();
    await call('/api/auth/register', 201, { method: 'POST', body: { fullName: 'Assessment User', email, password, role } });
    const { token } = await call('/api/auth/login', 200, { method: 'POST', body: { email, password } });
    return { email, token };
  }

  const owner = await createAccount('borrower');
  const anotherBorrower = await createAccount('borrower');
  const lender = await createAccount('lender');
  const anotherLender = await createAccount('lender');
  const profile = await call('/api/borrowers', 201, {
    token: owner.token, method: 'POST', body: { fullName: 'Kigali Sample Shop', profileType: 'business' },
  });
  assert.equal(profile.profileType, 'business');
  const path = `/api/borrowers/${profile.id}`;
  const lenderPath = `/api/lender/borrowers/${profile.id}/profile`;

  await call(path, 404, anotherBorrower);
  await call(`${path}/transactions`, 403, lender);
  await call(lenderPath, 403, lender);
  assert.deepEqual(await call('/api/lender/borrowers', 200, lender), { items: [], count: 0 });
  await call('/api/lender/borrowers', 403, owner);
  const date = new Date().toISOString().slice(0, 10);
  const csv = `reference,type,amount,category,occurredOn,billPaidOnTime\n001,income,1250.10,"Sales, Kigali",${date},\n002,bill,200,Electricity,${date},true\n`;
  const bankImport = { token: owner.token, method: 'POST', body: { source: 'bank', csv } };
  assert.deepEqual(await call(`${path}/imports`, 201, bankImport), { imported: 2, skipped: 0 });
  assert.deepEqual(await call(`${path}/imports`, 200, bankImport), { imported: 0, skipped: 2 });
  await call(`${path}/imports`, 400, {
    ...bankImport,
    body: { source: 'regular_payments', csv: csv.replace('001', '003') + 'invalid,expense,500,food,2026-02-31,\n' },
  });
  const record = { type: 'income', amount: 300, category: 'Sales', occurredOn: date };
  const retries = await Promise.all(Array.from({ length: 2 }, async () => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}/imports`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${owner.token}` },
      body: JSON.stringify({ source: 'mobile_money', transactions: [{ ...record, reference: 'wallet:1' }] }),
    });
    assert.ok([200, 201].includes(response.status));
    return response.json();
  }));
  assert.equal(retries.reduce((total, result) => total + result.imported, 0), 1);
  const manual = await call(`${path}/transactions`, 201, { token: owner.token, method: 'POST', body: record });
  await call(`${path}/transactions/${manual.id}`, 200, { token: owner.token, method: 'PATCH', body: { ...record, amount: 500 } });
  await call(`${path}/transactions/${manual.id}`, 204, { token: owner.token, method: 'DELETE' });
  const own = await call(`${path}/profile`, 200, owner);
  assert.equal(own.coverage.transactionCount, 3);
  assert.equal(own.factors.cashFlow.netCashFlow, 1350.1);

  const filtered = await call(`${path}/profile?source=bank`, 200, owner);
  assert.equal(filtered.factors.cashFlow.netCashFlow, 1050.1);
  const combined = await call(`${path}/profile?source=bank&source=mobile_money`, 200, owner);
  assert.equal(combined.factors.cashFlow.netCashFlow, 1350.1);
  await call(`${path}/profile?source=bank&source=bank`, 400, owner);
  await call(`${path}/profile?source=unknown`, 400, owner);
  await call(`${path}/profile?source=bank`, 404, anotherBorrower);
  assert.deepEqual(await call(`${path}/shares`, 200, owner), { items: [] });

  const consent = { token: owner.token, method: 'PATCH', body: { lenderEmail: lender.email, sharingConsent: true, sources: ['bank'] } };
  await call(`${path}/consent`, 404, { ...consent, token: anotherBorrower.token });
  await call(`${path}/consent`, 200, consent);
  const inbox = await call('/api/lender/borrowers', 200, lender);
  assert.equal(inbox.count, 1);
  assert.equal(inbox.items[0].borrowerId, profile.id);
  assert.deepEqual(inbox.items[0].includedSources, ['bank']);
  assert.equal(inbox.items[0].email, undefined);
  assert.deepEqual(await call('/api/lender/borrowers', 200, anotherLender), { items: [], count: 0 });
  const shared = await call(lenderPath, 200, lender);
  assert.deepEqual(shared, filtered);
  assert.equal(shared.factors.cashFlow.netCashFlow, 1050.1);
  assert.equal(shared.factors.billPaymentRegularity.onTimeRate, 1);
  assert.deepEqual(shared.coverage.sources, [{ source: 'bank', count: 2 }]);
  assert.equal(shared.email, undefined);
  assert.equal(shared.transactions, undefined);
  await call(lenderPath, 403, anotherLender);
  await call(`${path}/consent`, 200, { ...consent, body: { ...consent.body, sharingConsent: false } });
  await call(lenderPath, 403, lender);
  assert.deepEqual(await call('/api/lender/borrowers', 200, lender), { items: [], count: 0 });
  await call(path, 204, { token: owner.token, method: 'DELETE' });
  await call(path, 404, owner);
});
