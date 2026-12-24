import { describe, expect, it } from 'vitest';
import { hashApiKey, generateApiKey, keyPrefix, safeEqual } from '../../src/lib/hash.js';
import {
  parsePagination,
  buildMeta,
  encodeCursor,
  decodeCursor,
  linkHeader,
} from '../../src/lib/pagination.js';
import { highlightSnippet, rankQuotes, tokenize } from '../../src/lib/search.js';
import { pickQuoteOfTheDay, utcDateStamp } from '../../src/lib/qotd.js';
import { slugify } from '../../src/lib/slug.js';
import { MemoryCache } from '../../src/lib/cache.js';
import { parseCsv, sanitizeText } from '../../src/lib/sanitize.js';
import { buildQuoteWhere, parseSort } from '../../src/services/filters.js';
import { uniqueQuotes } from '../../prisma/seed-lib.js';
import { AppError, Errors, errorBody } from '../../src/lib/errors.js';
import { computeEtag } from '../../src/lib/etag.js';

describe('hash', () => {
  it('hashes keys deterministically and prefixes them', () => {
    const key = 'qapi_user_abc';
    expect(hashApiKey(key, 'pepper')).toBe(hashApiKey(key, 'pepper'));
    expect(hashApiKey(key, 'pepper')).not.toBe(hashApiKey(key, 'other'));
    expect(keyPrefix(key)).toHaveLength(13);
    expect(generateApiKey('admin')).toMatch(/^qapi_admin_/);
    expect(safeEqual('abcd', 'abcd')).toBe(true);
    expect(safeEqual('abcd', 'abce')).toBe(false);
    expect(safeEqual('a', 'ab')).toBe(false);
  });
});

describe('pagination', () => {
  it('parses defaults and rejects invalid values', () => {
    expect(parsePagination({})).toEqual({ page: 1, limit: 20, skip: 0 });
    expect(() => parsePagination({ page: 0 })).toThrow(/page/);
    expect(() => parsePagination({ limit: 101 })).toThrow(/limit/);
  });

  it('builds metadata, cursors, and Link headers', () => {
    const meta = buildMeta(2, 10, 25, 'abc');
    expect(meta.totalPages).toBe(3);
    expect(meta.hasNext).toBe(true);
    expect(meta.hasPrev).toBe(true);
    const encoded = encodeCursor('quote-1');
    expect(decodeCursor(encoded)).toBe('quote-1');
    expect(() => decodeCursor('')).toThrow(/cursor/);
    expect(linkHeader('http://localhost/quotes', meta, { tag: 'wisdom' })).toContain('rel="next"');
  });
});

describe('search', () => {
  it('tokenizes, ranks, and highlights', () => {
    expect(tokenize('To be, or not to be')).toContain('be');
    const hits = rankQuotes(
      [
        { id: '1', text: 'The unexamined life is not worth living.', authorName: 'Socrates' },
        { id: '2', text: 'Hope is the thing with feathers.', authorName: 'Emily Dickinson' },
      ],
      'unexamined life',
    );
    expect(hits[0]?.item.id).toBe('1');
    expect(highlightSnippet('Hope is the thing with feathers.', 'Hope')).toContain(
      '<mark>Hope</mark>',
    );
    expect(highlightSnippet('Nothing here', 'zzz')).toContain('Nothing');
  });
});

describe('quote of the day', () => {
  it('is deterministic for a UTC date', () => {
    const items = ['a', 'b', 'c', 'd'];
    expect(pickQuoteOfTheDay(items, '2026-12-24')).toBe(pickQuoteOfTheDay(items, '2026-12-24'));
    expect(utcDateStamp(new Date('2026-12-24T23:00:00Z'))).toBe('2026-12-24');
    expect(() => pickQuoteOfTheDay([], '2026-12-24')).toThrow(/empty/);
  });
});

describe('filters and catalog helpers', () => {
  it('builds where clauses and sort orders', () => {
    const where = buildQuoteWhere({
      author: 'austen',
      tag: 'love,humor',
      tagMode: 'and',
      category: 'humor',
      language: 'en',
      minLength: 10,
      maxLength: 200,
    });
    expect(where.AND).toBeTruthy();
    expect(() => buildQuoteWhere({ minLength: 20, maxLength: 10 })).toThrow(/minLength/);
    expect(parseSort('author', 'asc')[0]).toEqual({ author: { name: 'asc' } });
    expect(parseSort('length', 'desc')[0]).toEqual({ length: 'desc' });
    expect(parseSort('text', 'asc')[0]).toEqual({ text: 'asc' });
  });

  it('slugifies, sanitizes, caches, and keeps a 500+ catalog', () => {
    expect(slugify('Jane Austen')).toBe('jane-austen');
    expect(sanitizeText('  hello   world  ')).toBe('hello world');
    expect(parseCsv('Love, humor,love')).toEqual(['love', 'humor']);
    const cache = new MemoryCache();
    cache.set('a', 1, 1000);
    expect(cache.get<number>('a')).toBe(1);
    cache.delete('a');
    expect(cache.get('a')).toBeUndefined();
    cache.set('b', 2, -1);
    expect(cache.get('b')).toBeUndefined();
    cache.set('c', 3, 1000);
    cache.clear();
    expect(cache.size()).toBe(0);
    expect(uniqueQuotes().length).toBeGreaterThanOrEqual(500);
    expect(computeEtag({ ok: true })).toMatch(/^"/);
    expect(errorBody('NOT_FOUND', 'missing').error.code).toBe('NOT_FOUND');
    expect(Errors.forbidden().statusCode).toBe(403);
    expect(new AppError(409, 'CONFLICT', 'dup').code).toBe('CONFLICT');
  });
});
