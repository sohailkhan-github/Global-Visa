/**
 * Local development database.
 * ---------------------------------------------------------------------------
 * Spins up a real PostgreSQL cluster from the `embedded-postgres` binaries so
 * the project can run without Docker. Data is persisted in `.pgdata/`.
 *
 *   npm run db:embedded        # terminal 1 — keep running
 *   npm run db:migrate && npm run db:seed
 *
 * In production use a managed PostgreSQL instance and point DATABASE_URL at it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const databaseDir = path.resolve(__dirname, '../../.pgdata');

const port = Number(process.env.PG_PORT ?? 5432);
const user = process.env.PG_USER ?? 'visaflow';
const password = process.env.PG_PASSWORD ?? 'visaflow_dev';
const database = process.env.PG_DATABASE ?? 'visaflow';

const pg = new EmbeddedPostgres({
  databaseDir,
  port,
  user,
  password,
  persistent: true,
  autoRehydrateSymlinks: true,
  onLog: (message) => console.log(`[pg] ${message}`),
  onError: (error) => console.error('[pg]', error),
});

let shuttingDown = false;
let attached = false;

/**
 * Return details about a cluster that is already running for this data dir.
 * `postmaster.pid` line 1 is the PID and line 4 is the port.
 */
function readRunningPostmaster() {
  const pidFile = path.join(databaseDir, 'postmaster.pid');
  if (!fs.existsSync(pidFile)) return null;

  const lines = fs.readFileSync(pidFile, 'utf8').split(/\r?\n/);
  const pid = Number(lines[0]?.trim());
  const runningPort = Number(lines[3]?.trim());
  if (!Number.isInteger(pid) || pid <= 0) return null;

  try {
    process.kill(pid, 0); // Throws if the process no longer exists.
  } catch {
    return null; // Stale pid file; let pg.start() clean it up.
  }

  return { pid, port: Number.isInteger(runningPort) ? runningPort : null };
}

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;

  if (attached) {
    console.log(
      `\n[embedded] ${signal} received — detaching; the existing PostgreSQL server keeps running.`,
    );
    process.exit(0);
  }

  console.log(`\n[embedded] ${signal} received — stopping PostgreSQL…`);
  try {
    await pg.stop();
  } catch (error) {
    console.error('[embedded] Failed to stop cleanly:', error);
  }
  process.exit(0);
}

async function main() {
  const running = readRunningPostmaster();

  if (running) {
    if (running.port && running.port !== port) {
      console.error(
        `[embedded] PostgreSQL is already running on port ${running.port}, not ${port}.`,
      );
      console.error(
        `[embedded] Stop it first, or run with PG_PORT=${running.port}.`,
      );
      process.exit(1);
    }

    attached = true;
    console.log(
      `[embedded] PostgreSQL is already running (PID ${running.pid}) on port ${running.port ?? port}.`,
    );
    console.log(
      `[embedded] Reusing postgresql://${user}:***@localhost:${port}/${database}`,
    );
    console.log('[embedded] Press Ctrl+C to detach without stopping the server.\n');

    setInterval(() => {}, 60_000);
    return;
  }

  const alreadyInitialised = fs.existsSync(path.join(databaseDir, 'PG_VERSION'));

  if (!alreadyInitialised) {
    console.log(`[embedded] Creating cluster in ${databaseDir}…`);
    await pg.initialise();
  }

  await pg.start();

  try {
    await pg.createDatabase(database);
    console.log(`[embedded] Created database "${database}".`);
  } catch (error) {
    if (/already exists/i.test(String(error?.message ?? error))) {
      console.log(`[embedded] Database "${database}" already exists.`);
    } else {
      throw error;
    }
  }

  console.log(
    `[embedded] PostgreSQL ready at postgresql://${user}:***@localhost:${port}/${database}`,
  );
  console.log('[embedded] Keep this terminal open. Press Ctrl+C to stop.\n');

  // Keep the Node process (and therefore the cluster) alive.
  setInterval(() => {}, 60_000);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

main().catch((error) => {
  console.error('[embedded] Startup failed:', error);
  process.exit(1);
});
