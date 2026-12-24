# Deployment

## Local

```bash
npm install
npm run build
npm start
```

## Docker

```bash
docker compose up --build
```

The image builds TypeScript, generates the Prisma client, and starts `node dist/server.js`. On boot the process migrates and seeds SQLite at `/app/data/quoteapi.db`. Mount a volume if the catalog must survive container replacement.

## Render / Fly / Railway

1. Set `NODE_ENV=production`
2. Set `DATABASE_URL` to a writable SQLite path or switch Prisma to PostgreSQL
3. Build with `npm ci && npm run build`
4. Start with `npm start`
5. Point health checks at `/api/v1/health` and `/api/v1/ready`

## PostgreSQL

The default schema uses SQLite for zero-config local use. For PostgreSQL:

1. Change `provider` in `prisma/schema.prisma` to `postgresql`
2. Set `DATABASE_URL=postgresql://…`
3. Run `npx prisma migrate deploy && npm run db:seed`

Keep SQLite for tests and demos unless you need concurrent writers.
