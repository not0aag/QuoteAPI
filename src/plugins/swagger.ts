import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import ScalarApiReference from '@scalar/fastify-api-reference';
import type { FastifyInstance } from 'fastify';

export async function registerDocs(app: FastifyInstance) {
  await app.register(swagger, {
    openapi: {
      openapi: '3.1.0',
      info: {
        title: 'QuoteAPI',
        version: '1.0.0',
        description:
          'A curated quotes REST API with search, filters, quote of the day, favorites, and API keys. Read endpoints are public. Write and favorites endpoints require `X-API-Key` or `Authorization: Bearer`.',
        license: { name: 'MIT', url: 'https://opensource.org/licenses/MIT' },
        contact: { name: 'QuoteAPI', url: 'https://github.com/not0aag/QuoteAPI' },
      },
      servers: [{ url: '/', description: 'Current host' }],
      tags: [
        { name: 'Quotes', description: 'Browse, search, and manage quotes' },
        { name: 'Authors', description: 'Author resources' },
        { name: 'Tags', description: 'Tag resources' },
        { name: 'Facets', description: 'Categories, languages, and catalog stats' },
        { name: 'Keys', description: 'Self-serve API key issuance' },
        { name: 'Favorites', description: 'Per-key favorite quotes' },
        { name: 'Health', description: 'Liveness and readiness' },
      ],
      components: {
        securitySchemes: {
          ApiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
          BearerAuth: { type: 'http', scheme: 'bearer' },
        },
      },
    },
  });

  await app.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: true,
      tryItOutEnabled: true,
    },
    staticCSP: false,
  });

  await app.register(ScalarApiReference, {
    routePrefix: '/reference',
  });

  app.get('/openapi.json', { schema: { hide: true } }, async () => app.swagger());
}
