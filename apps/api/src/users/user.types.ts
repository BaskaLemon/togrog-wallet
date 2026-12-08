import type { Role, UserStatus } from '../generated/prisma/client.js';

/** The signed-in user as the rest of the app sees it: never carries the password hash. */
export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  status: UserStatus;
}

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: AuthUser;
  }
}
