# Architecture

QuoteAPI is a single Fastify process that serves JSON, OpenAPI docs, and a static landing page.

```mermaid
flowchart LR
  Client[Browser or HTTP client] --> Fastify
  Fastify --> Plugins[Helmet CORS rate limit cache]
  Plugins --> Routes["/api/v1 routes"]
  Routes --> Services[Quote Catalog Key services]
  Services --> Prisma[Prisma ORM]
  Prisma --> SQLite[(SQLite file)]
  Fastify --> Docs[Swagger UI and Scalar]
  Fastify --> Landing[public/ landing page]
```

## Request path

1. Request ID assignment and structured logging
2. Optional API key resolution from `X-API-Key` or `Authorization: Bearer`
3. Rate limiting by key id or IP
4. JSON Schema validation
5. Service layer and Prisma
6. ETag / Cache-Control on read endpoints

## Data

SQLite is the default so the API boots with no extra services. Prisma models cover authors, tags, quotes, API keys, and favorites. Search ranking currently runs in process, which is a good fit for a curated catalog of this size.

## Startup

`src/server.ts` applies migrations and seeds an empty database before listening. Tests use a separate SQLite file and the same seed pipeline.
