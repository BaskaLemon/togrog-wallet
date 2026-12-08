// Runs before each e2e file, before AppModule is imported, so ConfigModule sees these values.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/togrog_test';
process.env.JWT_SECRET ??= 'e2e-secret-that-is-at-least-32-bytes-long!!';
process.env.DAILY_TRANSFER_LIMIT ??= '100000';
process.env.MAX_TOP_UP ??= '1000000';
process.env.DAILY_TOP_UP_LIMIT ??= '1000000';
process.env.STEP_UP_THRESHOLD ??= '80000';
