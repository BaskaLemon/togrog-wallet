import type { INestApplication } from '@nestjs/common';
import { AuthenticationStorage } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { createTestApp, resetDatabase } from './helpers.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { PrismaRefreshTokenStore } from '../src/auth/prisma-refresh-token.store.js';

/**
 * Runs @nestjs/authentication's own contract suite against the Postgres store,
 * including the concurrency cases that catch a read-then-write "mark as used".
 */
describe('PrismaRefreshTokenStore contract (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
    await resetDatabase(app);
  });
  afterAll(async () => app.close());

  const cases = authenticationStoreContract(
    () => ({ refreshTokens: new PrismaRefreshTokenStore(app.get(PrismaService), new AuthenticationStorage()) }),
    { contracts: ['refreshTokens'], concurrent: true },
  );

  for (const contractCase of cases) {
    it(contractCase.name, () => contractCase.run());
  }
});
