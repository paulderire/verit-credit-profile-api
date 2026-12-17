const express = require('express');
const path = require('node:path');
const swaggerUi = require('swagger-ui-express');
const openApiSpec = require('../openapi.json');
const { getProfileFactors } = require('./profile');
const { randomBytes, scryptSync, timingSafeEqual } = require('node:crypto');

function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return { salt, hash: scryptSync(password, salt, 64).toString('hex') };
}

function verifyPassword(password, salt, expectedHash) {
  const actual = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

const validUuid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const validBorrowerId = (value) => /^(?:[1-9]\d*)$/.test(value) && Number(value) <= 2147483647;
const validEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

function validateTransaction(input) {
  const { type, amount, category, occurredOn, billPaidOnTime } = input || {};
  if (!['income', 'bill', 'expense'].includes(type)) return 'type must be income, bill, or expense.';
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || Math.round(amount * 100) !== amount * 100) return 'amount must be a positive number with at most two decimal places.';
  if (typeof category !== 'string' || !category.trim() || category.trim().length > 80) return 'category must contain 1 to 80 characters.';
  const parsedDate = typeof occurredOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(occurredOn) ? new Date(`${occurredOn}T00:00:00Z`) : null;
  if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== occurredOn) return 'occurredOn must be a valid YYYY-MM-DD date.';
  if (type === 'bill' && typeof billPaidOnTime !== 'boolean') return 'billPaidOnTime must be true or false for bills.';
  if (type !== 'bill' && billPaidOnTime !== undefined) return 'billPaidOnTime is only valid for bills.';
  return null;
}

