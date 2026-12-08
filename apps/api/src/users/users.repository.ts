import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import type { AuthUser } from './user.types.js';

const PUBLIC_FIELDS = { id: true, email: true, fullName: true, role: true, status: true } as const;

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string): Promise<AuthUser | null> {
    return this.prisma.user.findUnique({ where: { id }, select: PUBLIC_FIELDS });
  }

  /** The hash is only ever read here, for the password check. */
  findCredentials(email: string) {
    return this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: { ...PUBLIC_FIELDS, passwordHash: true },
    });
  }

  /** Creates the user and their wallet in one transaction. */
  async createWithAccount(input: {
    email: string;
    fullName: string;
    phone?: string;
    passwordHash: string;
  }): Promise<AuthUser> {
    try {
      return await this.prisma.user.create({
        data: {
          email: input.email.toLowerCase(),
          fullName: input.fullName,
          phone: input.phone,
          passwordHash: input.passwordHash,
          account: { create: {} },
        },
        select: PUBLIC_FIELDS,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('An account with that email or phone already exists');
      }
      throw error;
    }
  }
}
