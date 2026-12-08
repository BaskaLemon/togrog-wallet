import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PasswordHasher } from '@nestjs/authentication';
import request from 'supertest';
import { configureApp } from '../src/app.setup.js';

/**
 * With the web app in front, every request reaches the API from the web server. Unless the API
 * trusts that proxy, one person's failed logins would rate-limit everybody. Here throttling is
 * real (not overridden) and TRUST_PROXY makes it key on X-Forwarded-For.
 */
describe('Rate limiting behind a proxy (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.TRUST_PROXY = 'loopback';
    process.env.AUTH_RATE_LIMIT = '3';
    const { AppModule } = await import('../src/app.module.js');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    delete process.env.TRUST_PROXY;
    delete process.env.AUTH_RATE_LIMIT;
    await app.close();
  });

  const attempt = (ip: string) =>
    request(app.getHttpServer())
      .post('/auth/login')
      .set('x-forwarded-for', ip)
      .send({ email: 'nobody@test.mn', password: 'wrong-password' });

  it('blocks one client after the limit without affecting another', async () => {
    for (let i = 0; i < 3; i++) expect((await attempt('203.0.113.10')).status).toBe(401);
    expect((await attempt('203.0.113.10')).status).toBe(429);

    // A different user behind the same web server still gets through.
    expect((await attempt('198.51.100.7')).status).toBe(401);
  });
});
