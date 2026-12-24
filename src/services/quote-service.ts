import type { PrismaClient } from '@prisma/client';
import { MAX_RANDOM_COUNT } from '../config/index.js';
import { Errors } from '../lib/errors.js';
import { decodeCursor, encodeCursor, parsePagination, buildMeta } from '../lib/pagination.js';
import { pickQuoteOfTheDay, utcDateStamp } from '../lib/qotd.js';
import { rankQuotes } from '../lib/search.js';
import { sanitizeText } from '../lib/sanitize.js';
import { slugify } from '../lib/slug.js';
import { buildQuoteWhere, parseSort, type QuoteFilters } from './filters.js';
import { quoteInclude, serializeQuote, type QuoteRecord } from './serialize.js';

export interface ListQuotesInput extends QuoteFilters {
  page?: number;
  limit?: number;
  cursor?: string;
  sort?: string;
  order?: string;
}

export interface QuoteWriteInput {
  text: string;
  author: string;
  tags?: string[];
  category: string;
  language?: string;
  source?: string | null;
  year?: number | null;
}

export class QuoteService {
  constructor(private readonly prisma: PrismaClient) {}

  async list(input: ListQuotesInput) {
    const where = buildQuoteWhere(input);
    const orderBy = parseSort(input.sort, input.order);

    if (input.cursor) {
      const limit = input.limit ?? 20;
      if (limit < 1 || limit > 100) {
        throw Errors.validation('Query parameter "limit" must be an integer between 1 and 100.');
      }
      const cursorId = decodeCursor(input.cursor);
      const rows = (await this.prisma.quote.findMany({
        where,
        include: quoteInclude,
        orderBy,
        take: limit + 1,
        cursor: { id: cursorId },
        skip: 1,
      })) as QuoteRecord[];
      const hasMore = rows.length > limit;
      const pageRows = hasMore ? rows.slice(0, limit) : rows;
      const total = await this.prisma.quote.count({ where });
      const nextCursor = hasMore ? encodeCursor(pageRows[pageRows.length - 1]!.id) : null;
      return {
        data: pageRows.map(serializeQuote),
        meta: buildMeta(1, limit, total, nextCursor),
      };
    }

    const { page, limit, skip } = parsePagination(input);
    const [rows, total] = await Promise.all([
      this.prisma.quote.findMany({
        where,
        include: quoteInclude,
        orderBy,
        skip,
        take: limit,
      }) as Promise<QuoteRecord[]>,
      this.prisma.quote.count({ where }),
    ]);
    const last = rows[rows.length - 1];
    const nextCursor = last && skip + rows.length < total ? encodeCursor(last.id) : null;
    return {
      data: rows.map(serializeQuote),
      meta: buildMeta(page, limit, total, nextCursor),
    };
  }

  async getById(id: string) {
    const quote = (await this.prisma.quote.findUnique({
      where: { id },
      include: quoteInclude,
    })) as QuoteRecord | null;
    if (!quote) throw Errors.notFound(`Quote "${id}" was not found.`);
    return serializeQuote(quote);
  }

