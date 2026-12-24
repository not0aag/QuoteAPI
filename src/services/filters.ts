import type { Prisma } from '@prisma/client';
import { parseCsv } from '../lib/sanitize.js';
import { Errors } from '../lib/errors.js';

export interface QuoteFilters {
  author?: string;
  tag?: string | string[];
  tagMode?: 'and' | 'or';
  category?: string;
  language?: string;
  minLength?: number;
  maxLength?: number;
}

export function buildQuoteWhere(filters: QuoteFilters): Prisma.QuoteWhereInput {
  const where: Prisma.QuoteWhereInput = {};
  const and: Prisma.QuoteWhereInput[] = [];

  if (filters.author) {
    const author = filters.author.trim();
    and.push({
      OR: [{ author: { slug: author.toLowerCase() } }, { author: { name: { contains: author } } }],
    });
  }

  const tags = parseCsv(filters.tag);
  if (tags.length > 0) {
    const mode = filters.tagMode ?? 'or';
    if (mode === 'and') {
      for (const slug of tags) {
        and.push({ tags: { some: { tag: { slug } } } });
      }
    } else {
      and.push({ tags: { some: { tag: { slug: { in: tags } } } } });
    }
  }

  if (filters.category) {
    and.push({ category: filters.category.trim().toLowerCase() });
  }
  if (filters.language) {
    and.push({ language: filters.language.trim().toLowerCase() });
  }
  if (filters.minLength !== undefined) {
    if (filters.minLength < 1) throw Errors.validation('minLength must be >= 1.');
    and.push({ length: { gte: filters.minLength } });
  }
  if (filters.maxLength !== undefined) {
    if (filters.maxLength < 1) throw Errors.validation('maxLength must be >= 1.');
    and.push({ length: { lte: filters.maxLength } });
  }
  if (
    filters.minLength !== undefined &&
    filters.maxLength !== undefined &&
    filters.minLength > filters.maxLength
  ) {
    throw Errors.validation('minLength cannot be greater than maxLength.');
  }

  if (and.length > 0) where.AND = and;
  return where;
}

export function parseSort(sort?: string, order?: string): Prisma.QuoteOrderByWithRelationInput[] {
  const direction = order === 'asc' ? 'asc' : 'desc';
  switch (sort) {
    case 'length':
      return [{ length: direction }, { id: 'asc' }];
    case 'author':
      return [{ author: { name: direction } }, { id: 'asc' }];
    case 'text':
      return [{ text: direction }, { id: 'asc' }];
    case 'createdAt':
    default:
      return [{ createdAt: direction }, { id: 'asc' }];
  }
}
