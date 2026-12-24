import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { PrismaClient } from '@prisma/client';
import { generateApiKey, hashApiKey, keyPrefix } from '../src/lib/hash.js';
import { AUTHORS } from './catalog-authors.js';
import { TAGS } from './catalog-tags.js';
import { QUOTES_A, type QuoteTuple } from './quotes-a.js';
import { QUOTES_B } from './quotes-b.js';
import { QUOTES_C } from './quotes-c.js';
import { QUOTES_D } from './quotes-d.js';
import { QUOTES_E } from './quotes-e.js';
import { QUOTES_F } from './quotes-f.js';

export const ALL_QUOTES: QuoteTuple[] = [
  ...QUOTES_A,
  ...QUOTES_B,
  ...QUOTES_C,
  ...QUOTES_D,
  ...QUOTES_E,
  ...QUOTES_F,
];

export function uniqueQuotes(quotes: QuoteTuple[] = ALL_QUOTES): QuoteTuple[] {
  const seen = new Set<string>();
  const authorSlugs = new Set(AUTHORS.map((author) => author.slug));
  const result: QuoteTuple[] = [];
  for (const quote of quotes) {
    const key = quote[0].trim().toLowerCase();
    if (seen.has(key)) continue;
    if (!authorSlugs.has(quote[1])) continue;
    seen.add(key);
    result.push(quote);
  }
  return result;
}

export async function seedDatabase(prisma: PrismaClient, options: { reset?: boolean } = {}) {
  if (options.reset) {
    await prisma.favorite.deleteMany();
    await prisma.quoteTag.deleteMany();
    await prisma.quote.deleteMany();
    await prisma.tag.deleteMany();
    await prisma.author.deleteMany();
    await prisma.apiKey.deleteMany();
  }

  for (const author of AUTHORS) {
    await prisma.author.upsert({
      where: { slug: author.slug },
      update: author,
      create: author,
    });
  }

  for (const tag of TAGS) {
    await prisma.tag.upsert({
      where: { slug: tag.slug },
      update: tag,
      create: tag,
    });
  }

  const authors = await prisma.author.findMany();
  const tags = await prisma.tag.findMany();
  const authorBySlug = new Map(authors.map((author) => [author.slug, author]));
  const tagBySlug = new Map(tags.map((tag) => [tag.slug, tag]));

  const quotes = uniqueQuotes();
  const existing = await prisma.quote.count();
  if (existing === 0 || options.reset) {
    for (const [text, authorSlug, tagSlugs, category, source, year, language] of quotes) {
      const author = authorBySlug.get(authorSlug);
      if (!author) continue;
      const tagRecords = tagSlugs
        .map((slug) => tagBySlug.get(slug))
        .filter((tag): tag is NonNullable<typeof tag> => Boolean(tag));
      await prisma.quote.create({
        data: {
          text,
          authorId: author.id,
          category,
          language: language ?? 'en',
          length: text.length,
          source: source ?? null,
          year: year ?? null,
          tags: { create: tagRecords.map((tag) => ({ tagId: tag.id })) },
        },
      });
    }
  }

  const adminKey = process.env.DEMO_ADMIN_API_KEY || generateApiKey('admin');
  const userKey = process.env.DEMO_USER_API_KEY || generateApiKey('user');
  await upsertDemoKey(prisma, adminKey, 'Demo admin', 'pro', 'admin,favorites');
  await upsertDemoKey(prisma, userKey, 'Demo user', 'free', 'favorites');
  persistDemoKeys(adminKey, userKey);

  return {
    quotes: await prisma.quote.count(),
    authors: await prisma.author.count(),
    tags: await prisma.tag.count(),
    adminKey,
    userKey,
  };
}

function persistDemoKeys(adminKey: string, userKey: string) {
  if (process.env.NODE_ENV === 'test') return;
  const dir = resolve(process.cwd(), 'data');
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    resolve(dir, 'demo-keys.local.json'),
    JSON.stringify({ adminKey, userKey, note: 'Local development keys. Do not commit.' }, null, 2),
  );
}

async function upsertDemoKey(
  prisma: PrismaClient,
  raw: string,
  name: string,
  tier: string,
  scopes: string,
) {
  const keyHash = hashApiKey(raw);
  await prisma.apiKey.upsert({
    where: { keyHash },
    update: { name, tier, scopes, revokedAt: null },
    create: {
      keyHash,
      prefix: keyPrefix(raw),
      name,
      tier,
      scopes,
    },
  });
}