  async random(filters: QuoteFilters, count = 1) {
    if (!Number.isInteger(count) || count < 1 || count > MAX_RANDOM_COUNT) {
      throw Errors.validation(
        `Query parameter "count" must be an integer between 1 and ${MAX_RANDOM_COUNT}.`,
      );
    }
    const where = buildQuoteWhere(filters);
    const total = await this.prisma.quote.count({ where });
    if (total === 0) throw Errors.notFound('No quotes matched the given filters.');
    const take = Math.min(count, total);
    const ids = await this.prisma.quote.findMany({ where, select: { id: true } });
    const shuffled = ids.map((row) => row.id);
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
    }
    const chosen = shuffled.slice(0, take);
    const rows = (await this.prisma.quote.findMany({
      where: { id: { in: chosen } },
      include: quoteInclude,
    })) as QuoteRecord[];
    const byId = new Map(rows.map((row) => [row.id, row]));
    return chosen.map((id) => serializeQuote(byId.get(id)!));
  }

  async today(date = new Date()) {
    const stamp = utcDateStamp(date);
    const rows = (await this.prisma.quote.findMany({
      include: quoteInclude,
      orderBy: { id: 'asc' },
    })) as QuoteRecord[];
    if (rows.length === 0) throw Errors.notFound('The catalog is empty.');
    const picked = pickQuoteOfTheDay(rows, stamp);
    return { date: stamp, quote: serializeQuote(picked) };
  }

  async search(query: string, filters: QuoteFilters, page = 1, limit = 20) {
    const q = sanitizeText(query, 200);
    if (q.length < 2) throw Errors.validation('Query parameter "q" must be at least 2 characters.');
    const { skip } = parsePagination({ page, limit });
    const where = buildQuoteWhere(filters);
    const rows = (await this.prisma.quote.findMany({
      where,
      include: quoteInclude,
    })) as QuoteRecord[];
    const ranked = rankQuotes(
      rows.map((row) => ({ ...row, authorName: row.author.name })),
      q,
    );
    const slice = ranked.slice(skip, skip + limit);
    return {
      data: slice.map((hit) => ({
        ...serializeQuote(hit.item),
        score: hit.score,
        snippet: hit.snippet,
      })),
      meta: buildMeta(page, limit, ranked.length),
      query: q,
    };
  }

  async create(input: QuoteWriteInput) {
    const text = sanitizeText(input.text);
    if (text.length < 3) throw Errors.validation('Quote text must be at least 3 characters.');
    const author = await this.ensureAuthor(input.author);
    const tags = await this.ensureTags(input.tags ?? []);
    const quote = (await this.prisma.quote.create({
      data: {
        text,
        authorId: author.id,
        category: input.category.trim().toLowerCase(),
        language: (input.language ?? 'en').trim().toLowerCase(),
        length: text.length,
        source: input.source ?? null,
        year: input.year ?? null,
        tags: { create: tags.map((tag) => ({ tagId: tag.id })) },
      },
      include: quoteInclude,
    })) as QuoteRecord;
    return serializeQuote(quote);
  }

  async update(id: string, input: Partial<QuoteWriteInput>) {
    await this.getById(id);
    const data: Record<string, unknown> = {};
    if (input.text !== undefined) {
      const text = sanitizeText(input.text);
      if (text.length < 3) throw Errors.validation('Quote text must be at least 3 characters.');
      data.text = text;
      data.length = text.length;
    }
    if (input.category !== undefined) data.category = input.category.trim().toLowerCase();
    if (input.language !== undefined) data.language = input.language.trim().toLowerCase();
    if (input.source !== undefined) data.source = input.source;
    if (input.year !== undefined) data.year = input.year;
    if (input.author !== undefined) {
      const author = await this.ensureAuthor(input.author);
      data.authorId = author.id;
    }
    if (input.tags) {
      const tags = await this.ensureTags(input.tags);
      await this.prisma.quoteTag.deleteMany({ where: { quoteId: id } });
      data.tags = { create: tags.map((tag) => ({ tagId: tag.id })) };
    }
    const quote = (await this.prisma.quote.update({
      where: { id },
      data,
      include: quoteInclude,
    })) as QuoteRecord;
    return serializeQuote(quote);
  }

  async remove(id: string) {
    await this.getById(id);
    await this.prisma.quote.delete({ where: { id } });
  }

  private async ensureAuthor(nameOrSlug: string) {
    const value = sanitizeText(nameOrSlug, 120);
    if (!value) throw Errors.validation('Author is required.');
    const slug = slugify(value);
    const existing = await this.prisma.author.findFirst({
      where: { OR: [{ slug }, { name: value }] },
    });
    if (existing) return existing;
    return this.prisma.author.create({ data: { name: value, slug } });
  }

  private async ensureTags(tags: string[]) {
    const unique = [...new Set(tags.map((tag) => sanitizeText(tag, 40)).filter(Boolean))];
    const records = [];
    for (const name of unique) {
      const slug = slugify(name);
      const existing = await this.prisma.tag.findUnique({ where: { slug } });
      records.push(existing ?? (await this.prisma.tag.create({ data: { name, slug } })));
    }
    return records;
  }
}
