import type { PrismaClient } from '@prisma/client';
import { Errors } from '../lib/errors.js';
import { generateApiKey, hashApiKey, keyPrefix } from '../lib/hash.js';
import { sanitizeText } from '../lib/sanitize.js';
import { quoteInclude, serializeQuote, type QuoteRecord } from './serialize.js';
import { buildMeta, parsePagination } from '../lib/pagination.js';

export class KeyService {
  constructor(private readonly prisma: PrismaClient) {}

  async issue(name: string, tier: 'free' | 'pro' = 'free') {
    const clean = sanitizeText(name, 80);
    if (clean.length < 2) throw Errors.validation('Key name must be at least 2 characters.');
    const raw = generateApiKey(tier === 'pro' ? 'pro' : 'user');
    const record = await this.prisma.apiKey.create({
      data: {
        keyHash: hashApiKey(raw),
        prefix: keyPrefix(raw),
        name: clean,
        tier,
        scopes: 'favorites',
      },
    });
    return {
      id: record.id,
      name: record.name,
      tier: record.tier,
      scopes: record.scopes.split(','),
      prefix: record.prefix,
      key: raw,
      createdAt: record.createdAt.toISOString(),
      warning: 'Store this key now. QuoteAPI hashes keys and cannot show the secret again.',
    };
  }

  async listFavorites(apiKeyId: string, page = 1, limit = 20) {
    const paging = parsePagination({ page, limit });
    const where = { apiKeyId };
    const [rows, total] = await Promise.all([
      this.prisma.favorite.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: paging.skip,
        take: paging.limit,
        include: { quote: { include: quoteInclude } },
      }),
      this.prisma.favorite.count({ where }),
    ]);
    return {
      data: rows.map((row) => ({
        createdAt: row.createdAt.toISOString(),
        quote: serializeQuote(row.quote as QuoteRecord),
      })),
      meta: buildMeta(paging.page, paging.limit, total),
    };
  }

  async addFavorite(apiKeyId: string, quoteId: string) {
    const quote = await this.prisma.quote.findUnique({ where: { id: quoteId } });
    if (!quote) throw Errors.notFound(`Quote "${quoteId}" was not found.`);
    try {
      const favorite = await this.prisma.favorite.create({
        data: { apiKeyId, quoteId },
        include: { quote: { include: quoteInclude } },
      });
      return {
        createdAt: favorite.createdAt.toISOString(),
        quote: serializeQuote(favorite.quote as QuoteRecord),
      };
    } catch {
      throw Errors.conflict('This quote is already in favorites.');
    }
  }

  async removeFavorite(apiKeyId: string, quoteId: string) {
    const existing = await this.prisma.favorite.findUnique({
      where: { apiKeyId_quoteId: { apiKeyId, quoteId } },
    });
    if (!existing) throw Errors.notFound('Favorite was not found.');
    await this.prisma.favorite.delete({
      where: { apiKeyId_quoteId: { apiKeyId, quoteId } },
    });
  }
}
