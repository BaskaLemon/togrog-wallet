import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from './helpers.js';

// On Vercel the web app and API share one domain, with the API under /api.
describe('API_PREFIX (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.API_PREFIX = 'api';
    app = await createTestApp();
  });
  afterAll(async () => {
    delete process.env.API_PREFIX;
    await app.close();
  });

  it('serves every route under the prefix', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200);
    await request(app.getHttpServer()).post('/api/auth/login').send({ email: 'x@test.mn', password: 'wrong-password-1' }).expect(401);
  });

  it('no longer answers at the root', async () => {
    await request(app.getHttpServer()).get('/health').expect(404);
  });
});
