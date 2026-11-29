// Helpers for integration tests: the real backend (started by global-setup.ts
// on the test database), driven over HTTP with supertest.
import { PrismaPg } from '@prisma/adapter-pg';
import * as request from 'supertest';
import { PrismaClient } from '../../src/generated/prisma/client';
import { TEST_BACKEND_URL, testDatabaseUrl } from './env';

// BetterAuth rejects sign-ups whose Origin isn't a trusted one
const ORIGIN = process.env.FRONTEND_URL ?? 'http://localhost:3050';

export type TestUser = {
  id: string;
  // keeps the session cookie between requests
  agent: request.Agent;
};

// Direct access to the test database, for setup and cleanup only: what the
// tests check goes through the API.
export const testDatabase = new PrismaClient({
  adapter: new PrismaPg({ connectionString: testDatabaseUrl() }),
});

// Every test starts from an empty database.
export const resetDatabase = async (): Promise<void> => {
  await testDatabase.$executeRawUnsafe(
    'TRUNCATE TABLE "quack", "session", "account", "verification", "user" CASCADE',
  );
};

export const signedOut = (): request.Agent => request.agent(TEST_BACKEND_URL);

let userCount = 0;

// Signs up a fresh user through the real BetterAuth endpoint.
export const signUp = async (name = 'Test Duck'): Promise<TestUser> => {
  userCount += 1;
  const handle = `duck${userCount}`;
  const agent = request.agent(TEST_BACKEND_URL);
  const response = await agent
    .post('/api/auth/sign-up/email')
    .set('Origin', ORIGIN)
    .send({
      email: `${handle}@example.com`,
      password: 'password123',
      name,
      username: handle,
    });
  if (response.status !== 200) {
    throw new Error(
      `Sign-up failed with ${response.status}: ${JSON.stringify(response.body)}`,
    );
  }
  return { id: (response.body as { user: { id: string } }).user.id, agent };
};
