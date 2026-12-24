import { describe, expect, it } from 'vitest';
import { withApp } from '../helpers.js';

const ctx = withApp();

const REQUIRED_PATHS = [
  '/api/v1/quotes',
  '/api/v1/quotes/random',
  '/api/v1/quotes/today',
  '/api/v1/quotes/search',
  '/api/v1/quotes/{id}',
  '/api/v1/authors',
  '/api/v1/authors/{slug}',
  '/api/v1/authors/{slug}/quotes',
  '/api/v1/tags',
  '/api/v1/tags/{slug}',
  '/api/v1/tags/{slug}/quotes',
  '/api/v1/categories',
  '/api/v1/languages',
  '/api/v1/keys',
  '/api/v1/favorites',
  '/api/v1/favorites/{quoteId}',
  '/api/v1/health',
  '/api/v1/ready',
  '/api/v1/stats',
];

describe('OpenAPI contract', () => {
  it('documents every required path and validates a quote payload shape', async () => {
    const spec = (await ctx.app.inject({ method: 'GET', url: '/openapi.json' })).json();
    for (const path of REQUIRED_PATHS) {
      expect(spec.paths[path], path).toBeTruthy();
    }

    const quote = (await ctx.app.inject({ method: 'GET', url: '/api/v1/quotes/random' })).json()
      .data[0];
    for (const field of ['id', 'text', 'author', 'tags', 'category', 'language', 'length']) {
      expect(quote[field]).toBeDefined();
    }
    expect(quote.author.slug).toBeTruthy();
  });
});
