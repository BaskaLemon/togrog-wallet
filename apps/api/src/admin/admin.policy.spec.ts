import { AdminPolicy } from './admin.policy.js';
import type { AuthUser } from '../users/user.types.js';

const user = (role: AuthUser['role']): AuthUser => ({
  id: 'u1',
  email: 'u@test.mn',
  fullName: 'Test User',
  role,
  status: 'ACTIVE',
});

describe('AdminPolicy', () => {
  const policy = new AdminPolicy();

  it('lets admins manage', () => expect(policy.manage(user('ADMIN'))).toBe(true));
  it('denies customers', () => expect(policy.manage(user('CUSTOMER'))).toBe(false));
  it('denies guests', () => expect(policy.manage(null)).toBe(false));
});
