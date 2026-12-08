// Demo data for local development: an admin and two customers with some history.
// Usage: npm run seed   (reads DATABASE_URL from .env)
import 'dotenv/config';
import { PasswordHasher } from '@nestjs/authentication';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const hasher = new PasswordHasher();
const PASSWORD = 'demo-password-123';

const people = [
  { email: 'admin@togrog.mn', fullName: 'Admin Togrog', phone: '99000000', role: 'ADMIN' as const },
  { email: 'bat@togrog.mn', fullName: 'Bat-Erdene Bold', phone: '99110001', role: 'CUSTOMER' as const },
  { email: 'saraa@togrog.mn', fullName: 'Saraa Dorj', phone: '88110002', role: 'CUSTOMER' as const },
];

async function main() {
  const passwordHash = await hasher.hash(PASSWORD);
  for (const person of people) {
    await prisma.user.upsert({
      where: { email: person.email },
      update: {},
      create: { ...person, passwordHash, account: { create: {} } },
    });
  }
  console.log(`Seeded ${people.length} users. Password for all: ${PASSWORD}`);
  console.log('Top up and send money through the API or the web app to build history.');
}

await main().finally(() => prisma.$disconnect());
