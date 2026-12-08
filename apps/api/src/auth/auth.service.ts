import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { UsersRepository } from '../users/users.repository.js';
import { AuditService } from '../audit/audit.service.js';
import type { LoginBody, RegisterBody } from './auth.schemas.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly audit: AuditService,
  ) {}

  async register(body: RegisterBody) {
    const user = await this.users.createWithAccount({
      email: body.email,
      fullName: body.fullName,
      phone: body.phone,
      passwordHash: await this.hasher.hash(body.password),
    });
    await this.audit.record({ action: 'auth.register', actorId: user.id, targetType: 'user', targetId: user.id });
    const tokens = await this.tokens.issue(user.id, { method: 'password' });
    return { user, ...tokens };
  }

  async login(body: LoginBody) {
    const found = await this.users.findCredentials(body.email);
    // verify() checks a dummy hash when the email is unknown, so timing reveals nothing.
    const valid = await this.hasher.verify(body.password, found?.passwordHash);
    if (!valid || !found) {
      await this.audit.record({
        action: 'auth.login_failed',
        actorId: found?.id ?? null,
        metadata: { email: body.email },
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    const { passwordHash: _hash, ...user } = found;
    await this.audit.record({ action: 'auth.login', actorId: user.id });
    const tokens = await this.tokens.issue(user.id, { method: 'password' });
    return { user, ...tokens };
  }

  refresh(refreshToken: string) {
    return this.tokens.refresh(refreshToken);
  }

  async logout(refreshToken: string) {
    // Same answer whether or not the token existed (RFC 7009).
    await this.tokens.revoke(refreshToken);
  }
}
