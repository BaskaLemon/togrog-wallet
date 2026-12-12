import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Migrations need a direct connection; Neon's pooled URL is for the running app.
  // `prisma generate` (run on install) never connects, so a fresh clone without a database still installs;
  // migrate commands fail clearly against the placeholder.
  datasource: {
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? 'postgresql://not-configured@localhost:5432/set-DATABASE_URL',
  },
});
