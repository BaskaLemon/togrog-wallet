import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PasswordHasher } from '@nestjs/authentication';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { ClientThrottlerGuard } from '../src/common/client-throttler.guard.js';

export async function createTestApp(): Promise<INestApplication> {
  const { AppModule } = await import('../src/app.module.js');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PasswordHasher)
    .useValue(new PasswordHasher({ logN: 10 })) // the production cost is ~0.3 s per hash
    .overrideProvider(ClientThrottlerGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return app;
}

/** Empties every table except the system clearing account, which is reset to zero. */
export async function resetDatabase(app: INestApplication) {
  const prisma = app.get(PrismaService);
  await prisma.$executeRawUnsafe(`
    TRUNCATE ledger_entries, transactions, audit_logs, refresh_tokens, revoked_token_families;
    DELETE FROM accounts WHERE NOT is_system;
    UPDATE accounts SET balance = 0 WHERE is_system;
    DELETE FROM users;
  `);
}

export interface TestUser {
  id: string;
  email: string;
  token: string;
  refreshToken: string;
  auth: { authorization: string };
}

let counter = 0;

export async function registerUser(
  app: INestApplication,
  overrides: Partial<{ email: string; fullName: string; phone: string; password: string }> = {},
): Promise<TestUser> {
  counter += 1;
  const body = {
    email: `user${counter}-${randomUUID().slice(0, 8)}@test.mn`,
    fullName: `Test User${counter} Bold`,
    password: 'correct-horse-battery',
    ...overrides,
  };
  const res = await request(app.getHttpServer()).post('/auth/register').send(body).expect(201);
  return {
    id: res.body.user.id,
    email: body.email,
    token: res.body.accessToken,
    refreshToken: res.body.refreshToken,
    auth: { authorization: `Bearer ${res.body.accessToken}` },
  };
}

export async function topUp(app: INestApplication, user: TestUser, amount: number) {
  return request(app.getHttpServer())
    .post('/wallet/top-ups')
    .set(user.auth)
    .send({ amount, idempotencyKey: `topup-${randomUUID()}` })
    .expect(201);
}

export const key = () => `key-${randomUUID()}`;
