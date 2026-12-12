import { StandardSchemaValidationPipe, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import type { Env } from './config/env.js';

/** Everything main.ts applies, shared with the e2e tests so they run the real configuration. */
export function configureApp(app: INestApplication, { docs = false } = {}) {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  const trustProxy = config.get('TRUST_PROXY', { infer: true });
  if (trustProxy !== false) app.getHttpAdapter().getInstance().set('trust proxy', trustProxy);

  const prefix = config.get('API_PREFIX', { infer: true });
  if (prefix) app.setGlobalPrefix(prefix);

  app.use(helmet());
  app.enableCors({ origin: config.get('CORS_ORIGINS', { infer: true }) });
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableShutdownHooks();

  if (docs) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Tögrög Wallet API')
        .setDescription('Accounts, top-ups, transfers and an audited ledger.')
        .setVersion('1.0')
        .addBearerAuth()
        .build(),
    );
    SwaggerModule.setup('docs', app, document);
  }
  return app;
}
