import { describe, expect, it } from 'vitest';
import { withApp } from '../helpers.js';

const ctx = withApp();

describe('authors, tags, facets, health', () => {
  it('lists authors and author quotes', async () => {
    const authors = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/authors?limit=5&q=austen',
    });
    expect(authors.statusCode).toBe(200);
    expect(authors.json().data[0].slug).toBe('jane-austen');

    const author = await ctx.app.inject({ method: 'GET', url: '/api/v1/authors/jane-austen' });
    expect(author.statusCode).toBe(200);
    expect(author.json().quoteCount).toBeGreaterThan(0);

    const quotes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/authors/jane-austen/quotes?limit=3',
    });
    expect(quotes.json().data.length).toBeGreaterThan(0);

    const missing = await ctx.app.inject({ method: 'GET', url: '/api/v1/authors/nobody' });
    expect(missing.statusCode).toBe(404);
  });

  it('lists tags and tag quotes', async () => {
    const tags = await ctx.app.inject({ method: 'GET', url: '/api/v1/tags' });
    expect(tags.statusCode).toBe(200);
    expect(tags.json().data.length).toBeGreaterThan(5);

    const tag = await ctx.app.inject({ method: 'GET', url: '/api/v1/tags/wisdom' });
    expect(tag.json().quoteCount).toBeGreaterThan(0);

    const quotes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/tags/wisdom/quotes?limit=2',
    });
    expect(quotes.statusCode).toBe(200);

    const missing = await ctx.app.inject({ method: 'GET', url: '/api/v1/tags/nope/quotes' });
    expect(missing.statusCode).toBe(404);
  });

  it('returns categories, languages, stats, health, and readiness', async () => {
    const categories = await ctx.app.inject({ method: 'GET', url: '/api/v1/categories' });
    const languages = await ctx.app.inject({ method: 'GET', url: '/api/v1/languages' });
    const stats = await ctx.app.inject({ method: 'GET', url: '/api/v1/stats' });
    const health = await ctx.app.inject({ method: 'GET', url: '/api/v1/health' });
    const ready = await ctx.app.inject({ method: 'GET', url: '/api/v1/ready' });
    const rootHealth = await ctx.app.inject({ method: 'GET', url: '/health' });
    const rootReady = await ctx.app.inject({ method: 'GET', url: '/ready' });
    expect(categories.json().data.length).toBeGreaterThan(3);
    expect(languages.json().data.some((row: { code: string }) => row.code === 'en')).toBe(true);
    expect(stats.json().quotes).toBeGreaterThanOrEqual(500);
    expect(health.json().status).toBe('ok');
    expect(ready.json().status).toBe('ready');
    expect(rootHealth.statusCode).toBe(200);
    expect(rootReady.statusCode).toBe(200);
  });
});
