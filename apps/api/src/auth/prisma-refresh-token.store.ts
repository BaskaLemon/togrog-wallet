import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type RefreshTokenRecord,
  type RefreshTokenStore,
} from '@nestjs/authentication';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

/**
 * Keeps @nestjs/authentication's refresh tokens in Postgres, so sign-ins survive restarts
 * and work across several API instances. Checked by the package's own contract suite
 * (see prisma-refresh-token.store.e2e-spec.ts), including the concurrency cases.
 */
@Injectable()
export class PrismaRefreshTokenStore implements RefreshTokenStore {
  constructor(
    private readonly prisma: PrismaService,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const row = await this.prisma.refreshToken.findUnique({ where: { id } });
    if (!row) return undefined;
    return {
      id: row.id,
      familyId: row.familyId,
      userId: row.userId,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      familyExpiresAt: row.familyExpiresAt,
      // The contract wants absent optional fields as undefined, never null.
      ...(row.usedAt ? { usedAt: row.usedAt } : {}),
      ...(row.claims ? { claims: row.claims as Record<string, unknown> } : {}),
    };
  }

  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    const now = record.createdAt; // the service's clock, not the database's
    await this.prisma.$transaction([
      this.prisma.refreshToken.create({
        data: {
          id: record.id,
          familyId: record.familyId,
          userId: record.userId,
          createdAt: record.createdAt,
          expiresAt: record.expiresAt,
          familyExpiresAt: record.familyExpiresAt,
          usedAt: record.usedAt ?? null,
          claims: (record.claims ?? undefined) as Prisma.InputJsonValue | undefined,
        },
      }),
      // Keep the tables bounded: families past their absolute expiry can never be used again.
      this.prisma.refreshToken.deleteMany({ where: { familyExpiresAt: { lt: now } } }),
      this.prisma.revokedTokenFamily.deleteMany({ where: { familyExpiresAt: { lt: now } } }),
    ]);
  }

  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    // One conditional write: of several concurrent calls exactly one sees count === 1.
    const { count } = await this.prisma.refreshToken.updateMany({
      where: { id, usedAt: null },
      data: { usedAt: at },
    });
    return count === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    const sample = await this.prisma.refreshToken.findFirst({
      where: { familyId },
      select: { familyExpiresAt: true },
    });
    await this.prisma.revokedTokenFamily.createMany({
      data: [{ familyId, familyExpiresAt: sample?.familyExpiresAt ?? null }],
      skipDuplicates: true,
    });
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    const row = await this.prisma.revokedTokenFamily.findUnique({ where: { familyId } });
    return row !== null;
  }

  async revokeUserRefreshTokens(userId: string): Promise<void> {
    const families = await this.prisma.refreshToken.findMany({
      where: { userId },
      distinct: ['familyId'],
      select: { familyId: true, familyExpiresAt: true },
    });
    if (families.length === 0) return;
    await this.prisma.revokedTokenFamily.createMany({ data: families, skipDuplicates: true });
  }
}
