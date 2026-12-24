import type { FastifyInstance } from 'fastify';
import { env } from '../config/index.js';
import { requireScope } from '../plugins/auth.js';
import {
  errorSchema,
  paginationMetaSchema,
  quoteSchema,
  securityApiKey,
} from '../schemas/common.js';
import { KeyService } from '../services/key-service.js';

export async function keyRoutes(app: FastifyInstance) {
  const keys = new KeyService(app.prisma);

  app.post(
    '/keys',
    {
      config: {
        rateLimit: {
          max: env.rateLimitMaxKeys,
          timeWindow: env.rateLimitWindowMs,
        },
      },
      schema: {
        tags: ['Keys'],
        summary: 'Issue an API key',
        description:
          'Self-serve issuance of a free-tier key with the favorites scope. The raw secret is returned once.',
        body: {
          type: 'object',
          additionalProperties: false,
          required: ['name'],
          properties: {
            name: { type: 'string', minLength: 2, maxLength: 80 },
            tier: { type: 'string', enum: ['free', 'pro'], default: 'free' },
          },
        },
        response: {
          201: { type: 'object', additionalProperties: true },
          400: errorSchema,
          429: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const body = request.body as { name: string; tier?: 'free' | 'pro' };
      const created = await keys.issue(body.name, body.tier ?? 'free');
      return reply.code(201).send(created);
    },
  );

  app.get(
    '/favorites',
    {
      preHandler: requireScope('favorites'),
      schema: {
        tags: ['Favorites'],
        summary: 'List favorites',
        security: securityApiKey,
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              data: {
                type: 'array',
                items: {
                  type: 'object',
                  additionalProperties: true,
                  properties: { createdAt: { type: 'string' }, quote: quoteSchema },
                },
              },
              meta: paginationMetaSchema,
            },
          },
          401: errorSchema,
        },
      },
    },
    async (request) => {
      const query = request.query as { page?: number; limit?: number };
      return keys.listFavorites(request.apiKey!.id, query.page ?? 1, query.limit ?? 20);
    },
  );

  app.post(
    '/favorites',
    {
      preHandler: requireScope('favorites'),
      schema: {
        tags: ['Favorites'],
        summary: 'Add a favorite',
        security: securityApiKey,
        body: {
          type: 'object',
          additionalProperties: false,
          required: ['quoteId'],
          properties: { quoteId: { type: 'string' } },
        },
        response: {
          201: { type: 'object', additionalProperties: true },
          401: errorSchema,
          404: errorSchema,
          409: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { quoteId } = request.body as { quoteId: string };
      const created = await keys.addFavorite(request.apiKey!.id, quoteId);
      return reply.code(201).send(created);
    },
  );

  app.delete(
    '/favorites/:quoteId',
    {
      preHandler: requireScope('favorites'),
      schema: {
        tags: ['Favorites'],
        summary: 'Remove a favorite',
        security: securityApiKey,
        params: {
          type: 'object',
          required: ['quoteId'],
          properties: { quoteId: { type: 'string' } },
        },
        response: { 204: { type: 'null' }, 401: errorSchema, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const { quoteId } = request.params as { quoteId: string };
      await keys.removeFavorite(request.apiKey!.id, quoteId);
      return reply.code(204).send();
    },
  );
}
