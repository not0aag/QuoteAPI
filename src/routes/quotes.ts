import type { FastifyInstance } from 'fastify';
import { env } from '../config/index.js';
import { applyCacheHeaders } from '../lib/etag.js';
import { linkHeader } from '../lib/pagination.js';
import { requireScope } from '../plugins/auth.js';
import {
  errorSchema,
  idParamSchema,
  paginationMetaSchema,
  quoteListQuerySchema,
  quoteSchema,
  securityApiKey,
} from '../schemas/common.js';
import type { QuoteFilters } from '../services/filters.js';
import { QuoteService, type QuoteWriteInput } from '../services/quote-service.js';

const listResponse = {
  type: 'object',
  required: ['data', 'meta'],
  properties: {
    data: { type: 'array', items: quoteSchema },
    meta: paginationMetaSchema,
  },
};

const writeBody = {
  type: 'object',
  additionalProperties: false,
  required: ['text', 'author', 'category'],
  properties: {
    text: { type: 'string', minLength: 3, maxLength: 2000 },
    author: { type: 'string', minLength: 1, maxLength: 120 },
    tags: { type: 'array', items: { type: 'string' }, maxItems: 12 },
    category: { type: 'string', minLength: 1, maxLength: 40 },
    language: { type: 'string', minLength: 2, maxLength: 8 },
    source: { type: ['string', 'null'] },
    year: { type: ['integer', 'null'] },
  },
};

export async function quoteRoutes(app: FastifyInstance) {
  const quotes = new QuoteService(app.prisma);

  app.get(
    '/quotes',
    {
      schema: {
        tags: ['Quotes'],
        summary: 'List quotes',
        description:
          'Paginated quote catalog with sorting and filters for author, tag, category, language, and length.',
        querystring: quoteListQuerySchema,
        response: { 200: listResponse, 400: errorSchema },
      },
    },
    async (request, reply) => {
      const query = request.query as Record<string, unknown>;
      const result = await quotes.list(query as Parameters<QuoteService['list']>[0]);
      reply.header(
        'Link',
        linkHeader(
          `${request.protocol}://${request.headers.host ?? request.hostname}${request.url.split('?')[0]}`,
          result.meta,
          {
            author: query.author as string | undefined,
            tag: query.tag as string | undefined,
            category: query.category as string | undefined,
          },
        ),
      );
      if (applyCacheHeaders(request, reply, result, 'public, max-age=30')) return;
      return result;
    },
  );

  app.get(
    '/quotes/random',
    {
      schema: {
        tags: ['Quotes'],
        summary: 'Random quote',
        querystring: {
          type: 'object',
          additionalProperties: false,
          properties: {
            ...quoteListQuerySchema.properties,
            count: { type: 'integer', minimum: 1, maximum: 50, default: 1 },
          },
        },
        response: {
          200: {
            type: 'object',
            required: ['data'],
            properties: { data: { type: 'array', items: quoteSchema } },
          },
          400: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const query = request.query as Record<string, unknown> & { count?: number };
      const data = await quotes.random(query as QuoteFilters, query.count ?? 1);
      reply.header('Cache-Control', 'no-store');
      return { data };
    },
  );

  app.get(
    '/quotes/today',
    {
      schema: {
        tags: ['Quotes'],
        summary: 'Quote of the day',
        description: 'Deterministic quote seeded by the current UTC date.',
        response: {
          200: {
            type: 'object',
            required: ['date', 'quote'],
            properties: { date: { type: 'string' }, quote: quoteSchema },
          },
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const cached = app.cache.get<{ date: string; quote: unknown }>('qotd');
      const result = cached ?? (await quotes.today());
      if (!cached) app.cache.set('qotd', result, env.todayCacheTtlMs);
      if (applyCacheHeaders(request, reply, result, 'public, max-age=3600')) return;
      return result;
    },
  );

  app.get(
    '/quotes/search',
    {
      schema: {
        tags: ['Quotes'],
        summary: 'Search quotes',
        querystring: {
          type: 'object',
          additionalProperties: false,
          required: ['q'],
          properties: {
            q: { type: 'string', minLength: 2, maxLength: 200 },
            page: { type: 'integer', minimum: 1, default: 1 },
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            author: { type: 'string' },
            tag: { type: 'string' },
            tagMode: { type: 'string', enum: ['and', 'or'] },
            category: { type: 'string' },
            language: { type: 'string' },
            minLength: { type: 'integer' },
            maxLength: { type: 'integer' },
          },
        },
        response: {
          200: {
            type: 'object',
            required: ['data', 'meta', 'query'],
            properties: {
              query: { type: 'string' },
              data: {
                type: 'array',
                items: {
                  allOf: [
                    quoteSchema,
                    {
                      type: 'object',
                      properties: { score: { type: 'number' }, snippet: { type: 'string' } },
                    },
                  ],
                },
              },
              meta: paginationMetaSchema,
            },
          },
          400: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const query = request.query as Record<string, unknown> & {
        q: string;
        page?: number;
        limit?: number;
      };
      const result = await quotes.search(
        query.q,
        query as QuoteFilters,
        query.page ?? 1,
        query.limit ?? 20,
      );
      if (applyCacheHeaders(request, reply, result, 'public, max-age=15')) return;
      return result;
    },
  );

  app.get(
    '/quotes/:id',
    {
      schema: {
        tags: ['Quotes'],
        summary: 'Get a quote',
        params: idParamSchema,
        response: { 200: quoteSchema, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const result = await quotes.getById(id);
      if (applyCacheHeaders(request, reply, result, 'public, max-age=60')) return;
      return result;
    },
  );

  app.post(
    '/quotes',
    {
      preHandler: requireScope('admin'),
      schema: {
        tags: ['Quotes'],
        summary: 'Create a quote',
        security: securityApiKey,
        body: writeBody,
        response: { 201: quoteSchema, 400: errorSchema, 401: errorSchema, 403: errorSchema },
      },
    },
    async (request, reply) => {
      const created = await quotes.create(request.body as QuoteWriteInput);
      app.cache.clear();
      return reply.code(201).send(created);
    },
  );

  app.put(
    '/quotes/:id',
    {
      preHandler: requireScope('admin'),
      schema: {
        tags: ['Quotes'],
        summary: 'Replace a quote',
        security: securityApiKey,
        params: idParamSchema,
        body: writeBody,
        response: { 200: quoteSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema },
      },
    },
    async (request) => {
      const { id } = request.params as { id: string };
      const updated = await quotes.update(id, request.body as QuoteWriteInput);
      app.cache.clear();
      return updated;
    },
  );

  app.patch(
    '/quotes/:id',
    {
      preHandler: requireScope('admin'),
      schema: {
        tags: ['Quotes'],
        summary: 'Update a quote',
        security: securityApiKey,
        params: idParamSchema,
        body: { ...writeBody, required: [] },
        response: { 200: quoteSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema },
      },
    },
    async (request) => {
      const { id } = request.params as { id: string };
      const updated = await quotes.update(id, request.body as Partial<QuoteWriteInput>);
      app.cache.clear();
      return updated;
    },
  );

  app.delete(
    '/quotes/:id',
    {
      preHandler: requireScope('admin'),
      schema: {
        tags: ['Quotes'],
        summary: 'Delete a quote',
        security: securityApiKey,
        params: idParamSchema,
        response: { 204: { type: 'null' }, 401: errorSchema, 403: errorSchema, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      await quotes.remove(id);
      app.cache.clear();
      return reply.code(204).send();
    },
  );
}
