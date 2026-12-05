import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, query } from '../config/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.join(__dirname, 'schema.sql');

async function migrate() {
  const reset = process.argv.includes('--reset');

  if (reset) {
    console.log('[migrate] Dropping public schema…');
    await query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  }

  const sql = await fs.readFile(schemaPath, 'utf8');
  await query(sql);
  console.log('[migrate] Schema applied successfully.');
}

migrate()
  .catch((err) => {
    console.error('[migrate] Failed:', err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
