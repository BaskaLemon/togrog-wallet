import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, key, registerUser, resetDatabase, topUp } from './helpers.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/**
 * The bugs that lose real money only show up under concurrency: two requests both read
 * "balance 1000", both pass the check, both subtract. These tests fire requests in parallel.
 */
describe('Concurrency (e2e)', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    await resetDatabase(app);
  });
  afterAll(async () => app.close());

  it('never overdraws: 25 parallel transfers of 100 from a balance of 1,000', async () => {
    const sender = await registerUser(app);
    const receiver = await registerUser(app);
    await topUp(app, sender, 1_000);

    const results = await Promise.all(
      Array.from({ length: 25 }, () =>
        http()
          .post('/wallet/transfers')
          .set(sender.auth)
          .send({ toEmail: receiver.email, amount: 100, idempotencyKey: key() }),
      ),
    );

    const statuses = results.map((r) => r.status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(10);
    expect(statuses.filter((s) => s === 422)).toHaveLength(15);
    expect(results.filter((r) => r.status === 422).every((r) => r.body.code === 'INSUFFICIENT_FUNDS')).toBe(true);

    expect((await http().get('/wallet').set(sender.auth)).body.balance).toBe(0);
    expect((await http().get('/wallet').set(receiver.auth)).body.balance).toBe(1_000);
  });

  it('charges once when the same idempotent request arrives 10 times at once', async () => {
    const sender = await registerUser(app);
    const receiver = await registerUser(app);
    await topUp(app, sender, 5_000);
    const body = { toEmail: receiver.email, amount: 700, idempotencyKey: key() };

    const results = await Promise.all(
      Array.from({ length: 10 }, () => http().post('/wallet/transfers').set(sender.auth).send(body)),
    );

    expect(results.every((r) => r.status === 201)).toBe(true);
    expect(new Set(results.map((r) => r.body.transactionId)).size).toBe(1);
    expect(results.filter((r) => r.body.replayed === false)).toHaveLength(1);
    expect((await http().get('/wallet').set(sender.auth)).body.balance).toBe(4_300);
  });

  it("doesn't deadlock when two users pay each other at the same moment", async () => {
    const a = await registerUser(app);
    const b = await registerUser(app);
    await topUp(app, a, 10_000);
    await topUp(app, b, 10_000);

    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) => {
        const [from, to] = i % 2 === 0 ? [a, b] : [b, a];
        return http()
          .post('/wallet/transfers')
          .set(from.auth)
          .send({ toEmail: to.email, amount: 100, idempotencyKey: key() });
      }),
    );

    expect(results.every((r) => r.status === 201)).toBe(true);
    const total =
      (await http().get('/wallet').set(a.auth)).body.balance + (await http().get('/wallet').set(b.auth)).body.balance;
    expect(total).toBe(20_000);
  });

  it('leaves every ledger consistent with its balance after the stampede', async () => {
    const mismatched = await app.get(PrismaService).$queryRaw<{ id: string }[]>`
      SELECT a.id FROM accounts a
      LEFT JOIN ledger_entries e ON e.account_id = a.id
      GROUP BY a.id, a.balance
      HAVING a.balance <> COALESCE(SUM(e.amount), 0)`;
    expect(mismatched).toEqual([]);
  });
});
