require('dotenv').config();

const { Pool } = require('pg');
const { createApp } = require('./app');

const { DATABASE_URL, PORT = 3000 } = process.env;
const JWT_SECRET = process.env.JWT_SECRET || process.env.API_KEY;

if (!DATABASE_URL || !JWT_SECRET || JWT_SECRET.length < 32) {
  const missing = [
    !DATABASE_URL && 'DATABASE_URL',
    (!JWT_SECRET || JWT_SECRET.length < 32) && 'JWT_SECRET (at least 32 characters; API_KEY is accepted during migration)',
  ].filter(Boolean);
  throw new Error(
    `Missing ${missing.join(' and ')}. Copy .env.example to .env in the project root, ` +
    'set the required values, then restart the server.',
  );
}

const pool = new Pool({ connectionString: DATABASE_URL });
const app = createApp(pool, JWT_SECRET);
const server = app.listen(PORT, () => {
  console.log(`Verit API listening on port ${PORT}`);
});

async function shutdown() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
