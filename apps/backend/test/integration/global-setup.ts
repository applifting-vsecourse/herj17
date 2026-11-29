// Runs once before the integration suite: makes sure the test database exists
// with every migration applied, builds the backend and starts it on the test
// database. The tests then talk to it over HTTP, so nothing is mocked:
// BetterAuth sessions, guards, validation, services and Postgres all take part.
//
// Why a separate process: better-auth ships ES modules only, which Node loads
// fine but Jest's module system can't, so the app can't run inside Jest.
import { ChildProcess, execSync, spawn } from 'child_process';
import { resolve } from 'path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';
import { TEST_BACKEND_URL, TEST_PORT, testDatabaseUrl } from './env';

const BACKEND_ROOT = resolve(__dirname, '../..');
const STARTUP_TIMEOUT_MS = 30_000;

declare global {
  var integrationBackend: ChildProcess | undefined;
}

const ensureDatabase = async (url: string): Promise<void> => {
  const databaseName = new URL(url).pathname.slice(1);
  // CREATE DATABASE has to run from another database on the same server
  const maintenanceUrl = new URL(url);
  maintenanceUrl.pathname = '/postgres';
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: maintenanceUrl.toString() }),
  });
  try {
    const existing = await prisma.$queryRaw<unknown[]>`
      SELECT 1 FROM pg_database WHERE datname = ${databaseName}`;
    if (existing.length === 0) {
      await prisma.$executeRawUnsafe(`CREATE DATABASE "${databaseName}"`);
    }
  } finally {
    await prisma.$disconnect();
  }
};

const waitUntilUp = async (backend: ChildProcess): Promise<void> => {
  const deadline = Date.now() + STARTUP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (backend.exitCode !== null) {
      throw new Error(`Test backend exited with code ${backend.exitCode}`);
    }
    try {
      // any HTTP answer means it's listening; signed out, this one is a 401
      await fetch(`${TEST_BACKEND_URL}/api/quacks`);
      return;
    } catch {
      await new Promise((done) => setTimeout(done, 250));
    }
  }
  throw new Error(`Test backend didn't start within ${STARTUP_TIMEOUT_MS} ms`);
};

export default async function globalSetup(): Promise<void> {
  const databaseUrl = testDatabaseUrl();
  await ensureDatabase(databaseUrl);

  const env = {
    ...process.env,
    DATABASE_URL: databaseUrl,
    PORT: String(TEST_PORT),
    BACKEND_URL: TEST_BACKEND_URL,
    NODE_ENV: 'test',
  };
  execSync('pnpm exec prisma migrate deploy', {
    cwd: BACKEND_ROOT,
    env,
    stdio: 'inherit',
  });
  execSync('pnpm build', { cwd: BACKEND_ROOT, env, stdio: 'inherit' });

  // Variables already set win over the .env file, so the test database and
  // port above override the dev ones.
  const backend = spawn(
    process.execPath,
    ['--env-file-if-exists=.env', 'dist/main.js'],
    { cwd: BACKEND_ROOT, env, stdio: ['ignore', 'ignore', 'inherit'] },
  );
  globalThis.integrationBackend = backend;
  await waitUntilUp(backend);
}
