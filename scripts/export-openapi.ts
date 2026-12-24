import { writeFileSync } from 'node:fs';
import { stringify } from 'yaml';
import { bootstrapDatabase } from '../src/db/bootstrap.js';
import { buildApp } from '../src/app.js';

async function main() {
  process.env.NODE_ENV = process.env.NODE_ENV ?? 'development';
  await bootstrapDatabase();
  const app = await buildApp();
  await app.ready();
  const spec = app.swagger();
  writeFileSync('openapi.json', JSON.stringify(spec, null, 2));
  writeFileSync('openapi.yaml', stringify(spec));
  await app.close();
  console.log('Wrote openapi.json and openapi.yaml');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
