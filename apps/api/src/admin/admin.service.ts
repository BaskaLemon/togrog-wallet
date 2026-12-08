import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { toSafeNumber } from '../wallet/money.js';
import type { AuthUser } from '../users/user.types.js';
import type { AuditQuery, UserListQuery, UserStatusBody } from './admin.schemas.js';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly tokens: TokenService,
  ) {}

  async listUsers(query: UserListQuery) {
    const where = query.search
      ? {
          OR: [
            { email: { contains: query.search, mode: 'insensitive' as const } },
            { fullName: { contains: query.search, mode: 'insensitive' as const } },
            { phone: { contains: query.search } },
          ],
        }
      : {};
    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          role: true,
          status: true,
          createdAt: true,
          account: { select: { balance: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);
    return {
      items: users.map(({ account, ...u }) => ({ ...u, balance: account ? toSafeNumber(account.balance) : 0 })),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async setStatus(admin: AuthUser, userId: string, body: UserStatusBody) {
    if (admin.id === userId) throw new BadRequestException('Admins cannot change their own status');
    const existing = await this.prisma.user.findUnique({ where: { id: userId }, select: { status: true } });
    if (!existing) throw new NotFoundException('User not found');

    const user = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: userId },
        data: { status: body.status },
        select: { id: true, email: true, fullName: true, status: true },
      });
      await this.audit.record(
        {
          action: 'admin.user_status_changed',
          actorId: admin.id,
          targetType: 'user',
          targetId: userId,
          metadata: { from: existing.status, to: body.status, reason: body.reason },
        },
        tx,
      );
      return updated;
    });

    // A frozen user is signed out of every device. Their current access token
    // also stops working at once, because the user is reloaded on every request.
    if (body.status === 'FROZEN') await this.tokens.revokeAll(userId);
    return user;
  }

  async auditLog(query: AuditQuery) {
    const rows = await this.prisma.auditLog.findMany({
      where: query.action ? { action: query.action } : {},
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      include: { actor: { select: { email: true, fullName: true } } },
    });
    const page = rows.slice(0, query.limit);
    return { items: page, nextCursor: rows.length > query.limit ? page[page.length - 1]?.id : null };
  }
}
