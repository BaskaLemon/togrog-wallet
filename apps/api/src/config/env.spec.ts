import { validateEnv } from './env.js';

const good = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  JWT_SECRET: 'x'.repeat(32),
};

describe('validateEnv', () => {
  it('applies defaults', () => {
    const env = validateEnv(good);
    expect(env.PORT).toBe(3000);
    expect(env.CORS_ORIGINS).toEqual(['http://localhost:3001']);
    expect(env.DAILY_TRANSFER_LIMIT).toBe(5_000_000);
  });

  it('refuses a short JWT secret at startup', () => {
    expect(() => validateEnv({ ...good, JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
  });

  it('refuses a non-Postgres database URL', () => {
    expect(() => validateEnv({ ...good, DATABASE_URL: 'mysql://localhost/db' })).toThrow(/DATABASE_URL/);
  });

  it('splits CORS origins', () => {
    expect(validateEnv({ ...good, CORS_ORIGINS: 'https://a.mn, https://b.mn' }).CORS_ORIGINS).toEqual([
      'https://a.mn',
      'https://b.mn',
    ]);
  });
});

describe('TRUST_PROXY', () => {
  const base = { DATABASE_URL: 'postgresql://u:p@localhost:5432/db', JWT_SECRET: 'x'.repeat(32) };
  it.each([
    ['false', false],
    ['true', true],
    ['1', 1],
    ['loopback', 'loopback'],
  ])('%s -> %p', (raw, parsed) => {
    expect(validateEnv({ ...base, TRUST_PROXY: raw }).TRUST_PROXY).toBe(parsed);
  });
});
