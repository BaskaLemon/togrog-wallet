import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, key, registerUser, resetDatabase, topUp, type TestUser } from './helpers.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { TOP_UP_CLEARING_ACCOUNT_ID } from '../src/wallet/wallet.service.js';

describe('Wallet (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());

  const send = (from: TestUser, body: Record<string, unknown>) =>
    http().post('/wallet/transfers').set(from.auth).send({ idempotencyKey: key(), ...body });
  const balanceOf = async (user: TestUser) => (await http().get('/wallet').set(user.auth)).body.balance;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await resetDatabase(app);
  });
  afterAll(async () => app.close());

  it('tops up and sends money by email and by phone', async () => {
    const bat = await registerUser(app);
    const saraa = await registerUser(app, { phone: '88112233' });
    await topUp(app, bat, 50_000);

    await send(bat, { toEmail: saraa.email, amount: 12_000, note: 'lunch' }).expect(201);
    await send(bat, { toPhone: '88112233', amount: 3_000 }).expect(201);

    expect(await balanceOf(bat)).toBe(35_000);
    expect(await balanceOf(saraa)).toBe(15_000);
  });

  it('replays an idempotent retry instead of charging twice', async () => {
    const a = await registerUser(app);
    const b = await registerUser(app);
    await topUp(app, a, 10_000);
    const body = { toEmail: b.email, amount: 4_000, idempotencyKey: key() };

    const first = await http().post('/wallet/transfers').set(a.auth).send(body).expect(201);
    const retry = await http().post('/wallet/transfers').set(a.auth).send(body).expect(201);

    expect(retry.body).toMatchObject({ transactionId: first.body.transactionId, replayed: true });
    expect(await balanceOf(a)).toBe(6_000);
  });

  it('refuses to reuse a key for a different payment', async () => {
    const a = await registerUser(app);
    const b = await registerUser(app);
    await topUp(app, a, 10_000);
    const idempotencyKey = key();
    await send(a, { toEmail: b.email, amount: 1_000, idempotencyKey }).expect(201);
    const res = await send(a, { toEmail: b.email, amount: 2_000, idempotencyKey }).expect(409);
    expect(res.body.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  it.each([
    ['more than the balance', 20_000, 'INSUFFICIENT_FUNDS'],
  ])('rejects sending %s', async (_label, amount, code) => {
    const a = await registerUser(app);
    const b = await registerUser(app);
    await topUp(app, a, 10_000);
    const res = await send(a, { toEmail: b.email, amount }).expect(422);
    expect(res.body.code).toBe(code);
    expect(await balanceOf(a)).toBe(10_000);
  });

  it('rejects sending to yourself', async () => {
    const a = await registerUser(app);
    await topUp(app, a, 10_000);
    const res = await send(a, { toEmail: a.email, amount: 100 }).expect(422);
    expect(res.body.code).toBe('SAME_ACCOUNT');
  });

  it('enforces the daily limit across several transfers', async () => {
    const a = await registerUser(app);
    const b = await registerUser(app);
    await topUp(app, a, 500_000);
    await send(a, { toEmail: b.email, amount: 60_000 }).expect(201);
    await send(a, { toEmail: b.email, amount: 40_000 }).expect(201); // exactly at the 100,000 test limit
    const res = await send(a, { toEmail: b.email, amount: 1 }).expect(422);
    expect(res.body.code).toBe('DAILY_LIMIT');
  });

  it('validates amounts', async () => {
    const a = await registerUser(app);
    const b = await registerUser(app);
    await send(a, { toEmail: b.email, amount: -5 }).expect(400);
    await send(a, { toEmail: b.email, amount: 10.5 }).expect(400);
    await send(a, { toEmail: b.email, toPhone: '99999999', amount: 5 }).expect(400);
  });

  it('returns 404 for an unknown recipient', async () => {
    const a = await registerUser(app);
    await topUp(app, a, 1_000);
    await send(a, { toEmail: 'nobody@test.mn', amount: 100 }).expect(404);
  });

  it('shows a masked recipient name before sending', async () => {
    const a = await registerUser(app);
    await registerUser(app, { email: 'anu@test.mn', fullName: 'Anu Ganbold' });
    const res = await http().get('/wallet/recipient').query({ email: 'anu@test.mn' }).set(a.auth).expect(200);
    expect(res.body).toEqual({ name: 'Anu G.' });
  });

  it('pages through history newest first', async () => {
    const a = await registerUser(app);
    const b = await registerUser(app);
    await topUp(app, a, 10_000);
    for (const amount of [100, 200, 300]) await send(a, { toEmail: b.email, amount }).expect(201);

    const page1 = await http().get('/wallet/transactions').query({ limit: 2 }).set(a.auth).expect(200);
    expect(page1.body.items.map((i: { amount: number }) => i.amount)).toEqual([300, 200]);
    expect(page1.body.items[0]).toMatchObject({ direction: 'out', type: 'TRANSFER', balanceAfter: 9_400 });

    const page2 = await http()
      .get('/wallet/transactions')
      .query({ limit: 2, cursor: page1.body.nextCursor })
      .set(a.auth)
      .expect(200);
    expect(page2.body.items.map((i: { amount: number }) => i.amount)).toEqual([100, 10_000]);
    expect(page2.body.nextCursor).toBeNull();
  });

  describe('admin', () => {
    let admin: TestUser;

    beforeAll(async () => {
      admin = await registerUser(app);
      await prisma.user.update({ where: { id: admin.id }, data: { role: 'ADMIN' } });
    });

    it('is closed to customers', async () => {
      const customer = await registerUser(app);
      await http().get('/admin/users').set(customer.auth).expect(403);
      await http().get('/admin/audit-logs').set(customer.auth).expect(403);
    });

    it('freezing an account blocks money and signs the user out at once', async () => {
      const victim = await registerUser(app);
      const friend = await registerUser(app);
      await topUp(app, victim, 5_000);

      await http()
        .patch(`/admin/users/${victim.id}/status`)
        .set(admin.auth)
        .send({ status: 'FROZEN', reason: 'Reported card fraud' })
        .expect(200);

      // Their access token stops working at once, and their refresh token is revoked.
      await send(victim, { toEmail: friend.email, amount: 1_000 }).expect(401);
      await http().post('/auth/refresh').send({ refreshToken: victim.refreshToken }).expect(401);

      // Nobody can send money into a frozen account either.
      await topUp(app, friend, 1_000);
      const inbound = await send(friend, { toEmail: victim.email, amount: 100 }).expect(422);
      expect(inbound.body.code).toBe('RECIPIENT_FROZEN');

      const log = await http().get('/admin/audit-logs').query({ action: 'admin.user_status_changed' }).set(admin.auth);
      expect(log.body.items[0]).toMatchObject({
        targetId: victim.id,
        metadata: { from: 'ACTIVE', to: 'FROZEN', reason: 'Reported card fraud' },
      });
    });

    it("can't freeze itself", async () => {
      await http()
        .patch(`/admin/users/${admin.id}/status`)
        .set(admin.auth)
        .send({ status: 'FROZEN', reason: 'oops' })
        .expect(400);
    });

    it('lists users with balances and never exposes password hashes', async () => {
      const res = await http().get('/admin/users').query({ pageSize: 100 }).set(admin.auth).expect(200);
      expect(res.body.total).toBeGreaterThan(1);
      expect(res.body.items[0]).toHaveProperty('balance');
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|scrypt/);
    });
  });

  it('keeps the books balanced: every transaction nets to zero and balances match the ledger', async () => {
    const unbalanced = await prisma.$queryRaw<{ transaction_id: string }[]>`
      SELECT transaction_id FROM ledger_entries GROUP BY transaction_id HAVING SUM(amount) <> 0`;
    expect(unbalanced).toEqual([]);

    const mismatched = await prisma.$queryRaw<{ id: string }[]>`
      SELECT a.id FROM accounts a
      LEFT JOIN ledger_entries e ON e.account_id = a.id
      GROUP BY a.id, a.balance
      HAVING a.balance <> COALESCE(SUM(e.amount), 0)`;
    expect(mismatched).toEqual([]);

    const clearing = await prisma.account.findUniqueOrThrow({ where: { id: TOP_UP_CLEARING_ACCOUNT_ID } });
    const customerTotal = await prisma.account.aggregate({ where: { isSystem: false }, _sum: { balance: true } });
    expect((customerTotal._sum.balance ?? 0n) + clearing.balance).toBe(0n);
  });
});
