import { ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PasswordHasher } from '@nestjs/authentication';
import { UsersRepository } from '../users/users.repository.js';
import { LoginAttempts } from './login-attempts.js';
import type { AuthUser } from '../users/user.types.js';
import type { Env } from '../config/env.js';

/**
 * Asks for the password again before a large transfer, so a stolen session or an unlocked
 * phone can't empty the wallet. Wrong guesses count toward the same lock as sign-in.
 */
@Injectable()
export class StepUpService {
  readonly threshold: number;

  constructor(
    private readonly users: UsersRepository,
    private readonly hasher: PasswordHasher,
    private readonly attempts: LoginAttempts,
    config: ConfigService<Env, true>,
  ) {
    this.threshold = config.get('STEP_UP_THRESHOLD', { infer: true });
  }

  async verify(user: AuthUser, amount: number, password: string | undefined): Promise<void> {
    if (amount < this.threshold) return;
    if (!password) {
      throw new ForbiddenException({
        message: `Enter your password to send ${this.threshold.toLocaleString('en-US')} ₮ or more`,
        code: 'STEP_UP_REQUIRED',
      });
    }
    await this.attempts.assertNotLocked(user.email);
    const found = await this.users.findCredentials(user.email);
    if (!(await this.hasher.verify(password, found?.passwordHash))) {
      await this.attempts.recordFailure(user.email, user.id, 'step_up');
      throw new ForbiddenException({ message: 'That password is not right', code: 'STEP_UP_FAILED' });
    }
  }
}
