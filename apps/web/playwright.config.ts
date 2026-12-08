import { defineConfig, devices } from '@playwright/test';

const WEB_PORT = 3001;
const API_PORT = 4100;
const API_DIR = '../api';

/**
 * Runs the real stack: the built NestJS API on a test database, and the built Next.js app
 * pointing at it. Needs TEST_DATABASE_URL (migrated) and both apps built first.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}) },
    },
  ],
  webServer: [
    {
      command: `node ${API_DIR}/dist/main.js`,
      url: `http://localhost:${API_PORT}/health`,
      reuseExistingServer: !process.env.CI,
      env: {
        PORT: String(API_PORT),
        DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/togrog_test',
        JWT_SECRET: process.env.JWT_SECRET ?? 'web-e2e-secret-that-is-at-least-32-bytes!!',
        CORS_ORIGINS: `http://localhost:${WEB_PORT}`,
        NODE_ENV: 'test',
        // The web server forwards each browser's IP; trust it from localhost only.
        TRUST_PROXY: 'loopback',
        // Every test browser shares 127.0.0.1, so lift the per-IP sign-in limit for the suite.
        AUTH_RATE_LIMIT: '1000',
      },
    },
    {
      command: `npx next start -p ${WEB_PORT}`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: !process.env.CI,
      env: { API_URL: `http://localhost:${API_PORT}` },
    },
  ],
});
