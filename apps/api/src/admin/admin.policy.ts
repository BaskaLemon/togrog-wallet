import { Policy } from '@nestjs/authorization';
import type { AuthUser } from '../users/user.types.js';

@Policy()
export class AdminPolicy {
  /** Back-office access. The role is read from the database on every request, never from the token. */
  manage(user: AuthUser | null) {
    return user?.role === 'ADMIN';
  }
}
