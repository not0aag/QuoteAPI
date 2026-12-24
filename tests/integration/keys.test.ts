import { describe, expect, it } from 'vitest';
import { USER_KEY, withApp } from '../helpers.js';

const ctx = withApp();

describe('keys and favorites', () => {
  it('issues a key and manages favorites', async () => {
    const issued = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/keys',
      payload: { name: 'Integration tester' },
    });
    expect(issued.statusCode).toBe(201);
    const key = issued.json().key as string;
    expect(key).toMatch(/^qapi_/);

    const listedQuotes = await ctx.app.inject({ method: 'GET', url: '/api/v1/quotes?limit=1' });
    const quoteId = listedQuotes.json().data[0].id as string;

    const unauth = await ctx.app.inject({ method: 'GET', url: '/api/v1/favorites' });
    expect(unauth.statusCode).toBe(401);

    const created = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/favorites',
      headers: { 'x-api-key': key },
      payload: { quoteId },
    });
    expect(created.statusCode).toBe(201);

    const duplicate = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/favorites',
      headers: { 'x-api-key': USER_KEY },
      payload: { quoteId },
    });
    expect([201, 409]).toContain(duplicate.statusCode);

    const conflict = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/favorites',
      headers: { 'x-api-key': key },
      payload: { quoteId },
    });
    expect(conflict.statusCode).toBe(409);

    const list = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/favorites',
      headers: { 'x-api-key': key },
    });
    expect(list.json().data.length).toBe(1);

    const missingQuote = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/favorites',
      headers: { 'x-api-key': key },
      payload: { quoteId: 'missing' },
    });
    expect(missingQuote.statusCode).toBe(404);

    const removed = await ctx.app.inject({
      method: 'DELETE',
      url: `/api/v1/favorites/${quoteId}`,
      headers: { 'x-api-key': key },
    });
    expect(removed.statusCode).toBe(204);

    const gone = await ctx.app.inject({
      method: 'DELETE',
      url: `/api/v1/favorites/${quoteId}`,
      headers: { 'x-api-key': key },
    });
    expect(gone.statusCode).toBe(404);
  });

  it('rejects invalid keys and short names', async () => {
    const badName = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/keys',
      payload: { name: 'x' },
    });
    expect(badName.statusCode).toBe(400);
    const badKey = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/favorites',
      headers: { 'x-api-key': 'qapi_user_not_real' },
    });
    expect(badKey.statusCode).toBe(401);
  });
});
