import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule, ObserveInstrument } from './app.module.js';
import { configureApp } from './app.setup.js';
import type { Env } from './config/env.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { instrument: ObserveInstrument });
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  // The API map helps attackers as much as developers, so production hides it unless asked.
  const docs = config.get('ENABLE_DOCS', { infer: true }) === 'true' || config.get('NODE_ENV', { infer: true }) !== 'production';
  configureApp(app, { docs });
  const port = config.get('PORT', { infer: true });
  await app.listen(port);
}
await bootstrap();
