import { env } from './config/index.js';
import { bootstrapDatabase } from './db/bootstrap.js';
import { buildApp } from './app.js';

async function main() {
  await bootstrapDatabase();
  const app = await buildApp();
  await app.listen({ host: env.host, port: env.port });
  app.log.info(`QuoteAPI listening on http://${env.host}:${env.port}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
