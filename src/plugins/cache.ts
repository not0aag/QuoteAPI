import fp from 'fastify-plugin';
import type { FastifyInstance } from 'fastify';
import { MemoryCache } from '../lib/cache.js';

async function cachePlugin(app: FastifyInstance) {
  app.decorate('cache', new MemoryCache());
}

export default fp(cachePlugin, { name: 'cache' });
