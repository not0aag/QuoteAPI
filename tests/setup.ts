import { execSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.DATABASE_URL = 'file:../data/quoteapi.test.db';
process.env.RATE_LIMIT_MAX_ANON = '1000';
process.env.RATE_LIMIT_MAX_FREE = '1000';
process.env.RATE_LIMIT_MAX_PRO = '1000';
process.env.RATE_LIMIT_MAX_KEYS = '1000';
process.env.DEMO_ADMIN_API_KEY = 'qapi_demo_admin_7f3c9e2a1b84d056';
process.env.DEMO_USER_API_KEY = 'qapi_demo_user_4c91aa70e2b6f813';

mkdirSync(resolve(process.cwd(), 'data'), { recursive: true });
rmSync(resolve(process.cwd(), 'data/quoteapi.test.db'), { force: true });
rmSync(resolve(process.cwd(), 'data/quoteapi.test.db-journal'), { force: true });

execSync('npx prisma migrate deploy', {
  stdio: 'pipe',
  env: process.env,
});
