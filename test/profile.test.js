const test = require('node:test');
const assert = require('node:assert/strict');
const { getProfileFactors } = require('../src/profile');

test('describes income, bill regularity, and cash flow without producing a score', () => {
  const rows = [
    { type: 'income', amount: '1000', occurred_on: '2026-07-10', bill_paid_on_time: null },
    { type: 'income', amount: '900', occurred_on: '2026-08-10', bill_paid_on_time: null },
    { type: 'bill', amount: '100', occurred_on: '2026-08-12', bill_paid_on_time: true },
    { type: 'expense', amount: '200', occurred_on: '2026-08-15', bill_paid_on_time: null },
    { type: 'income', amount: '5000', occurred_on: '2026-08-31', bill_paid_on_time: null },
  ];

  const profile = getProfileFactors(rows, new Date('2026-08-20T12:00:00Z'));

  assert.equal(profile.factors.incomeConsistency.monthsWithIncome, 2);
  assert.equal(profile.factors.billPaymentRegularity.onTimeRate, 1);
  assert.equal(profile.factors.cashFlow.netCashFlow, 1600);
  assert.equal(profile.factors.cashFlowStability.positiveMonths, 2);
  assert.equal(profile.factors.cashFlowStability.months[0].netCashFlow, null);
  assert.equal(profile.factors.cashFlowStability.months.at(-1).partial, true);
  assert.equal('score' in profile, false);
});

test('reports missing bill and transaction history explicitly', () => {
  const profile = getProfileFactors([], new Date('2026-08-20T12:00:00Z'));

  assert.equal(profile.factors.incomeConsistency.status, 'insufficient_data');
  assert.equal(profile.factors.billPaymentRegularity.onTimeRate, null);
  assert.equal(profile.factors.cashFlow.direction, 'insufficient_data');
});

test('handles PostgreSQL date values returned as JavaScript Date objects', () => {
  const rows = [
    { type: 'income', amount: '850.00', occurred_on: new Date('2026-12-17T00:00:00.000Z'), bill_paid_on_time: null },
    { type: 'bill', amount: '120.00', occurred_on: new Date('2026-12-17T00:00:00.000Z'), bill_paid_on_time: true },
  ];

  const profile = getProfileFactors(rows, new Date('2026-12-17T12:00:00Z'));

  assert.equal(profile.factors.incomeConsistency.monthsWithIncome, 1);
  assert.equal(profile.factors.billPaymentRegularity.billsRecorded, 1);
  assert.equal(profile.factors.cashFlow.netCashFlow, 730);
});
