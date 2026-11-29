// Points the integration tests at their own database, never the dev one.
// Loaded before every test file (jest setupFiles) and by the global setup.
import { resolve } from 'path';
import { config } from 'dotenv';

// apps/backend/.env (`pnpm env:check` creates it from .env.example, in CI too)
config({ path: resolve(__dirname, '../../.env'), quiet: true });

// The backend under test runs on its own port, next to a dev server on 4050.
export const TEST_PORT = Number(process.env.TEST_PORT ?? 4051);
export const TEST_BACKEND_URL = `http://localhost:${TEST_PORT}`;

/**
 * TEST_DATABASE_URL if set, otherwise DATABASE_URL with the database renamed
 * to `quacker_test`: same Docker Postgres as dev, separate database. Refuses
 * any database whose name doesn't end in `_test`, because every test starts by
 * wiping it.
 */
export const testDatabaseUrl = (): string => {
  const source = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!source) {
    throw new Error(
      'Set TEST_DATABASE_URL or DATABASE_URL for integration tests',
    );
  }
  const url = new URL(source);
  if (!process.env.TEST_DATABASE_URL) url.pathname = '/quacker_test';
  if (!url.pathname.endsWith('_test')) {
    throw new Error(
      `Refusing to run integration tests against "${url.pathname.slice(1)}": its name must end in _test`,
    );
  }
  return url.toString();
};
