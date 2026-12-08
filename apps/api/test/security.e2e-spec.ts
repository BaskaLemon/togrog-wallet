import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, key, registerUser, resetDatabase, topUp, type TestUser } from './helpers.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Test config (setup-env.ts): DAILY_TOP_UP_LIMIT 1,000,000 · STEP_UP_THRESHOLD 80,000 ·
// DAILY_TRANSFER_LIMIT 100,000 · lock after 5 wrong passwords in 15 minutes.
const PASSWORD = 'correct-horse-battery';

describe('Security (e2e)', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  const login = (email: string, password: string) => http().post('/auth/login').send({ email, password });
  const send = (from: TestUser, body: Record<string, unknown>) =>
    http().post('/wallet/transfers').set(from.auth).send({ idempotencyKey: key(), ...body });

  beforeAll(async () => {
    app = await createTestApp();
    await resetDatabase(app);
  });
  afterAll(async () => app.close());

  describe('daily top-up cap', () => {
    it('stops top-ups past the daily total and reports what is left', async () => {
      const user = await registerUser(app);
      await topUp(app, user, 1_000_000);
      const res = await http()
        .post('/wallet/top-ups')
        .set(user.auth)
        .send({ amount: 1, idempotencyKey: key() })
        .expect(422);
      expect(res.body.code).toBe('TOP_UP_DAILY_LIMIT');

      const wallet = await http().get('/wallet').set(user.auth).expect(200);
      expect(wallet.body).toMatchObject({ balance: 1_000_000, toppedUpToday: 1_000_000, dailyTopUpLimit: 1_000_000 });
    });

    it('holds under parallel top-ups: only the ones that fit go through', async () => {
      const user = await registerUser(app);
      const results = await Promise.all(
        Array.from({ length: 3 }, () =>
          http().post('/wallet/top-ups').set(user.auth).send({ amount: 400_000, idempotencyKey: key() }),
        ),
      );
      expect(results.map((r) => r.status).sort((x, y) => x - y)).toEqual([201, 201, 422]);
      const wallet = await http().get('/wallet').set(user.auth).expect(200);
      expect(wallet.body.balance).toBe(800_000);
    });
  });

  describe('per-account login lockout', () => {
    it('locks an email after 5 wrong passwords, even for the right one', async () => {
      const user = await registerUser(app);
      for (let i = 0; i < 5; i++) await login(user.email, 'wrong-password-1').expect(401);

      const locked = await login(user.email, PASSWORD).expect(429);
      expect(locked.body).toMatchObject({ code: 'ACCOUNT_LOCKED', retryAfter: expect.any(Number) });
      expect(locked.body.retryAfter).toBeGreaterThan(14 * 60);
    });

    it('treats an unknown email exactly like a real one, so the lock reveals nothing', async () => {
      for (let i = 0; i < 5; i++) await login('ghost-lock@test.mn', 'wrong-password-1').expect(401);
      const res = await login('ghost-lock@test.mn', 'wrong-password-1').expect(429);
      expect(res.body.code).toBe('ACCOUNT_LOCKED');
    });

    it('counts only failures since the last good sign-in', async () => {
      const user = await registerUser(app);
      for (let i = 0; i < 4; i++) await login(user.email, 'wrong-password-1').expect(401);
      await login(user.email, PASSWORD).expect(200);
      for (let i = 0; i < 4; i++) await login(user.email, 'wrong-password-1').expect(401);
      await login(user.email, PASSWORD).expect(200);
    });

    it('unlocks once the failures are older than the window', async () => {
      const user = await registerUser(app);
      for (let i = 0; i < 5; i++) await login(user.email, 'wrong-password-1').expect(401);
      await login(user.email, PASSWORD).expect(429);

      const prisma = app.get(PrismaService);
      await prisma.$executeRaw`
        UPDATE audit_logs SET created_at = created_at - interval '16 minutes'
        WHERE action = 'auth.login_failed' AND metadata->>'email' = ${user.email}`;
      await login(user.email, PASSWORD).expect(200);
    });
  });

  describe('password check for large transfers', () => {
    let sender: TestUser;
    let friend: TestUser;
    beforeAll(async () => {
      sender = await registerUser(app);
      friend = await registerUser(app);
      await topUp(app, sender, 300_000);
    });

    it('lets small transfers through without a password', async () => {
      await send(sender, { toEmail: friend.email, amount: 79_999 }).expect(201);
    });

    it('asks for the password at the threshold and refuses a wrong one', async () => {
      const missing = await send(sender, { toEmail: friend.email, amount: 80_000 }).expect(403);
      expect(missing.body.code).toBe('STEP_UP_REQUIRED');

      const wrong = await send(sender, { toEmail: friend.email, amount: 80_000, password: 'not-my-password' }).expect(403);
      expect(wrong.body.code).toBe('STEP_UP_FAILED');

      const balance = await http().get('/wallet').set(sender.auth).expect(200);
      expect(balance.body.balance).toBe(300_000 - 79_999);
    });

    it('sends with the right password', async () => {
      const other = await registerUser(app);
      await topUp(app, other, 90_000);
      const res = await send(other, { toEmail: friend.email, amount: 90_000, password: PASSWORD }).expect(201);
      expect(res.body.balance).toBe(0);
    });

    it('counts wrong guesses toward the sign-in lock, so a stolen session cannot brute-force it', async () => {
      const victim = await registerUser(app);
      await topUp(app, victim, 90_000);
      for (let i = 0; i < 5; i++) {
        await send(victim, { toEmail: friend.email, amount: 85_000, password: `guess-${i}-xxxx` }).expect(403);
      }
      const locked = await send(victim, { toEmail: friend.email, amount: 85_000, password: PASSWORD }).expect(429);
      expect(locked.body.code).toBe('ACCOUNT_LOCKED');
      await login(victim.email, PASSWORD).expect(429);
    });

    it('tells clients the threshold', async () => {
      const wallet = await http().get('/wallet').set(sender.auth).expect(200);
      expect(wallet.body.stepUpThreshold).toBe(80_000);
    });
  });

  describe('frozen accounts and sessions', () => {
    it('refuses sign-in to a frozen account, after the password is checked', async () => {
      const prisma = app.get(PrismaService);
      const user = await registerUser(app);
      await prisma.user.update({ where: { id: user.id }, data: { status: 'FROZEN' } });

      await login(user.email, 'wrong-password-1').expect(401); // wrong password says nothing about the freeze
      const res = await login(user.email, PASSWORD).expect(403);
      expect(res.body.code).toBe('ACCOUNT_FROZEN');
      await http().get('/wallet').set(user.auth).expect(401); // the old access token is dead too
    });

    it('signs out of every device', async () => {
      const user = await registerUser(app);
      const phone = await login(user.email, PASSWORD).expect(200);

      await http().post('/me/sign-out-everywhere').set(user.auth).expect(204);

      await http().post('/auth/refresh').send({ refreshToken: user.refreshToken }).expect(401);
      await http().post('/auth/refresh').send({ refreshToken: phone.body.refreshToken }).expect(401);
      const prisma = app.get(PrismaService);
      expect(await prisma.auditLog.count({ where: { action: 'auth.logout_all', actorId: user.id } })).toBe(1);
    });

    it('needs a signed-in user to sign out everywhere', async () => {
      await http().post('/me/sign-out-everywhere').expect(401);
    });
  });
});
