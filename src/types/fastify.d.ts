import type { PrismaClient } from '@prisma/client';
import type { MemoryCache } from '../lib/cache.js';

export interface AuthContext {
  id: string;
  name: string;
  tier: string;
  scopes: string[];
  prefix: string;
}

declare module 'fastify' {
  interface FastifyInstance {
    prisma: PrismaClient;
    cache: MemoryCache;
  }

  interface FastifyRequest {
    apiKey?: AuthContext;
  }
}
