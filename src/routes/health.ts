import type { FastifyInstance } from 'fastify';
import { errorSchema } from '../schemas/common.js';

export async function healthRoutes(app: FastifyInstance) {
  app.get(
    '/health',
    {
      schema: {
        tags: ['Health'],
        summary: 'Liveness probe',
        response: {
          200: {
            type: 'object',
            properties: {
              status: { type: 'string' },
              uptime: { type: 'number' },
            },
          },
        },
      },
    },
    async () => ({ status: 'ok', uptime: process.uptime() }),
  );

  app.get(
    '/ready',
    {
      schema: {
        tags: ['Health'],
        summary: 'Readiness probe',
        response: {
          200: {
            type: 'object',
            properties: { status: { type: 'string' }, database: { type: 'string' } },
          },
          503: errorSchema,
        },
      },
    },
    async (_request, reply) => {
      try {
        await app.prisma.$queryRaw`SELECT 1`;
        return { status: 'ready', database: 'up' };
      } catch {
        return reply.code(503).send({
          error: { code: 'SERVICE_UNAVAILABLE', message: 'Database is not reachable.' },
        });
      }
    },
  );
}
