const PROFILE_WINDOW_MONTHS = 6;

function getProfileFactors(rows, now = new Date()) {
  const cutoff = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (PROFILE_WINDOW_MONTHS - 1), 1),
  ).toISOString().slice(0, 10);
  const recentRows = rows
    .map((row) => ({
      ...row,
      occurred_on: row.occurred_on instanceof Date
        ? row.occurred_on.toISOString().slice(0, 10)
        : String(row.occurred_on).slice(0, 10),
    }))
    .filter((row) => row.occurred_on >= cutoff);
  const incomeMonths = new Set();
  let incomeTotal = 0;
  let outgoingTotal = 0;
  let billsOnTime = 0;
  let billsRecorded = 0;

  for (const row of recentRows) {
    const amount = Number(row.amount);
    const month = row.occurred_on.slice(0, 7);

    if (row.type === 'income') {
      incomeTotal += amount;
      incomeMonths.add(month);
    } else {
      outgoingTotal += amount;
    }

    if (row.type === 'bill') {
      billsRecorded += 1;
      if (row.bill_paid_on_time === true) billsOnTime += 1;
    }
  }

  const incomeMonthCount = incomeMonths.size;
  const incomeConsistency = incomeMonthCount === 0
    ? 'insufficient_data'
    : incomeMonthCount >= 5
      ? 'regular'
      : 'some_gaps';
  const billPaymentRate = billsRecorded === 0
    ? null
    : Number((billsOnTime / billsRecorded).toFixed(2));
  const netCashFlow = Number((incomeTotal - outgoingTotal).toFixed(2));

  return {
    periodMonths: PROFILE_WINDOW_MONTHS,
    factors: {
      incomeConsistency: {
        status: incomeConsistency,
        monthsWithIncome: incomeMonthCount,
        monthsObserved: PROFILE_WINDOW_MONTHS,
        explanation: incomeMonthCount === 0
          ? 'No income records were found in the last six months.'
          : `Income was recorded in ${incomeMonthCount} of the last six months.`,
      },
      billPaymentRegularity: {
        onTimeRate: billPaymentRate,
        onTimeBills: billsOnTime,
        billsRecorded,
        explanation: billsRecorded === 0
          ? 'No bill payment records are available.'
          : `${billsOnTime} of ${billsRecorded} recorded bills were marked paid on time.`,
      },
      cashFlow: {
        incomeTotal: Number(incomeTotal.toFixed(2)),
        outgoingTotal: Number(outgoingTotal.toFixed(2)),
        netCashFlow,
        direction: recentRows.length === 0
          ? 'insufficient_data'
          : netCashFlow >= 0
            ? 'positive'
            : 'negative',
        explanation: recentRows.length === 0
          ? 'No transaction records were found in the last six months.'
          : `Recorded income minus bills and expenses was ${netCashFlow.toFixed(2)} over the period.`,
      },
    },
    notice: 'These descriptive factors are not a credit score or a loan decision.',
  };
}

module.exports = { getProfileFactors };
