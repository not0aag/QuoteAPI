import { afterAll, beforeAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { seedDatabase } from '../prisma/seed-lib.js';
import { PrismaClient } from '@prisma/client';
import { buildApp, type BuildAppOptions } from '../src/app.js';

export let ADMIN_KEY = '';
export let USER_KEY = '';

let seeded = false;

export async function createTestApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  if (!seeded) {
    const prisma = new PrismaClient();
    const seededResult = await seedDatabase(prisma, { reset: true });
    ADMIN_KEY = seededResult.adminKey;
    USER_KEY = seededResult.userKey;
    await prisma.$disconnect();
    seeded = true;
  }
  const app = await buildApp(options);
  await app.ready();
  return app;
}

export function withApp(options: BuildAppOptions = {}) {
  let app: FastifyInstance;
  beforeAll(async () => {
    app = await createTestApp(options);
  });
  afterAll(async () => {
    await app.close();
  });
  return {
    get app() {
      return app;
    },
  };
}
