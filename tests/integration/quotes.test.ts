import { describe, expect, it } from 'vitest';
import { ADMIN_KEY, USER_KEY, withApp } from '../helpers.js';

const ctx = withApp();

describe('quotes API', () => {
  it('lists quotes with pagination, sorting, and filters', async () => {
    const list = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/quotes?limit=5&sort=length&order=asc',
    });
    expect(list.statusCode).toBe(200);
    const body = list.json();
    expect(body.data).toHaveLength(5);
    expect(body.meta.total).toBeGreaterThanOrEqual(500);
    expect(list.headers.etag).toBeTruthy();
    expect(list.headers.link).toContain('rel="next"');
    expect(String(list.headers.link)).toContain(String(list.headers.host ?? 'localhost'));

    const filtered = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/quotes?author=jane-austen&tag=humor&category=humor&language=en&minLength=10&maxLength=400',
    });
    expect(filtered.statusCode).toBe(200);
    expect(filtered.json().data.length).toBeGreaterThan(0);

    const andTags = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/quotes?tag=love,humor&tagMode=and&limit=5',
    });
    expect(andTags.statusCode).toBe(200);

    const cursorPage = await ctx.app.inject({ method: 'GET', url: '/api/v1/quotes?limit=3' });
    const cursor = cursorPage.json().meta.nextCursor;
    const next = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/quotes?limit=3&cursor=${cursor}`,
    });
    expect(next.statusCode).toBe(200);
    expect(next.json().data[0].id).not.toBe(cursorPage.json().data[0].id);
  });

  it('returns a single quote, random quotes, and quote of the day', async () => {
    const list = await ctx.app.inject({ method: 'GET', url: '/api/v1/quotes?limit=1' });
    const id = list.json().data[0].id;
    const one = await ctx.app.inject({ method: 'GET', url: `/api/v1/quotes/${id}` });
    expect(one.statusCode).toBe(200);
    expect(one.json().id).toBe(id);

    const missing = await ctx.app.inject({ method: 'GET', url: '/api/v1/quotes/does-not-exist' });
    expect(missing.statusCode).toBe(404);
    expect(missing.json().error.code).toBe('NOT_FOUND');

    const random = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/quotes/random?count=3&tag=wisdom',
    });
    expect(random.statusCode).toBe(200);
    expect(random.json().data).toHaveLength(3);

    const todayA = await ctx.app.inject({ method: 'GET', url: '/api/v1/quotes/today' });
    const todayB = await ctx.app.inject({ method: 'GET', url: '/api/v1/quotes/today' });
    expect(todayA.json().quote.id).toBe(todayB.json().quote.id);

    const notModified = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/quotes/today',
      headers: { 'if-none-match': todayA.headers.etag as string },
    });
    expect(notModified.statusCode).toBe(304);
  });

  it('searches with ranking and highlighted snippets', async () => {
    const search = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/quotes/search?q=unexamined',
    });
    expect(search.statusCode).toBe(200);
    expect(search.json().data[0].snippet).toContain('<mark>');
    const bad = await ctx.app.inject({ method: 'GET', url: '/api/v1/quotes/search?q=a' });
    expect(bad.statusCode).toBe(400);
  });

  it('protects writes and supports create, update, and delete', async () => {
    const unauth = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/quotes',
      payload: { text: 'A new line for the catalog.', author: 'Test Author', category: 'wisdom' },
    });
    expect(unauth.statusCode).toBe(401);

    const forbidden = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/quotes',
      headers: { 'x-api-key': USER_KEY },
      payload: { text: 'A new line for the catalog.', author: 'Test Author', category: 'wisdom' },
    });
    expect(forbidden.statusCode).toBe(403);

    const created = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/quotes',
      headers: { authorization: `Bearer ${ADMIN_KEY}` },
      payload: {
        text: 'A newly minted QuoteAPI line.',
        author: 'QuoteAPI',
        tags: ['wisdom'],
        category: 'wisdom',
        language: 'en',
        source: 'Test suite',
        year: 2026,
      },
    });
    expect(created.statusCode).toBe(201);
    const id = created.json().id;

    const patched = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/v1/quotes/${id}`,
      headers: { 'x-api-key': ADMIN_KEY },
      payload: { text: 'A revised QuoteAPI line.' },
    });
    expect(patched.statusCode).toBe(200);
    expect(patched.json().text).toContain('revised');

    const replaced = await ctx.app.inject({
      method: 'PUT',
      url: `/api/v1/quotes/${id}`,
      headers: { 'x-api-key': ADMIN_KEY },
      payload: {
        text: 'A replaced QuoteAPI line.',
        author: 'QuoteAPI',
        category: 'motivation',
        tags: ['motivation'],
      },
    });
    expect(replaced.statusCode).toBe(200);

    const removed = await ctx.app.inject({
      method: 'DELETE',
      url: `/api/v1/quotes/${id}`,
      headers: { 'x-api-key': ADMIN_KEY },
    });
    expect(removed.statusCode).toBe(204);
  });

  it('validates bad list queries', async () => {
    const bad = await ctx.app.inject({ method: 'GET', url: '/api/v1/quotes?limit=1000' });
    expect(bad.statusCode).toBe(400);
    const badRandom = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/quotes/random?count=99',
    });
    expect(badRandom.statusCode).toBe(400);
  });
});
