import type { FastifyInstance } from 'fastify';
import { applyCacheHeaders } from '../lib/etag.js';
import {
  errorSchema,
  paginationMetaSchema,
  quoteSchema,
  slugParamSchema,
} from '../schemas/common.js';
import { CatalogService } from '../services/catalog-service.js';

const pageQuery = {
  type: 'object',
  additionalProperties: false,
  properties: {
    page: { type: 'integer', minimum: 1, default: 1 },
    limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
    q: { type: 'string' },
    sort: { type: 'string', enum: ['createdAt', 'length', 'author', 'text'] },
    order: { type: 'string', enum: ['asc', 'desc'] },
  },
};

export async function catalogRoutes(app: FastifyInstance) {
  const catalog = new CatalogService(app.prisma);

  app.get(
    '/authors',
    {
      schema: {
        tags: ['Authors'],
        summary: 'List authors',
        querystring: pageQuery,
        response: {
          200: {
            type: 'object',
            properties: {
              data: { type: 'array', items: { type: 'object', additionalProperties: true } },
              meta: paginationMetaSchema,
            },
          },
        },
      },
    },
    async (request, reply) => {
      const query = request.query as { page?: number; limit?: number; q?: string };
      const result = await catalog.listAuthors(query.page ?? 1, query.limit ?? 20, query.q);
      if (applyCacheHeaders(request, reply, result, 'public, max-age=60')) return;
      return result;
    },
  );

  app.get(
    '/authors/:slug',
    {
      schema: {
        tags: ['Authors'],
        summary: 'Get an author',
        params: slugParamSchema,
        response: { 200: { type: 'object', additionalProperties: true }, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const { slug } = request.params as { slug: string };
      const result = await catalog.getAuthor(slug);
      if (applyCacheHeaders(request, reply, result, 'public, max-age=60')) return;
      return result;
    },
  );

  app.get(
    '/authors/:slug/quotes',
    {
      schema: {
        tags: ['Authors'],
        summary: 'List quotes by author',
        params: slugParamSchema,
        querystring: pageQuery,
        response: {
          200: {
            type: 'object',
            properties: { data: { type: 'array', items: quoteSchema }, meta: paginationMetaSchema },
          },
          404: errorSchema,
        },
      },
    },
    async (request) => {
      const { slug } = request.params as { slug: string };
      const query = request.query as {
        page?: number;
        limit?: number;
        sort?: string;
        order?: string;
      };
      return catalog.authorQuotes(
        slug,
        query.page ?? 1,
        query.limit ?? 20,
        query.sort,
        query.order,
      );
    },
  );

  app.get(
    '/tags',
    {
      schema: {
        tags: ['Tags'],
        summary: 'List tags',
        querystring: pageQuery,
        response: { 200: { type: 'object', additionalProperties: true } },
      },
    },
    async (request, reply) => {
      const query = request.query as { page?: number; limit?: number };
      const result = await catalog.listTags(query.page ?? 1, query.limit ?? 50);
      if (applyCacheHeaders(request, reply, result, 'public, max-age=60')) return;
      return result;
    },
  );

  app.get(
    '/tags/:slug',
    {
      schema: {
        tags: ['Tags'],
        summary: 'Get a tag',
        params: slugParamSchema,
        response: { 200: { type: 'object', additionalProperties: true }, 404: errorSchema },
      },
    },
    async (request) => {
      const { slug } = request.params as { slug: string };
      return catalog.getTag(slug);
    },
  );

  app.get(
    '/tags/:slug/quotes',
    {
      schema: {
        tags: ['Tags'],
        summary: 'List quotes by tag',
        params: slugParamSchema,
        querystring: pageQuery,
        response: {
          200: {
            type: 'object',
            properties: { data: { type: 'array', items: quoteSchema }, meta: paginationMetaSchema },
          },
          404: errorSchema,
        },
      },
    },
    async (request) => {
      const { slug } = request.params as { slug: string };
      const query = request.query as {
        page?: number;
        limit?: number;
        sort?: string;
        order?: string;
      };
      return catalog.tagQuotes(slug, query.page ?? 1, query.limit ?? 20, query.sort, query.order);
    },
  );

  app.get(
    '/categories',
    {
      schema: { tags: ['Facets'], summary: 'List categories with counts' },
    },
    async (request, reply) => {
      const result = { data: await catalog.categories() };
      if (applyCacheHeaders(request, reply, result, 'public, max-age=60')) return;
      return result;
    },
  );

  app.get(
    '/languages',
    {
      schema: { tags: ['Facets'], summary: 'List languages with counts' },
    },
    async (request, reply) => {
      const result = { data: await catalog.languages() };
      if (applyCacheHeaders(request, reply, result, 'public, max-age=60')) return;
      return result;
    },
  );

  app.get(
    '/stats',
    {
      schema: { tags: ['Facets'], summary: 'Catalog statistics' },
    },
    async (request, reply) => {
      const result = await catalog.stats();
      if (applyCacheHeaders(request, reply, result, 'public, max-age=15')) return;
      return result;
    },
  );
}
