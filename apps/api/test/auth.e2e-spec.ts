import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, registerUser, resetDatabase } from './helpers.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('Auth (e2e)', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    await resetDatabase(app);
  });
  afterAll(async () => app.close());

  it('registers, signs in through the real route, and reads /me', async () => {
    await registerUser(app, { email: 'saraa@test.mn', password: 'correct-horse-battery' });
    const login = await http()
      .post('/auth/login')
      .send({ email: 'SARAA@test.mn', password: 'correct-horse-battery' })
      .expect(200);

    expect(login.body).toMatchObject({ accessToken: expect.any(String), refreshToken: expect.any(String) });
    expect(JSON.stringify(login.body)).not.toMatch(/passwordHash|scrypt/);

    const me = await http().get('/me').set('authorization', `Bearer ${login.body.accessToken}`).expect(200);
    expect(me.body).toMatchObject({ email: 'saraa@test.mn', role: 'CUSTOMER', status: 'ACTIVE' });
  });

  it('creates a zero-balance wallet with every new user', async () => {
    const user = await registerUser(app);
    const wallet = await http().get('/wallet').set(user.auth).expect(200);
    expect(wallet.body).toMatchObject({ balance: 0, currency: 'MNT' });
  });

  it('refuses a duplicate email with 409', async () => {
    await registerUser(app, { email: 'dup@test.mn' });
    await http()
      .post('/auth/register')
      .send({ email: 'dup@test.mn', fullName: 'Someone Else', password: 'correct-horse-battery' })
      .expect(409);
  });

  it('validates the body with field-level messages', async () => {
    const res = await http().post('/auth/register').send({ email: 'nope', fullName: 'A', password: 'short' }).expect(400);
    expect(res.body.message.join(' ')).toMatch(/email/);
    expect(res.body.message.join(' ')).toMatch(/password/i);
  });

  it('answers the same way for an unknown email and a wrong password', async () => {
    await registerUser(app, { email: 'known@test.mn' });
    const unknown = await http().post('/auth/login').send({ email: 'ghost@test.mn', password: 'whatever-123' }).expect(401);
    const wrong = await http().post('/auth/login').send({ email: 'known@test.mn', password: 'whatever-123' }).expect(401);
    expect(unknown.body.message).toBe(wrong.body.message);
  });

  it('records failed sign-ins in the audit log', async () => {
    const prisma = app.get(PrismaService);
    const before = await prisma.auditLog.count({ where: { action: 'auth.login_failed' } });
    await http().post('/auth/login').send({ email: 'ghost2@test.mn', password: 'whatever-123' }).expect(401);
    expect(await prisma.auditLog.count({ where: { action: 'auth.login_failed' } })).toBe(before + 1);
  });

  it('rejects requests without a token, and with a forged one', async () => {
    await http().get('/wallet').expect(401);
    await http().get('/wallet').set('authorization', 'Bearer not.a.jwt').expect(401);
  });

  describe('refresh tokens', () => {
    it('rotate: each refresh token works exactly once', async () => {
      const user = await registerUser(app);
      const first = await http().post('/auth/refresh').send({ refreshToken: user.refreshToken }).expect(200);
      expect(first.body.refreshToken).not.toBe(user.refreshToken);

      const second = await http().post('/auth/refresh').send({ refreshToken: first.body.refreshToken }).expect(200);
      await http().get('/me').set('authorization', `Bearer ${second.body.accessToken}`).expect(200);
    });

    it('detect theft: reusing a spent token revokes the whole family', async () => {
      const user = await registerUser(app);
      const rotated = await http().post('/auth/refresh').send({ refreshToken: user.refreshToken }).expect(200);

      // An attacker replays the original, already-spent token...
      await http().post('/auth/refresh').send({ refreshToken: user.refreshToken }).expect(401);
      // ...so the legitimate newer token stops working too, forcing a fresh sign-in.
      await http().post('/auth/refresh').send({ refreshToken: rotated.body.refreshToken }).expect(401);
    });

    it('stop working after logout', async () => {
      const user = await registerUser(app);
      await http().post('/auth/logout').send({ refreshToken: user.refreshToken }).expect(204);
      await http().post('/auth/refresh').send({ refreshToken: user.refreshToken }).expect(401);
    });

    it('are stored hashed, never in plain text', async () => {
      const user = await registerUser(app);
      const rows = await app.get(PrismaService).refreshToken.findMany({ where: { userId: user.id } });
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.map((r) => r.id)).not.toContain(user.refreshToken);
    });
  });
});
