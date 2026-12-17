const express = require('express');
const path = require('node:path');
const swaggerUi = require('swagger-ui-express');
const openApiSpec = require('../openapi.json');
const { parseStatement } = require('./imports');
const { buildProfile, getProfileWindow } = require('./profile');
const { createHmac, randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const derivePassword = promisify(scrypt);

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await derivePassword(password, salt, 64);
  return { salt, hash: key.toString('hex') };
}

async function verifyPassword(password, salt, expectedHash) {
  const actual = await derivePassword(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

const validUuid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const validBorrowerId = (value) => /^(?:[1-9]\d*)$/.test(value) && Number(value) <= 2147483647;
const IMPORT_SOURCES = ['bank', 'mobile_money', 'regular_payments'];
const SOURCES = ['manual', ...IMPORT_SOURCES];
const BORROWER_FIELDS = 'id, full_name AS "fullName", email, profile_type AS "profileType", created_at AS "createdAt"';

function validSources(sources) {
  return Array.isArray(sources) && sources.length > 0 && sources.length <= SOURCES.length
    && new Set(sources).size === sources.length && sources.every((source) => SOURCES.includes(source));
}

const validEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

function validateTransaction(input) {
  const { type, amount, category, occurredOn, billPaidOnTime } = input || {};
  if (!['income', 'bill', 'expense'].includes(type)) return 'type must be income, bill, or expense.';
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount >= 1e12 || Number(amount.toFixed(2)) !== amount) return 'amount must be a positive number with at most two decimal places.';
  if (typeof category !== 'string' || !category.trim() || category.trim().length > 80) return 'category must contain 1 to 80 characters.';
  const parsedDate = typeof occurredOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(occurredOn) ? new Date(`${occurredOn}T00:00:00Z`) : null;
  if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== occurredOn) return 'occurredOn must be a valid YYYY-MM-DD date.';
  if (type === 'bill' && typeof billPaidOnTime !== 'boolean') return 'billPaidOnTime must be true or false for bills.';
  if (type !== 'bill' && billPaidOnTime !== undefined) return 'billPaidOnTime is only valid for bills.';
  return null;
}

