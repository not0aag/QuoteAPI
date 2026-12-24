import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import compress from '@fastify/compress';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { API_PREFIX, env } from './config/index.js';
import prismaPlugin from './plugins/prisma.js';
import cachePlugin from './plugins/cache.js';
import { registerDocs } from './plugins/swagger.js';
import { registerErrorHandler } from './plugins/error-handler.js';
import { resolveApiKey } from './plugins/auth.js';
import { quoteRoutes } from './routes/quotes.js';
import { catalogRoutes } from './routes/catalog.js';
import { keyRoutes } from './routes/keys.js';
import { healthRoutes } from './routes/health.js';

const publicDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

export interface BuildAppOptions {
  rateLimitMaxAnon?: number;
}

export async function buildApp(options: BuildAppOptions = {}) {
  const app = Fastify({
    logger: env.isTest
      ? false
      : {
          level: env.logLevel,
          transport: env.isProd ? undefined : undefined,
        },
    requestIdHeader: 'x-request-id',
    genReqId: (req) => (req.headers['x-request-id'] as string) || crypto.randomUUID(),
    trustProxy: true,
  });

  registerErrorHandler(app);

  await app.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  });
  await app.register(cors, {
    origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((item) => item.trim()),
  });
  await app.register(compress);
  await app.register(prismaPlugin);
  await app.register(cachePlugin);
  await registerDocs(app);

  app.addHook('onRequest', async (request) => {
    if (request.url.startsWith('/api/')) {
      await resolveApiKey(request);
    }
  });

  await app.register(rateLimit, {
    global: true,
    hook: 'preHandler',
    timeWindow: env.rateLimitWindowMs,
    max: (request) => {
      if (request.apiKey?.tier === 'pro') return env.rateLimitMaxPro;
      if (request.apiKey) return env.rateLimitMaxFree;
      return options.rateLimitMaxAnon ?? env.rateLimitMaxAnon;
    },
    keyGenerator: (request) => request.apiKey?.id ?? request.ip,
    allowList: (request) =>
      request.url.startsWith('/docs') ||
      request.url.startsWith('/reference') ||
      request.url.startsWith('/openapi') ||
      request.url === '/' ||
      request.url.startsWith('/assets') ||
      request.url === '/health' ||
      request.url === `${API_PREFIX}/health`,
    errorResponseBuilder: (_request, context) => ({
      statusCode: 429,
      error: {
        code: 'RATE_LIMITED',
        message: `Rate limit exceeded. Retry in ${Math.ceil(context.ttl / 1000)} seconds.`,
      },
    }),
  });

  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('X-Request-Id', request.id);
    return payload;
  });

  await app.register(
    async (api) => {
      await api.register(healthRoutes);
      await api.register(quoteRoutes);
      await api.register(catalogRoutes);
      await api.register(keyRoutes);
    },
    { prefix: API_PREFIX },
  );

  app.get('/health', { schema: { hide: true } }, async () => ({ status: 'ok' }));
  app.get('/ready', { schema: { hide: true } }, async (_request, reply) => {
    try {
      await app.prisma.$queryRaw`SELECT 1`;
      return { status: 'ready', database: 'up' };
    } catch {
      return reply
        .code(503)
        .send({ error: { code: 'SERVICE_UNAVAILABLE', message: 'Database is not reachable.' } });
    }
  });

  await app.register(fastifyStatic, {
    root: publicDir,
    prefix: '/',
    decorateReply: true,
    wildcard: false,
  });

  app.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/api/')) {
      return reply.code(404).send({
        error: {
          code: 'NOT_FOUND',
          message: `Route ${request.method} ${request.url} was not found.`,
        },
      });
    }
    if (request.method === 'GET' && !request.url.includes('.')) {
      return reply.sendFile('index.html');
    }
    return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Not found.' } });
  });

  return app;
}
