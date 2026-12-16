require('dotenv').config();

const { Pool } = require('pg');
const { createApp } = require('./app');

const { API_KEY, DATABASE_URL, PORT = 3000 } = process.env;

if (!API_KEY || !DATABASE_URL) {
  const missing = [
    !API_KEY && 'API_KEY',
    !DATABASE_URL && 'DATABASE_URL',
  ].filter(Boolean);
  throw new Error(
    `Missing ${missing.join(' and ')}. Copy .env.example to .env in the project root, ` +
    'set the required values, then restart the server.',
  );
}

const pool = new Pool({ connectionString: DATABASE_URL });
const app = createApp(pool, API_KEY);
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
