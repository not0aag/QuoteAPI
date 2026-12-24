import type { PrismaClient } from '@prisma/client';
import { Errors } from '../lib/errors.js';
import { buildMeta, parsePagination } from '../lib/pagination.js';
import {
  quoteInclude,
  serializeAuthor,
  serializeQuote,
  serializeTag,
  type QuoteRecord,
} from './serialize.js';
import { parseSort } from './filters.js';

export class CatalogService {
  constructor(private readonly prisma: PrismaClient) {}

  async listAuthors(page = 1, limit = 20, q?: string) {
    const paging = parsePagination({ page, limit });
    const where = q
      ? { OR: [{ name: { contains: q } }, { slug: { contains: q.toLowerCase() } }] }
      : {};
    const [rows, total] = await Promise.all([
      this.prisma.author.findMany({
        where,
        orderBy: { name: 'asc' },
        skip: paging.skip,
        take: paging.limit,
        include: { _count: { select: { quotes: true } } },
      }),
      this.prisma.author.count({ where }),
    ]);
    return {
      data: rows.map((row) => serializeAuthor(row, row._count.quotes)),
      meta: buildMeta(paging.page, paging.limit, total),
    };
  }

  async getAuthor(slug: string) {
    const author = await this.prisma.author.findUnique({
      where: { slug },
      include: { _count: { select: { quotes: true } } },
    });
    if (!author) throw Errors.notFound(`Author "${slug}" was not found.`);
    return serializeAuthor(author, author._count.quotes);
  }

  async authorQuotes(slug: string, page = 1, limit = 20, sort?: string, order?: string) {
    const author = await this.prisma.author.findUnique({ where: { slug } });
    if (!author) throw Errors.notFound(`Author "${slug}" was not found.`);
    const paging = parsePagination({ page, limit });
    const where = { authorId: author.id };
    const [rows, total] = await Promise.all([
      this.prisma.quote.findMany({
        where,
        include: quoteInclude,
        orderBy: parseSort(sort, order),
        skip: paging.skip,
        take: paging.limit,
      }) as Promise<QuoteRecord[]>,
      this.prisma.quote.count({ where }),
    ]);
    return {
      data: rows.map(serializeQuote),
      meta: buildMeta(paging.page, paging.limit, total),
    };
  }

  async listTags(page = 1, limit = 50) {
    const paging = parsePagination({ page, limit });
    const [rows, total] = await Promise.all([
      this.prisma.tag.findMany({
        orderBy: { name: 'asc' },
        skip: paging.skip,
        take: paging.limit,
        include: { _count: { select: { quotes: true } } },
      }),
      this.prisma.tag.count(),
    ]);
    return {
      data: rows.map((row) => serializeTag(row, row._count.quotes)),
      meta: buildMeta(paging.page, paging.limit, total),
    };
  }

  async getTag(slug: string) {
    const tag = await this.prisma.tag.findUnique({
      where: { slug },
      include: { _count: { select: { quotes: true } } },
    });
    if (!tag) throw Errors.notFound(`Tag "${slug}" was not found.`);
    return serializeTag(tag, tag._count.quotes);
  }

  async tagQuotes(slug: string, page = 1, limit = 20, sort?: string, order?: string) {
    const tag = await this.prisma.tag.findUnique({ where: { slug } });
    if (!tag) throw Errors.notFound(`Tag "${slug}" was not found.`);
    const paging = parsePagination({ page, limit });
    const where = { tags: { some: { tagId: tag.id } } };
    const [rows, total] = await Promise.all([
      this.prisma.quote.findMany({
        where,
        include: quoteInclude,
        orderBy: parseSort(sort, order),
        skip: paging.skip,
        take: paging.limit,
      }) as Promise<QuoteRecord[]>,
      this.prisma.quote.count({ where }),
    ]);
    return {
      data: rows.map(serializeQuote),
      meta: buildMeta(paging.page, paging.limit, total),
    };
  }

  async categories() {
    const rows = await this.prisma.quote.groupBy({
      by: ['category'],
      _count: { category: true },
      orderBy: { category: 'asc' },
    });
    return rows.map((row) => ({
      name: row.category,
      slug: row.category,
      quoteCount: row._count.category,
    }));
  }

  async languages() {
    const rows = await this.prisma.quote.groupBy({
      by: ['language'],
      _count: { language: true },
      orderBy: { language: 'asc' },
    });
    return rows.map((row) => ({ code: row.language, quoteCount: row._count.language }));
  }

  async stats() {
    const [quotes, authors, tags, favorites, keys] = await Promise.all([
      this.prisma.quote.count(),
      this.prisma.author.count(),
      this.prisma.tag.count(),
      this.prisma.favorite.count(),
      this.prisma.apiKey.count({ where: { revokedAt: null } }),
    ]);
    return { quotes, authors, tags, favorites, apiKeys: keys };
  }
}
