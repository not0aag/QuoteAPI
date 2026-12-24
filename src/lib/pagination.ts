import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '../config/index.js';
import { Errors } from './errors.js';

export interface PageQuery {
  page?: number;
  limit?: number;
  cursor?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
  nextCursor: string | null;
}

export function parsePagination(query: PageQuery): { page: number; limit: number; skip: number } {
  const page = query.page ?? 1;
  const limit = query.limit ?? DEFAULT_PAGE_SIZE;
  if (!Number.isInteger(page) || page < 1) {
    throw Errors.validation('Query parameter "page" must be an integer >= 1.');
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE) {
    throw Errors.validation(
      `Query parameter "limit" must be an integer between 1 and ${MAX_PAGE_SIZE}.`,
    );
  }
  return { page, limit, skip: (page - 1) * limit };
}

export function buildMeta(
  page: number,
  limit: number,
  total: number,
  nextCursor: string | null = null,
): PaginationMeta {
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1 && totalPages > 0,
    nextCursor,
  };
}

export function encodeCursor(id: string): string {
  return Buffer.from(id, 'utf8').toString('base64url');
}

export function decodeCursor(cursor: string): string {
  try {
    const id = Buffer.from(cursor, 'base64url').toString('utf8');
    if (!id) throw new Error('empty');
    return id;
  } catch {
    throw Errors.validation('Query parameter "cursor" is invalid.');
  }
}

export function linkHeader(
  baseUrl: string,
  meta: PaginationMeta,
  extra: Record<string, string | undefined>,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(extra)) {
    if (value !== undefined && value !== '') params.set(key, value);
  }
  const make = (page: number) => {
    const next = new URLSearchParams(params);
    next.set('page', String(page));
    next.set('limit', String(meta.limit));
    return `<${baseUrl}?${next.toString()}>`;
  };
  const parts = [`${make(meta.page)}; rel="self"`, `${make(1)}; rel="first"`];
  if (meta.totalPages > 0) parts.push(`${make(meta.totalPages)}; rel="last"`);
  if (meta.hasPrev) parts.push(`${make(meta.page - 1)}; rel="prev"`);
  if (meta.hasNext) parts.push(`${make(meta.page + 1)}; rel="next"`);
  return parts.join(', ');
}
