import { describe, expect, it } from 'vitest';
import { createTestApp, withApp } from '../helpers.js';

const ctx = withApp();

describe('docs, landing page, and rate limits', () => {
  it('serves the landing page, OpenAPI, Swagger, and Scalar', async () => {
    const home = await ctx.app.inject({ method: 'GET', url: '/' });
    expect(home.statusCode).toBe(200);
    expect(home.body).toContain('QuoteAPI');

    const spec = await ctx.app.inject({ method: 'GET', url: '/openapi.json' });
    expect(spec.statusCode).toBe(200);
    expect(spec.json().openapi).toBe('3.1.0');
    expect(spec.json().paths['/api/v1/quotes']).toBeTruthy();

    const docs = await ctx.app.inject({ method: 'GET', url: '/docs' });
    expect([200, 301, 302]).toContain(docs.statusCode);

    const reference = await ctx.app.inject({ method: 'GET', url: '/reference' });
    expect([200, 301, 302]).toContain(reference.statusCode);
    const referencePage = await ctx.app.inject({ method: 'GET', url: '/reference/' });
    expect(referencePage.statusCode).toBe(200);

    const missing = await ctx.app.inject({ method: 'GET', url: '/api/v1/does-not-exist' });
    expect(missing.statusCode).toBe(404);
  });

  it('returns 429 with rate-limit headers when the anonymous budget is exhausted', async () => {
    const app = await createTestApp({ rateLimitMaxAnon: 3 });
    const headers: Record<string, string> = { 'x-forwarded-for': '203.0.113.50' };
    let last = await app.inject({ method: 'GET', url: '/api/v1/stats', headers });
    for (let i = 0; i < 5; i += 1) {
      last = await app.inject({ method: 'GET', url: '/api/v1/stats', headers });
    }
    expect(last.statusCode).toBe(429);
    expect(last.headers['retry-after'] || last.headers['x-ratelimit-limit']).toBeTruthy();
    expect(last.json().error.code).toBe('RATE_LIMITED');
    await app.close();
  });
});
