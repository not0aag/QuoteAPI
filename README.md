# QuoteAPI

A production-quality REST API for curated quotes. Browse, filter, and search a public-domain catalog, fetch a deterministic quote of the day, and manage favorites with API keys. Interactive OpenAPI docs and a live landing-page widget ship with the server.

[![CI](https://github.com/not0aag/QuoteAPI/actions/workflows/ci.yml/badge.svg)](https://github.com/not0aag/QuoteAPI/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-gold.svg)](LICENSE)
[![OpenAPI 3.1](https://img.shields.io/badge/OpenAPI-3.1-6BA539.svg)](openapi.yaml)

## Features

- Fastify + TypeScript API under `/api/v1`
- 670+ attributed quotes, authors, tags, categories, and languages
- Pagination (page/limit and cursor), sorting, and multi-filter queries
- Full-text search with relevance ranking and highlighted snippets
- Random quotes and a UTC-seeded quote of the day
- API-key auth for writes and favorites, with hashed secrets
- Rate limiting, ETags, in-memory caching, Helmet, CORS, and compression
- OpenAPI 3.1, Swagger UI at `/docs`, and Scalar at `/reference`
- Zero-config SQLite: migrate and seed on first boot
- Unit, integration, and contract tests with coverage thresholds

## Quick start

```bash
git clone https://github.com/not0aag/QuoteAPI.git
cd QuoteAPI
cp .env.example .env
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the landing page, [http://localhost:3000/docs](http://localhost:3000/docs) for Swagger UI, and [http://localhost:3000/reference](http://localhost:3000/reference) for the Scalar playground.

The first start creates `data/quoteapi.db`, applies migrations, and seeds the catalog.

### Docker

```bash
docker compose up --build
```

## Demo keys

Local seeds include two demo keys. They are for development only.

| Role                       | Header      | Key                                |
| -------------------------- | ----------- | ---------------------------------- |
| Admin (writes + favorites) | `X-API-Key` | `qapi_demo_admin_7f3c9e2a1b84d056` |
| User (favorites)           | `X-API-Key` | `qapi_demo_user_4c91aa70e2b6f813`  |

Issue a fresh favorites key:

```bash
curl -s -X POST http://localhost:3000/api/v1/keys \
  -H 'content-type: application/json' \
  -d '{"name":"my-client"}'
```

## Endpoints

| Method    | Path                            | Auth  | Description                                       |
| --------- | ------------------------------- | ----- | ------------------------------------------------- |
| GET       | `/api/v1/quotes`                | —     | List quotes with pagination, sorting, and filters |
| GET       | `/api/v1/quotes/random`         | —     | Random quote; `count` up to 50                    |
| GET       | `/api/v1/quotes/today`          | —     | Deterministic quote of the day                    |
| GET       | `/api/v1/quotes/search?q=`      | —     | Ranked full-text search                           |
| GET       | `/api/v1/quotes/{id}`           | —     | Fetch one quote                                   |
| POST      | `/api/v1/quotes`                | admin | Create a quote                                    |
| PUT/PATCH | `/api/v1/quotes/{id}`           | admin | Update a quote                                    |
| DELETE    | `/api/v1/quotes/{id}`           | admin | Delete a quote                                    |
| GET       | `/api/v1/authors`               | —     | List authors                                      |
| GET       | `/api/v1/authors/{slug}`        | —     | Author profile                                    |
| GET       | `/api/v1/authors/{slug}/quotes` | —     | Quotes by author                                  |
| GET       | `/api/v1/tags`                  | —     | Tags with counts                                  |
| GET       | `/api/v1/tags/{slug}`           | —     | Tag detail                                        |
| GET       | `/api/v1/tags/{slug}/quotes`    | —     | Quotes by tag                                     |
| GET       | `/api/v1/categories`            | —     | Category facets                                   |
| GET       | `/api/v1/languages`             | —     | Language facets                                   |
| POST      | `/api/v1/keys`                  | —     | Issue a favorites API key                         |
| GET/POST  | `/api/v1/favorites`             | key   | List or add favorites                             |
| DELETE    | `/api/v1/favorites/{quoteId}`   | key   | Remove a favorite                                 |
| GET       | `/api/v1/stats`                 | —     | Catalog counts                                    |
| GET       | `/api/v1/health`                | —     | Liveness                                          |
| GET       | `/api/v1/ready`                 | —     | Readiness (database check)                        |

### Examples

```bash
curl -s 'http://localhost:3000/api/v1/quotes?author=jane-austen&tag=humor&limit=5'
curl -s 'http://localhost:3000/api/v1/quotes/search?q=courage'
curl -s 'http://localhost:3000/api/v1/quotes/today'
curl -s 'http://localhost:3000/api/v1/quotes/random?count=3&category=philosophy'
```

List responses look like:

```json
{
  "data": [
    {
      "id": "…",
      "text": "The unexamined life is not worth living.",
      "author": { "id": "…", "name": "Socrates", "slug": "socrates" },
      "tags": [{ "id": "…", "name": "Philosophy", "slug": "philosophy" }],
      "category": "philosophy",
      "language": "en",
      "length": 40,
      "source": "Apology",
      "year": -399,
      "createdAt": "2026-12-24T00:00:00.000Z",
      "updatedAt": "2026-12-24T00:00:00.000Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 678,
    "totalPages": 34,
    "hasNext": true,
    "hasPrev": false,
    "nextCursor": "…"
  }
}
```

Errors use a single envelope:

```json
{ "error": { "code": "NOT_FOUND", "message": "Quote \"…\" was not found." } }
```

## Auth and rate limits

Send `X-API-Key: <key>` or `Authorization: Bearer <key>`. Keys are stored as SHA-256 hashes. Self-serve keys receive the `favorites` scope. Quote writes require `admin`.

Anonymous clients, free keys, and pro keys have separate budgets per window. Exhausted clients receive `429` with `Retry-After` and `X-RateLimit-*` headers.

## Configuration

See [`.env.example`](.env.example). Important variables:

| Variable              | Default                    | Purpose                       |
| --------------------- | -------------------------- | ----------------------------- |
| `PORT`                | `3000`                     | HTTP port                     |
| `DATABASE_URL`        | `file:../data/quoteapi.db` | Prisma SQLite URL             |
| `API_KEY_PEPPER`      | empty                      | Optional hash pepper          |
| `RATE_LIMIT_MAX_ANON` | `60`                       | Anonymous requests per window |
| `DEMO_ADMIN_API_KEY`  | local demo value           | Seeded admin key              |

## Scripts

| Command                  | Description                             |
| ------------------------ | --------------------------------------- |
| `npm run dev`            | Start with reload                       |
| `npm run build`          | Compile TypeScript                      |
| `npm start`              | Run the compiled server                 |
| `npm test`               | Run Vitest                              |
| `npm run test:coverage`  | Run tests with coverage thresholds      |
| `npm run lint`           | ESLint                                  |
| `npm run db:seed`        | Seed the catalog                        |
| `npm run openapi:export` | Write `openapi.json` and `openapi.yaml` |

## Testing

```bash
npm test
npm run test:coverage
```

The suite covers services, every public endpoint, auth failures, validation errors, rate limiting, and the OpenAPI path list.

## Documentation

- [Architecture](docs/architecture.md)
- [API design](docs/api-design.md)
- [Deployment](docs/deployment.md)
- [Dataset attribution](docs/dataset.md)
- [Examples](examples/)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

MIT. Quotations in the seed catalog are public-domain or historically attributed; see [docs/dataset.md](docs/dataset.md).
