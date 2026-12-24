import { PrismaClient } from '@prisma/client';
import { seedDatabase } from './seed-lib.js';

const prisma = new PrismaClient();

async function main() {
  const result = await seedDatabase(prisma, { reset: process.argv.includes('--reset') });
  console.log(
    `Seeded ${result.quotes} quotes, ${result.authors} authors, ${result.tags} tags, and demo API keys.`,
  );
  if (process.env.NODE_ENV !== 'test') {
    console.log('Local demo keys written to data/demo-keys.local.json');
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
