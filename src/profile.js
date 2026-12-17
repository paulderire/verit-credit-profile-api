const PROFILE_WINDOW_MONTHS = 6;

function getProfileWindow(now = new Date()) {
  const start = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (PROFILE_WINDOW_MONTHS - 1), 1),
  ).toISOString().slice(0, 10);
  return [start, now.toISOString().slice(0, 10)];
}

function getProfileFactors(rows, now = new Date()) {
  const [start, end] = getProfileWindow(now);
  const recentRows = rows
    .map((row) => ({
      ...row,
      occurred_on: row.occurred_on instanceof Date
        ? row.occurred_on.toISOString().slice(0, 10)
        : String(row.occurred_on).slice(0, 10),
    }))
    .filter((row) => row.occurred_on >= start && row.occurred_on <= end);
  const incomeMonths = new Set();
  const monthly = new Map();
  const sourceCounts = new Map();
  for (let offset = 0; offset < PROFILE_WINDOW_MONTHS; offset += 1) {
    const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1))
      .toISOString().slice(0, 7);
    monthly.set(month, { month, records: 0, net: 0 });
  }
  let incomeTotal = 0;
  let outgoingTotal = 0;
  let billsOnTime = 0;
  let billsRecorded = 0;

  for (const row of recentRows) {
    const amount = Math.round(Number(row.amount) * 100);
    const month = row.occurred_on.slice(0, 7);
    const activity = monthly.get(month);
    activity.records += 1;
    activity.net += row.type === 'income' ? amount : -amount;
    const source = row.source || 'manual';
    sourceCounts.set(source, (sourceCounts.get(source) || 0) + 1);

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
  const netCashFlow = (incomeTotal - outgoingTotal) / 100;
  const months = [...monthly.values()].reverse().map(({ month, records, net }) => ({
    month,
    records,
    netCashFlow: records ? net / 100 : null,
    partial: month === end.slice(0, 7),
  }));
  const recordedMonths = months.filter((month) => month.records > 0);
  const positiveMonths = recordedMonths.filter((month) => month.netCashFlow > 0).length;
  const negativeMonths = recordedMonths.filter((month) => month.netCashFlow < 0).length;
  const stability = recordedMonths.length < 2 ? 'insufficient_data'
    : positiveMonths && negativeMonths ? 'mixed'
    : negativeMonths ? 'non_positive' : 'non_negative';

  return {
    periodMonths: PROFILE_WINDOW_MONTHS,
    period: { start, end },
    coverage: {
      transactionCount: recentRows.length,
      monthsWithActivity: recordedMonths.length,
      sources: [...sourceCounts].map(([source, count]) => ({ source, count })),
    },
    factors: {
      cashFlowStability: {
        status: stability,
        positiveMonths,
        negativeMonths,
        months,
        explanation: recordedMonths.length < 2
          ? 'At least two months with transactions are needed to compare cash flow.'
          : `${positiveMonths} of ${recordedMonths.length} recorded months had a surplus and ${negativeMonths} had a deficit. Months without records are excluded.`,
      },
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
        incomeTotal: incomeTotal / 100,
        outgoingTotal: outgoingTotal / 100,
        netCashFlow,
        direction: recentRows.length === 0
          ? 'insufficient_data'
          : netCashFlow > 0 ? 'positive' : netCashFlow < 0 ? 'negative' : 'balanced',
        explanation: recentRows.length === 0
          ? 'No transaction records were found in the last six months.'
          : `Recorded income minus bills and expenses was ${netCashFlow.toFixed(2)} over the period.`,
      },
    },
    notice: 'These descriptive factors are not a credit score or a loan decision.',
  };
}

function buildProfile(borrower, rows, includedSources, now) {
  return {
    borrowerId: borrower.id,
    fullName: borrower.fullName,
    profileType: borrower.profileType,
    currency: 'RWF',
    includedSources,
    ...getProfileFactors(rows, now),
  };
}

module.exports = { buildProfile, getProfileFactors, getProfileWindow };
