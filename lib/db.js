import { Pool } from 'pg';

// Reuse a single connection pool across hot-reloads in dev.
const globalForPg = globalThis;

function createPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is not set.');
  }
  return new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30000,
  });
}

export const pool = globalForPg.__pgPool || createPool();
if (process.env.NODE_ENV !== 'production') {
  globalForPg.__pgPool = pool;
}

export async function query(text, params) {
  return pool.query(text, params);
}

// Run a set of queries inside a transaction. `fn` receives a client with the
// same `.query(text, params)` signature.
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