function createApp(pool, apiKey) {
  if (!pool || typeof pool.query !== 'function') {
    throw new Error('A PostgreSQL-compatible pool is required.');
  }
  if (!apiKey) {
    throw new Error('API_KEY must be configured.');
  }

  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.get('/openapi.json', (req, res) => {
    res.json(openApiSpec);
  });
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use('/api', (req, res, next) => {
    if (req.get('x-api-key') !== apiKey) {
      return res.status(401).json({ error: 'A valid x-api-key header is required.' });
    }
    next();
  });

  // Classroom account auth: password hashes are stored with per-user salts.
  // The demo uses an API-key gate plus user role; production should use expiring sessions/JWTs.
  app.post('/api/auth/register', async (req, res, next) => {
    const { fullName, email, password, role = 'borrower' } = req.body || {};
    if (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.trim().length > 120) return res.status(400).json({ error: 'fullName must contain 2 to 120 characters.' });
    if (typeof email !== 'string' || !validEmail(email) || email.length > 254) return res.status(400).json({ error: 'A valid email is required.' });
    if (typeof password !== 'string' || password.length < 10 || password.length > 200) return res.status(400).json({ error: 'password must contain 10 to 200 characters.' });
    if (!['borrower', 'lender', 'admin'].includes(role)) return res.status(400).json({ error: 'role must be borrower, lender, or admin.' });
    if (role === 'admin') return res.status(403).json({ error: 'Admin accounts must be provisioned by an administrator.' });
    const { salt, hash } = hashPassword(password);
    try {
      const { rows } = await pool.query(
        `INSERT INTO app_users (full_name, email, password_hash, password_salt, role)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, full_name AS "fullName", email, role, created_at AS "createdAt"`,
        [fullName.trim(), email.trim().toLowerCase(), hash, salt, role],
      );
      return res.status(201).json(rows[0]);
    } catch (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'An account with this email already exists.' });
      next(error);
    }
  });

  app.post('/api/auth/login', async (req, res, next) => {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string') return res.status(400).json({ error: 'email and password are required.' });
    try {
      const { rows } = await pool.query(
        `SELECT id, full_name, email, role, password_hash, password_salt
         FROM app_users WHERE email = $1`, [email.trim().toLowerCase()],
      );
      const user = rows[0];
      if (!user || !verifyPassword(password, user.password_salt, user.password_hash)) return res.status(401).json({ error: 'Invalid email or password.' });
      return res.json({ user: { id: user.id, fullName: user.full_name, email: user.email, role: user.role }, message: 'Credentials verified. This classroom API still requires x-api-key for protected requests.' });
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

  app.post('/api/borrowers', async (req, res, next) => {
    const { fullName, email = null } = req.body || {};
    if (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.trim().length > 120) {
      return res.status(400).json({ error: 'fullName must contain 2 to 120 characters.' });
    }
    if (email !== null && (typeof email !== 'string' || !validEmail(email) || email.length > 254)) {
      return res.status(400).json({ error: 'email must be a valid email address or null.' });
    }

    try {
      const { rows } = await pool.query(
        `INSERT INTO borrowers (full_name, email)
         VALUES ($1, $2)
         RETURNING id, full_name AS "fullName", email,
                   sharing_consent AS "sharingConsent", created_at AS "createdAt"`,
        [fullName.trim(), email],
      );
      res.status(201).json(rows[0]);
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/borrowers/:borrowerId', async (req, res, next) => {
    if (!validBorrowerId(req.params.borrowerId)) return res.status(400).json({ error: 'borrowerId must be a positive integer.' });
    try {
      const { rows } = await pool.query(
        `SELECT id, full_name AS "fullName", email,
                sharing_consent AS "sharingConsent", created_at AS "createdAt"
         FROM borrowers WHERE id = $1`,
        [req.params.borrowerId],
      );
      if (!rows[0]) return res.status(404).json({ error: 'Borrower not found.' });
      res.json(rows[0]);
    } catch (error) {
      next(error);
    }
  });

  app.patch('/api/borrowers/:borrowerId/consent', async (req, res, next) => {
    if (!validBorrowerId(req.params.borrowerId)) return res.status(400).json({ error: 'borrowerId must be a positive integer.' });
    const { sharingConsent } = req.body || {};
    if (typeof sharingConsent !== 'boolean') {
      return res.status(400).json({ error: 'sharingConsent must be true or false.' });
    }

    try {
      const { rows } = await pool.query(
        `UPDATE borrowers
         SET sharing_consent = $1, consent_updated_at = NOW()
         WHERE id = $2
         RETURNING id, sharing_consent AS "sharingConsent",
                   consent_updated_at AS "consentUpdatedAt"`,
        [sharingConsent, req.params.borrowerId],
      );
      if (!rows[0]) return res.status(404).json({ error: 'Borrower not found.' });
      res.json(rows[0]);
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/borrowers/:borrowerId/transactions', async (req, res, next) => {
    if (!validBorrowerId(req.params.borrowerId)) return res.status(400).json({ error: 'borrowerId must be a positive integer.' });
    const validationError = validateTransaction(req.body);
    if (validationError) return res.status(400).json({ error: validationError });
    const { type, amount, category, occurredOn, billPaidOnTime } = req.body;

    try {
      const { rows } = await pool.query(
        `INSERT INTO transactions
           (borrower_id, type, amount, category, occurred_on, bill_paid_on_time)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, borrower_id AS "borrowerId", type, amount,
                   category, occurred_on AS "occurredOn",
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
    if (!validBorrowerId(req.params.borrowerId)) return res.status(400).json({ error: 'borrowerId must be a positive integer.' });
    try {
      const borrower = await pool.query('SELECT id FROM borrowers WHERE id = $1', [req.params.borrowerId]);
      if (!borrower.rows[0]) return res.status(404).json({ error: 'Borrower not found.' });
      const { rows } = await pool.query(
        `SELECT id, borrower_id AS "borrowerId", type, amount, category,
                occurred_on AS "occurredOn", bill_paid_on_time AS "billPaidOnTime", created_at AS "createdAt"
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
                   occurred_on AS "occurredOn", bill_paid_on_time AS "billPaidOnTime"`,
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
    if (!validBorrowerId(req.params.borrowerId)) return res.status(400).json({ error: 'borrowerId must be a positive integer.' });
    try {
      const { rows } = await pool.query(
        `SELECT id FROM borrowers WHERE id = $1`,
        [req.params.borrowerId],
      );
      if (!rows[0]) return res.status(404).json({ error: 'Borrower not found.' });

      const transactions = await pool.query(
        `SELECT type, amount, category, occurred_on, bill_paid_on_time
         FROM transactions
         WHERE borrower_id = $1
          AND occurred_on >= (DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '5 months')
         ORDER BY occurred_on`,
        [req.params.borrowerId],
      );
      res.json({
        borrowerId: Number(req.params.borrowerId),
        ...getProfileFactors(transactions.rows),
      });
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/lender/borrowers/:borrowerId/profile', async (req, res, next) => {
    if (!validBorrowerId(req.params.borrowerId)) return res.status(400).json({ error: 'borrowerId must be a positive integer.' });
    try {
      const { rows } = await pool.query(
        `SELECT sharing_consent FROM borrowers WHERE id = $1`,
        [req.params.borrowerId],
      );
      if (!rows[0]) return res.status(404).json({ error: 'Borrower not found.' });
      if (!rows[0].sharing_consent) {
        return res.status(403).json({ error: 'Borrower has not consented to lender sharing.' });
      }

      const transactions = await pool.query(
        `SELECT type, amount, category, occurred_on, bill_paid_on_time
         FROM transactions
         WHERE borrower_id = $1
          AND occurred_on >= (DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '5 months')
         ORDER BY occurred_on`,
        [req.params.borrowerId],
      );
      res.json({
        borrowerId: Number(req.params.borrowerId),
        ...getProfileFactors(transactions.rows),
      });
    } catch (error) {
      next(error);
    }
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
    if (error.code === '22P02') {
      return res.status(400).json({ error: 'Invalid identifier or database value.' });
    }
    console.error(error);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  return app;
}

module.exports = { createApp };
