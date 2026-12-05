import pg from 'pg';
import { env } from './env.js';

const { Pool } = pg;

/**
 * PostgreSQL connection pool.
 * All queries MUST use parameter placeholders ($1, $2, ...) — never string
 * interpolation — which is the primary defence against SQL injection.
 */
export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  application_name: 'visaflow-api',
});

pool.on('error', (err) => {
  console.error('[db] Unexpected idle client error', err);
});

/**
 * Run a parameterized query.
 * @param {string} text SQL with $1..$n placeholders
 * @param {unknown[]} [params]
 */
export async function query(text, params = []) {
  const started = Date.now();
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - started;
    if (duration > 500) {
      console.warn(`[db] Slow query (${duration}ms): ${text.slice(0, 120)}`);
    }
    return result;
  } catch (err) {
    console.error('[db] Query failed:', err.message);
    throw err;
  }
}

/**
 * Execute a callback inside a transaction. Rolls back on any error.
 * @template T
 * @param {(client: pg.PoolClient) => Promise<T>} callback
 * @returns {Promise<T>}
 */
export async function withTransaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function healthCheck() {
  const { rows } = await query('SELECT 1 AS ok');
  return rows[0]?.ok === 1;
}

export async function closePool() {
  await pool.end();
}
