import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { Prisma, type TransactionType } from '../generated/prisma/client.js';
import type { AuthUser } from '../users/user.types.js';
import type { Env } from '../config/env.js';
import { checkTopUp, checkTransfer, lockOrder, startOfDayUlaanbaatar, toSafeNumber } from './money.js';
import { StepUpService } from '../auth/step-up.service.js';
import { idempotencyMismatch, transferRejected, TransferRejectedError } from './wallet.errors.js';
import type { HistoryQuery, RecipientQuery, TopUpBody, TransferBody } from './wallet.schemas.js';

export const TOP_UP_CLEARING_ACCOUNT_ID = '00000000-0000-4000-8000-000000000001';

const TX_OPTIONS = {
  isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
  maxWait: 10_000,
  timeout: 15_000,
};

interface LockedAccount {
  id: string;
  balance: bigint;
  user_status: string | null;
}

@Injectable()
export class WalletService {
  private readonly dailyLimit: bigint;
  private readonly maxTopUp: number;
  private readonly dailyTopUpLimit: bigint;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly stepUp: StepUpService,
    config: ConfigService<Env, true>,
  ) {
    this.dailyLimit = BigInt(config.get('DAILY_TRANSFER_LIMIT', { infer: true }));
    this.maxTopUp = config.get('MAX_TOP_UP', { infer: true });
    this.dailyTopUpLimit = BigInt(config.get('DAILY_TOP_UP_LIMIT', { infer: true }));
  }

  async getWallet(user: AuthUser) {
    const account = await this.requireAccount(user.id);
    const [sentToday, toppedUpToday] = await Promise.all([
      this.sentToday(this.prisma, account.id),
      this.toppedUpToday(this.prisma, account.id),
    ]);
    return {
      accountId: account.id,
      balance: toSafeNumber(account.balance),
      currency: account.currency,
      dailyLimit: toSafeNumber(this.dailyLimit),
      sentToday: toSafeNumber(sentToday),
      dailyTopUpLimit: toSafeNumber(this.dailyTopUpLimit),
      toppedUpToday: toSafeNumber(toppedUpToday),
      stepUpThreshold: this.stepUp.threshold,
    };
  }

  /** Shows who a payment would go to before the user confirms, without exposing their email or phone. */
  async findRecipient(query: RecipientQuery) {
    const user = await this.prisma.user.findFirst({
      where: query.email ? { email: query.email } : { phone: query.phone },
      select: { fullName: true, status: true, account: { select: { id: true } } },
    });
    if (!user?.account || user.status !== 'ACTIVE') throw new NotFoundException('No wallet found for that recipient');
    return { name: maskName(user.fullName) };
  }

  /** Simulated card top-up: money enters from the clearing account. */
  async topUp(user: AuthUser, body: TopUpBody) {
    if (body.amount > this.maxTopUp) {
      throw new UnprocessableEntityException({
        message: `A single top-up can be at most ${this.maxTopUp} MNT`,
        code: 'TOP_UP_LIMIT',
      });
    }
    const account = await this.requireAccount(user.id);
    try {
      return await this.move({
        type: 'TOP_UP',
        initiatorId: user.id,
        fromAccountId: TOP_UP_CLEARING_ACCOUNT_ID,
        toAccountId: account.id,
        amount: BigInt(body.amount),
        idempotencyKey: body.idempotencyKey,
        viewerAccountId: account.id,
      });
    } catch (error) {
      if (error instanceof TransferRejectedError) throw transferRejected(error.reason);
      throw error;
    }
  }

  async transfer(user: AuthUser, body: TransferBody) {
    await this.stepUp.verify(user, body.amount, body.password);
    const sender = await this.requireAccount(user.id);
    const recipient = await this.prisma.user.findFirst({
      where: body.toEmail ? { email: body.toEmail } : { phone: body.toPhone },
      select: { account: { select: { id: true } } },
    });
    if (!recipient?.account) throw new NotFoundException('No wallet found for that recipient');

    try {
      return await this.move({
        type: 'TRANSFER',
        initiatorId: user.id,
        fromAccountId: sender.id,
        toAccountId: recipient.account.id,
        amount: BigInt(body.amount),
        idempotencyKey: body.idempotencyKey,
        note: body.note,
        viewerAccountId: sender.id,
      });
    } catch (error) {
      if (error instanceof TransferRejectedError) {
        await this.audit.record({
          action: 'wallet.transfer_rejected',
          actorId: user.id,
          targetType: 'account',
          targetId: recipient.account.id,
          metadata: { reason: error.reason, amount: body.amount },
        });
        throw transferRejected(error.reason);
      }
      throw error;
    }
  }

  async history(user: AuthUser, query: HistoryQuery) {
    const account = await this.requireAccount(user.id);
    const entries = await this.prisma.ledgerEntry.findMany({
      where: { accountId: account.id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      include: {
        transaction: {
          select: {
            id: true,
            type: true,
            note: true,
            fromAccount: { select: { id: true, isSystem: true, user: { select: { fullName: true } } } },
            toAccount: { select: { id: true, user: { select: { fullName: true } } } },
          },
        },
      },
    });

    const page = entries.slice(0, query.limit);
    return {
      items: page.map((e) => {
        const incoming = e.amount > 0n;
        const other = incoming ? e.transaction.fromAccount : e.transaction.toAccount;
        return {
          id: e.id,
          transactionId: e.transaction.id,
          type: e.transaction.type,
          direction: incoming ? 'in' : 'out',
          amount: toSafeNumber(incoming ? e.amount : -e.amount),
          balanceAfter: toSafeNumber(e.balanceAfter),
          counterparty: e.transaction.type === 'TOP_UP' ? 'Card top-up' : other.user?.fullName ?? 'Unknown',
          note: e.transaction.note,
          createdAt: e.createdAt,
        };
      }),
      nextCursor: entries.length > query.limit ? page[page.length - 1]?.id : null,
    };
  }

  /**
   * Moves money between two accounts atomically:
   * 1. lock both account rows in a fixed order (no deadlocks between A→B and B→A),
   * 2. re-check the idempotency key under the lock,
   * 3. check balance, status and daily limit on the locked values,
   * 4. update balances and write the transaction and both ledger entries.
   * A CHECK constraint in the database is the last line of defence against a negative balance.
   */
  private async move(input: {
    type: TransactionType;
    initiatorId: string;
    fromAccountId: string;
    toAccountId: string;
    amount: bigint;
    idempotencyKey: string;
    note?: string;
    viewerAccountId: string;
  }) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const [first, second] = lockOrder(input.fromAccountId, input.toAccountId);
        const locked = await tx.$queryRaw<LockedAccount[]>`
          SELECT a.id, a.balance, u.status::text AS user_status
          FROM accounts a LEFT JOIN users u ON u.id = a.user_id
          WHERE a.id IN (${first}::uuid, ${second}::uuid)
          ORDER BY a.id
          FOR UPDATE OF a`;

        const existing = await this.findByIdempotencyKey(tx, input.initiatorId, input.idempotencyKey);
        if (existing) return this.replay(existing, input);

        const from = locked.find((a) => a.id === input.fromAccountId);
        const to = locked.find((a) => a.id === input.toAccountId);
        if (!from || !to) throw new NotFoundException('Account not found');

        if (input.type === 'TRANSFER') {
          const check = checkTransfer({
            amount: input.amount,
            senderAccountId: from.id,
            recipientAccountId: to.id,
            senderBalance: from.balance,
            senderActive: from.user_status === 'ACTIVE',
            recipientActive: to.user_status === 'ACTIVE',
            sentToday: await this.sentToday(tx, from.id),
            dailyLimit: this.dailyLimit,
          });
          if (!check.ok) throw new TransferRejectedError(check.reason);
        } else {
          // Top-ups lock the wallet's row too, so two at once can't both slip under the daily cap.
          const check = checkTopUp({
            amount: input.amount,
            active: to.user_status === 'ACTIVE',
            toppedUpToday: await this.toppedUpToday(tx, to.id),
            dailyTopUpLimit: this.dailyTopUpLimit,
          });
          if (!check.ok) throw new TransferRejectedError(check.reason);
        }

        const [{ balance: fromBalance }] = await tx.$queryRaw<{ balance: bigint }[]>`
          UPDATE accounts SET balance = balance - ${input.amount}, updated_at = now()
          WHERE id = ${from.id}::uuid RETURNING balance`;
        const [{ balance: toBalance }] = await tx.$queryRaw<{ balance: bigint }[]>`
          UPDATE accounts SET balance = balance + ${input.amount}, updated_at = now()
          WHERE id = ${to.id}::uuid RETURNING balance`;

        const transaction = await tx.transaction.create({
          data: {
            type: input.type,
            amount: input.amount,
            fromAccountId: from.id,
            toAccountId: to.id,
            initiatedById: input.initiatorId,
            idempotencyKey: input.idempotencyKey,
            note: input.note,
            entries: {
              create: [
                { accountId: from.id, amount: -input.amount, balanceAfter: fromBalance },
                { accountId: to.id, amount: input.amount, balanceAfter: toBalance },
              ],
            },
          },
        });

        await this.audit.record(
          {
            action: input.type === 'TOP_UP' ? 'wallet.top_up' : 'wallet.transfer',
            actorId: input.initiatorId,
            targetType: 'transaction',
            targetId: transaction.id,
            metadata: { amount: toSafeNumber(input.amount), from: from.id, to: to.id },
          },
          tx,
        );

        const viewerBalance = input.viewerAccountId === from.id ? fromBalance : toBalance;
        return {
          transactionId: transaction.id,
          type: transaction.type,
          amount: toSafeNumber(transaction.amount),
          balance: toSafeNumber(viewerBalance),
          createdAt: transaction.createdAt,
          replayed: false,
        };
      }, TX_OPTIONS);
    } catch (error) {
      // Two requests with the same key raced past the check: the loser hits the unique index.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const existing = await this.findByIdempotencyKey(this.prisma, input.initiatorId, input.idempotencyKey);
        if (existing) return this.replay(existing, input);
      }
      throw error;
    }
  }

  private findByIdempotencyKey(db: Prisma.TransactionClient, initiatorId: string, key: string) {
    return db.transaction.findUnique({
      where: { initiatedById_idempotencyKey: { initiatedById: initiatorId, idempotencyKey: key } },
      include: { entries: true },
    });
  }

  private replay(
    existing: NonNullable<Awaited<ReturnType<WalletService['findByIdempotencyKey']>>>,
    input: { type: TransactionType; amount: bigint; fromAccountId: string; toAccountId: string; viewerAccountId: string },
  ) {
    const same =
      existing.type === input.type &&
      existing.amount === input.amount &&
      existing.fromAccountId === input.fromAccountId &&
      existing.toAccountId === input.toAccountId;
    if (!same) throw idempotencyMismatch();

    const viewerEntry = existing.entries.find((e) => e.accountId === input.viewerAccountId);
    return {
      transactionId: existing.id,
      type: existing.type,
      amount: toSafeNumber(existing.amount),
      balance: viewerEntry ? toSafeNumber(viewerEntry.balanceAfter) : null,
      createdAt: existing.createdAt,
      replayed: true,
    };
  }

  private async sentToday(db: Prisma.TransactionClient, accountId: string): Promise<bigint> {
    const result = await db.transaction.aggregate({
      where: { fromAccountId: accountId, type: 'TRANSFER', createdAt: { gte: startOfDayUlaanbaatar(new Date()) } },
      _sum: { amount: true },
    });
    return result._sum.amount ?? 0n;
  }

  private async toppedUpToday(db: Prisma.TransactionClient, accountId: string): Promise<bigint> {
    const result = await db.transaction.aggregate({
      where: { toAccountId: accountId, type: 'TOP_UP', createdAt: { gte: startOfDayUlaanbaatar(new Date()) } },
      _sum: { amount: true },
    });
    return result._sum.amount ?? 0n;
  }

  private async requireAccount(userId: string) {
    const account = await this.prisma.account.findUnique({ where: { userId } });
    if (!account) throw new NotFoundException('Wallet not found');
    return account;
  }
}

/** "Bat-Erdene Bold" -> "Bat-Erdene B." : enough to confirm the recipient, not enough to dox them. */
export function maskName(fullName: string): string {
  const [first, ...rest] = fullName.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last[0]!.toUpperCase()}.` : first!;
}
