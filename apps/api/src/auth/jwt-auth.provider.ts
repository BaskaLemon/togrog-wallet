import { Injectable } from '@nestjs/common';
import { AuthenticationRegistry, JwtBearerProvider, type JwtClaims } from '@nestjs/authentication';
import { UsersRepository } from '../users/users.repository.js';
import type { AuthUser } from '../users/user.types.js';

/**
 * Verifies `Authorization: Bearer <jwt>` with the module's accessToken options,
 * then loads the user fresh from the database on every request, so a role change takes
 * effect immediately and a frozen account's tokens stop working at once (401), instead of
 * when they expire.
 */
@Injectable()
export class JwtAuth extends JwtBearerProvider<AuthUser> {
  constructor(
    private readonly users: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this, { order: 1 });
  }

  async validate({ sub }: JwtClaims) {
    const user = sub ? await this.users.findById(sub) : null;
    return user?.status === 'ACTIVE' ? user : null;
  }
}