function signAccessToken(user, jwtSecret, ttlSeconds = 3600) {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub: user.id, role: user.role, iat: now, exp: now + ttlSeconds })).toString('base64url');
  const signature = createHmac('sha256', jwtSecret).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${signature}`;
}

function verifyAccessToken(token, jwtSecret) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  const expected = createHmac('sha256', jwtSecret).update(`${header}.${payload}`).digest();
  const actual = Buffer.from(signature, 'base64url');
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const decodedHeader = JSON.parse(Buffer.from(header, 'base64url').toString());
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (decodedHeader.alg !== 'HS256' || decodedHeader.typ !== 'JWT' || typeof claims.sub !== 'string' || !validUuid(claims.sub) || !['borrower', 'lender', 'admin'].includes(claims.role) || !Number.isInteger(claims.exp) || claims.exp <= Math.floor(Date.now() / 1000)) return null;
    return { id: claims.sub, role: claims.role };
  } catch {
    return null;
  }
}

function createApp(pool, jwtSecret = process.env.JWT_SECRET) {
  if (!pool || typeof pool.query !== 'function') {
    throw new Error('A PostgreSQL-compatible pool is required.');
  }
  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must contain at least 32 characters.');
  }

  const app = express();
  app.disable('x-powered-by');
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(express.json({ limit: '256kb' }));

  app.get('/openapi.json', (req, res) => {
    res.json(openApiSpec);
  });
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use('/api', (req, res, next) => {
    if (req.path === '/auth/register' || req.path === '/auth/login') return next();
    const bearer = req.get('authorization')?.match(/^Bearer\s+(\S+)$/i);
    const user = verifyAccessToken(bearer?.[1], jwtSecret);
    if (user) {
      req.auth = user;
      return next();
    }
    return res.status(401).json({ error: 'A valid bearer token is required. Use POST /api/auth/login to obtain one.' });
  });

  // Account auth uses salted password hashes and issues short-lived signed bearer tokens.
  app.post('/api/auth/register', async (req, res, next) => {
    const { fullName, email, password, role = 'borrower' } = req.body || {};
    if (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.trim().length > 120) return res.status(400).json({ error: 'fullName must contain 2 to 120 characters.' });
    if (typeof email !== 'string' || !validEmail(email) || email.length > 254) return res.status(400).json({ error: 'A valid email is required.' });
    if (typeof password !== 'string' || password.length < 10 || password.length > 200) return res.status(400).json({ error: 'password must contain 10 to 200 characters.' });
    if (!['borrower', 'lender', 'admin'].includes(role)) return res.status(400).json({ error: 'role must be borrower, lender, or admin.' });
    if (role === 'admin') return res.status(403).json({ error: 'Admin accounts must be provisioned by an administrator.' });
    try {
      const { salt, hash } = await hashPassword(password);
      const { rows } = await pool.query(
        `INSERT INTO app_users (full_name, email, password_hash, password_salt, role)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, full_name AS "fullName", email, role, created_at AS "createdAt"`,
        [fullName.trim(), email.trim().toLowerCase(), hash, salt, role],
      );
      return res.status(201).json({ ...rows[0], message: 'Account created. Log in to receive a one-hour bearer token.' });
    } catch (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'An account with this email already exists.' });
      next(error);
    }
  });

  app.post('/api/auth/login', async (req, res, next) => {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || password.length > 200 || email.length > 254) return res.status(400).json({ error: 'email and password are required.' });
    try {
      const { rows } = await pool.query(
        `SELECT id, full_name, email, role, password_hash, password_salt
         FROM app_users WHERE email = $1`, [email.trim().toLowerCase()],
      );
      const user = rows[0];
      if (!user || !(await verifyPassword(password, user.password_salt, user.password_hash))) return res.status(401).json({ error: 'Invalid email or password.' });
      const token = signAccessToken(user, jwtSecret);
      return res.json({ token, tokenType: 'Bearer', expiresIn: 3600, user: { id: user.id, fullName: user.full_name, email: user.email, role: user.role } });
    } catch (error) { next(error); }
  });

  app.get('/health', async (req, res, next) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok' });
    } catch (error) {
      next(error);
    }
  });

  function requireRole(role) {
    return (req, res, next) => {
      if (req.auth.role !== role) return res.status(403).json({ error: `A ${role} account is required.` });
      next();
    };
  }

  app.use('/api/borrowers', requireRole('borrower'));

  app.get('/api/borrowers', async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `SELECT ${BORROWER_FIELDS} FROM borrowers WHERE owner_id = $1 ORDER BY id`,
        [req.auth.id],
      );
      res.json({ items: rows, count: rows.length });
    } catch (error) { next(error); }
  });

  async function saveBorrower(req, res, next) {
    const { fullName, email = null, profileType = 'individual' } = req.body || {};
    if (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.trim().length > 120) {
      return res.status(400).json({ error: 'fullName must contain 2 to 120 characters.' });
    }
    if (email !== null && (typeof email !== 'string' || !validEmail(email) || email.length > 254)) {
      return res.status(400).json({ error: 'email must be a valid email address or null.' });
    }
    if (!['individual', 'business'].includes(profileType)) {
      return res.status(400).json({ error: 'profileType must be individual or business.' });
    }
    const fields = [fullName.trim(), email, profileType, req.auth.id];
    try {
      const { rows } = req.borrower
        ? await pool.query(
          `UPDATE borrowers SET full_name = $1, email = $2, profile_type = $3
           WHERE owner_id = $4 AND id = $5 RETURNING ${BORROWER_FIELDS}`,
          [...fields, req.borrower.id],
        )
        : await pool.query(
          `INSERT INTO borrowers (full_name, email, profile_type, owner_id)
           VALUES ($1, $2, $3, $4) RETURNING ${BORROWER_FIELDS}`, fields,
        );
      if (!rows[0]) return res.status(404).json({ error: 'Borrower not found.' });
      return res.status(req.borrower ? 200 : 201).json(rows[0]);
    } catch (error) { next(error); }
  }
  app.post('/api/borrowers', saveBorrower);

  app.use('/api/borrowers/:borrowerId', async (req, res, next) => {
    if (!validBorrowerId(req.params.borrowerId)) return res.status(400).json({ error: 'borrowerId must be a positive integer.' });
    try {
      const { rows } = await pool.query(
        `SELECT ${BORROWER_FIELDS} FROM borrowers WHERE id = $1 AND owner_id = $2`,
        [req.params.borrowerId, req.auth.id],
      );
      if (!rows[0]) return res.status(404).json({ error: 'Borrower not found.' });
      req.borrower = rows[0];
      next();
    } catch (error) { next(error); }
  });

  app.get('/api/borrowers/:borrowerId', (req, res) => res.json(req.borrower));
  app.put('/api/borrowers/:borrowerId', saveBorrower);
  app.delete('/api/borrowers/:borrowerId', async (req, res, next) => {
    try {
      const { rowCount } = await pool.query('DELETE FROM borrowers WHERE id = $1 AND owner_id = $2', [req.borrower.id, req.auth.id]);
      if (!rowCount) return res.status(404).json({ error: 'Borrower not found.' });
      return res.status(204).end();
    } catch (error) { next(error); }
  });

  app.get('/api/borrowers/:borrowerId/shares', async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `SELECT u.email AS "lenderEmail", s.sources, s.updated_at AS "updatedAt"
         FROM profile_shares s JOIN app_users u ON u.id = s.lender_id
         WHERE s.borrower_id = $1 ORDER BY u.email`,
        [req.borrower.id],
      );
      res.json({ items: rows });
    } catch (error) { next(error); }
  });

  app.patch('/api/borrowers/:borrowerId/consent', async (req, res, next) => {
    const { lenderEmail, sharingConsent, sources } = req.body || {};
    if (typeof lenderEmail !== 'string' || lenderEmail.length > 254 || !validEmail(lenderEmail.trim())
        || typeof sharingConsent !== 'boolean') {
      return res.status(400).json({ error: 'Provide a valid lenderEmail and a boolean sharingConsent.' });
    }
    if (sharingConsent && !validSources(sources)) {
      return res.status(400).json({ error: 'Choose one or more distinct financial sources to share.' });
    }
    const email = lenderEmail.trim().toLowerCase();
    try {
      if (!sharingConsent) {
        await pool.query(
          `DELETE FROM profile_shares s USING app_users u
           WHERE s.borrower_id = $1 AND s.lender_id = u.id AND u.email = $2`,
          [req.borrower.id, email],
        );
        return res.json({ lenderEmail: email, sharingConsent: false, sources: [] });
      }

      const { rows } = await pool.query(
        `INSERT INTO profile_shares (borrower_id, lender_id, sources)
         SELECT $1, id, $3 FROM app_users WHERE email = $2 AND role = 'lender'
         ON CONFLICT (borrower_id, lender_id) DO UPDATE SET sources = EXCLUDED.sources, updated_at = NOW()
         RETURNING sources, updated_at AS "updatedAt"`,
        [req.borrower.id, email, sources],
      );
      if (!rows[0]) return res.status(404).json({ error: 'Lender account not found.' });
      return res.json({ lenderEmail: email, sharingConsent: true, ...rows[0] });
    } catch (error) { next(error); }
  });

  app.post('/api/borrowers/:borrowerId/imports', async (req, res, next) => {
    const { source, csv } = req.body || {};
    let { transactions } = req.body || {};
    if (csv !== undefined) {
      if (typeof csv !== 'string' || transactions !== undefined) {
        return res.status(400).json({ error: 'Send either CSV text or a transactions array.' });
      }
      try {
        transactions = parseStatement(csv);
      } catch (error) {
        return res.status(400).json({ error: error.code ? 'The CSV contains an invalid record.' : error.message });
      }
    }
    if (!IMPORT_SOURCES.includes(source) || !Array.isArray(transactions)
        || transactions.length < 1 || transactions.length > 500) {
      return res.status(400).json({ error: 'Choose an import source and provide 1 to 500 transactions.' });
    }
    const records = [];
    for (const [index, transaction] of transactions.entries()) {
      const error = validateTransaction(transaction);
      const reference = transaction?.reference;
      if (error || typeof reference !== 'string' || !reference.trim() || reference.trim().length > 120) {
        return res.status(400).json({ error: `Row ${index + 1}: ${error || 'reference must contain 1 to 120 characters.'}` });
      }
      records.push({
        reference: reference.trim(),
        type: transaction.type,
        amount: transaction.amount,
        category: transaction.category.trim(),
        occurred_on: transaction.occurredOn,
        bill_paid_on_time: transaction.billPaidOnTime ?? null,
      });
    }
    try {
      const { rowCount } = await pool.query(
        `INSERT INTO transactions
           (borrower_id, source, source_reference, type, amount, category, occurred_on, bill_paid_on_time)
         SELECT $1, $2, r.reference, r.type, r.amount, r.category, r.occurred_on, r.bill_paid_on_time
         FROM jsonb_to_recordset($3::jsonb) AS r(
           reference text, type text, amount numeric, category text, occurred_on date, bill_paid_on_time boolean
         )
         ON CONFLICT (borrower_id, source, source_reference) DO NOTHING`,
        [req.borrower.id, source, JSON.stringify(records)],
      );
      return res.status(rowCount ? 201 : 200).json({ imported: rowCount, skipped: records.length - rowCount });
    } catch (error) { next(error); }
  });

  app.post('/api/borrowers/:borrowerId/transactions', async (req, res, next) => {
    const validationError = validateTransaction(req.body);
    if (validationError) return res.status(400).json({ error: validationError });
    const { type, amount, category, occurredOn, billPaidOnTime } = req.body;

    try {
      const { rows } = await pool.query(
        `INSERT INTO transactions
           (borrower_id, type, amount, category, occurred_on, bill_paid_on_time)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, borrower_id AS "borrowerId", type, amount,
                   category, source, occurred_on::text AS "occurredOn",
                   bill_paid_on_time AS "billPaidOnTime"`,
        [
          req.params.borrowerId,
          type,
          amount,
          category.trim(),
          occurredOn,
          type === 'bill' ? billPaidOnTime : null,
        ],
      );
      res.status(201).json(rows[0]);
    } catch (error) {
      if (error.code === '23503') {
        return res.status(404).json({ error: 'Borrower not found.' });
      }
      next(error);
    }
  });

  app.get('/api/borrowers/:borrowerId/transactions', async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `SELECT id, borrower_id AS "borrowerId", type, amount, category, source, source_reference AS "reference",
                occurred_on::text AS "occurredOn", bill_paid_on_time AS "billPaidOnTime", created_at AS "createdAt"
         FROM transactions WHERE borrower_id = $1 ORDER BY occurred_on DESC, created_at DESC`,
        [req.params.borrowerId],
      );
      return res.json({ items: rows, count: rows.length });
    } catch (error) { next(error); }
  });

  app.patch('/api/borrowers/:borrowerId/transactions/:transactionId', async (req, res, next) => {
    const { borrowerId, transactionId } = req.params;
    if (!validBorrowerId(borrowerId) || !validUuid(transactionId)) return res.status(400).json({ error: 'borrowerId must be a positive integer and transactionId must be a valid UUID.' });
    const validationError = validateTransaction(req.body);
    if (validationError) return res.status(400).json({ error: validationError });
    const { type, amount, category, occurredOn, billPaidOnTime } = req.body;
    try {
      const { rows } = await pool.query(
        `UPDATE transactions SET type=$1, amount=$2, category=$3, occurred_on=$4, bill_paid_on_time=$5
         WHERE id=$6 AND borrower_id=$7
         RETURNING id, borrower_id AS "borrowerId", type, amount, category,
                   occurred_on::text AS "occurredOn", bill_paid_on_time AS "billPaidOnTime"`,
        [type, amount, category.trim(), occurredOn, type === 'bill' ? billPaidOnTime : null, transactionId, borrowerId],
      );
      if (!rows[0]) return res.status(404).json({ error: 'Transaction not found for this borrower.' });
      return res.json(rows[0]);
    } catch (error) { next(error); }
  });

  app.delete('/api/borrowers/:borrowerId/transactions/:transactionId', async (req, res, next) => {
    const { borrowerId, transactionId } = req.params;
    if (!validBorrowerId(borrowerId) || !validUuid(transactionId)) return res.status(400).json({ error: 'borrowerId must be a positive integer and transactionId must be a valid UUID.' });
    try {
      const { rowCount } = await pool.query('DELETE FROM transactions WHERE id=$1 AND borrower_id=$2', [transactionId, borrowerId]);
      if (!rowCount) return res.status(404).json({ error: 'Transaction not found for this borrower.' });
      return res.status(204).end();
    } catch (error) { next(error); }
  });

  app.get('/api/borrowers/:borrowerId/profile', async (req, res, next) => {
    const { source } = req.query;
    const sources = source === undefined ? SOURCES : [].concat(source);
    if (!validSources(sources)) return res.status(400).json({ error: 'Choose one or more distinct financial sources.' });
    try {
      const now = new Date();
      const { rows } = await pool.query(
        `SELECT type, amount, occurred_on::text, bill_paid_on_time, source
         FROM transactions
         WHERE borrower_id = $1 AND occurred_on >= $2 AND occurred_on <= $3 AND source = ANY($4::text[])`,
        [req.borrower.id, ...getProfileWindow(now), sources],
      );
      res.json(buildProfile(req.borrower, rows, sources, now));
    } catch (error) { next(error); }
  });

  app.use('/api/lender', requireRole('lender'));

  app.get('/api/lender/borrowers', async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `SELECT b.id AS "borrowerId", b.full_name AS "fullName", b.profile_type AS "profileType",
                s.sources AS "includedSources", s.updated_at AS "sharedAt"
         FROM profile_shares s JOIN borrowers b ON b.id = s.borrower_id
         WHERE s.lender_id = $1 ORDER BY s.updated_at DESC, b.id`,
        [req.auth.id],
      );
      res.json({ items: rows, count: rows.length });
    } catch (error) { next(error); }
  });

  app.get('/api/lender/borrowers/:borrowerId/profile', async (req, res, next) => {
    if (!validBorrowerId(req.params.borrowerId)) return res.status(400).json({ error: 'borrowerId must be a positive integer.' });
    try {
      const now = new Date();
      // Scope the transaction read to the grant in the same database snapshot.
      const { rows } = await pool.query(
        `SELECT b.id, b.full_name AS "fullName", b.profile_type AS "profileType", s.sources,
                t.type, t.amount, t.occurred_on::text, t.bill_paid_on_time, t.source
         FROM profile_shares s JOIN borrowers b ON b.id = s.borrower_id
         LEFT JOIN transactions t ON t.borrower_id = b.id AND t.source = ANY(s.sources)
           AND t.occurred_on >= $3 AND t.occurred_on <= $4
         WHERE b.id = $1 AND s.lender_id = $2`,
        [req.params.borrowerId, req.auth.id, ...getProfileWindow(now)],
      );
      if (!rows[0]) return res.status(403).json({ error: 'This lender does not have consent to view the profile.' });
      res.json(buildProfile(rows[0], rows.filter((row) => row.type !== null), rows[0].sources, now));
    } catch (error) { next(error); }
  });

  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.use((req, res) => {
    res.status(404).json({ error: 'Route not found.' });
  });

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Request body must be valid JSON.' });
    }
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Request body exceeds 256 KB.' });
    if (error.code === '23503') return res.status(404).json({ error: 'The related record no longer exists.' });
    if (error.code === '22P02') {
      return res.status(400).json({ error: 'Invalid identifier or database value.' });
    }
    console.error(error);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  return app;
}

module.exports = { createApp };
