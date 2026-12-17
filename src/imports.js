const { parse } = require('csv-parse/sync');

const HEADERS = ['reference', 'type', 'amount', 'category', 'occurredOn', 'billPaidOnTime'];

function parseStatement(csv) {
  const [header, ...rows] = parse(csv, { bom: true, skip_empty_lines: true, trim: true });
  if (!header || header.length !== HEADERS.length || !HEADERS.every((name) => header.includes(name))) {
    throw new Error(`CSV headers must be ${HEADERS.join(',')}.`);
  }
  return rows.map((row, index) => {
    const { reference, type, amount, category, occurredOn, billPaidOnTime } =
      Object.fromEntries(header.map((name, column) => [name, row[column]]));
    if (!/^\d+(\.\d{1,2})?$/.test(amount)) throw new Error(`Row ${index + 1}: invalid amount.`);
    if (billPaidOnTime && !['true', 'false'].includes(billPaidOnTime)) {
      throw new Error(`Row ${index + 1}: billPaidOnTime must be true, false, or blank.`);
    }
    return {
      reference,
      type,
      amount: Number(amount),
      category,
      occurredOn,
      billPaidOnTime: billPaidOnTime ? billPaidOnTime === 'true' : undefined,
    };
  });
}

module.exports = { parseStatement };
