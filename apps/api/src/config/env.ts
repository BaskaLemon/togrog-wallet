import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  // HS256 needs at least 32 bytes; generate with `openssl rand -base64 32`.
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3001')
    .transform((value) => value.split(',').map((origin) => origin.trim()).filter(Boolean)),
  DAILY_TRANSFER_LIMIT: z.coerce.number().int().positive().default(5_000_000),
  MAX_TOP_UP: z.coerce.number().int().positive().default(1_000_000),
  // Total card top-ups per wallet per Ulaanbaatar day.
  DAILY_TOP_UP_LIMIT: z.coerce.number().int().positive().default(3_000_000),
  // Transfers at or above this amount need the account password again.
  STEP_UP_THRESHOLD: z.coerce.number().int().positive().default(500_000),
  // Per-account lockout: this many failed passwords within LOGIN_LOCK_MINUTES locks sign-in for that email.
  LOGIN_MAX_FAILURES: z.coerce.number().int().positive().default(5),
  LOGIN_LOCK_MINUTES: z.coerce.number().int().positive().default(15),
  // Path every route lives under, e.g. "api" when the web app and API share one domain on Vercel.
  API_PREFIX: z.string().regex(/^[a-z0-9-]*$/, 'API_PREFIX may only contain a-z, 0-9 and -').default(''),
  // Swagger UI at /docs. Off in production unless turned on.
  ENABLE_DOCS: z.enum(['true', 'false']).optional(),
  // Sign-in and sign-up attempts per client per minute.
  AUTH_RATE_LIMIT: z.coerce.number().int().positive().default(5),
  // Express "trust proxy": set when the API sits behind the web app or a load balancer, so
  // rate limits key on the real client IP from X-Forwarded-For instead of the proxy's address.
  TRUST_PROXY: z
    .string()
    .default('false')
    .transform((v): boolean | number | string => (v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? Number(v) : v)),
});

export type Env = z.infer<typeof envSchema>;

/** Validates process.env once at startup, so a missing secret fails fast instead of at the first request. */
export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return result.data;
}
