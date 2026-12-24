import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';

loadEnv();

function intEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function defaultDatabaseUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  return `file:${resolve(process.cwd(), 'data/quoteapi.db')}`;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  host: process.env.HOST ?? '0.0.0.0',
  port: intEnv('PORT', 3000),
  logLevel: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === 'test' ? 'silent' : 'info'),
  databaseUrl: defaultDatabaseUrl(),
  apiKeyPepper: process.env.API_KEY_PEPPER ?? '',
  demoAdminApiKey: process.env.DEMO_ADMIN_API_KEY ?? 'qapi_demo_admin_7f3c9e2a1b84d056',
  demoUserApiKey: process.env.DEMO_USER_API_KEY ?? 'qapi_demo_user_4c91aa70e2b6f813',
  rateLimitWindowMs: intEnv('RATE_LIMIT_WINDOW_MS', 60_000),
  rateLimitMaxAnon: intEnv('RATE_LIMIT_MAX_ANON', 60),
  rateLimitMaxFree: intEnv('RATE_LIMIT_MAX_FREE', 120),
  rateLimitMaxPro: intEnv('RATE_LIMIT_MAX_PRO', 600),
  rateLimitMaxKeys: intEnv('RATE_LIMIT_MAX_KEYS', 10),
  cacheTtlMs: intEnv('CACHE_TTL_MS', 30_000),
  todayCacheTtlMs: intEnv('TODAY_CACHE_TTL_MS', 3_600_000),
  corsOrigin: process.env.CORS_ORIGIN ?? '*',
  isTest: process.env.NODE_ENV === 'test',
  isProd: process.env.NODE_ENV === 'production',
};

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = env.databaseUrl;
}

export const API_PREFIX = '/api/v1';
export const MAX_PAGE_SIZE = 100;
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_RANDOM_COUNT = 50;
export const MAX_SEARCH_QUERY = 200;
