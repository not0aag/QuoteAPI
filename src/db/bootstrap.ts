import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { env } from '../config/index.js';

function ensureSqliteDir(url: string) {
  if (!url.startsWith('file:')) return;
  const filePath = url.replace(/^file:/, '');
  const absolute = filePath.startsWith('/') ? filePath : resolve(process.cwd(), 'prisma', filePath);
  mkdirSync(dirname(absolute), { recursive: true });
  mkdirSync(resolve(process.cwd(), 'data'), { recursive: true });
}

export async function bootstrapDatabase(): Promise<void> {
  ensureSqliteDir(env.databaseUrl);
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: env.databaseUrl },
  });
  const prisma = new PrismaClient();
  try {
    const count = await prisma.quote.count();
    if (count === 0) {
      execSync('npx tsx prisma/seed.ts', {
        stdio: 'inherit',
        env: { ...process.env, DATABASE_URL: env.databaseUrl },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
}
