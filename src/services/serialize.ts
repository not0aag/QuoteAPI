import type { Author, Quote, Tag } from '@prisma/client';

export type QuoteRecord = Quote & {
  author: Author;
  tags: { tag: Tag }[];
};

export function serializeAuthorSummary(author: Author) {
  return { id: author.id, name: author.name, slug: author.slug };
}

export function serializeTagSummary(tag: Tag) {
  return { id: tag.id, name: tag.name, slug: tag.slug };
}

export function serializeQuote(quote: QuoteRecord) {
  return {
    id: quote.id,
    text: quote.text,
    author: serializeAuthorSummary(quote.author),
    tags: quote.tags.map((entry) => serializeTagSummary(entry.tag)),
    category: quote.category,
    language: quote.language,
    length: quote.length,
    source: quote.source,
    year: quote.year,
    createdAt: quote.createdAt.toISOString(),
    updatedAt: quote.updatedAt.toISOString(),
  };
}

export function serializeAuthor(author: Author, quoteCount?: number) {
  return {
    id: author.id,
    name: author.name,
    slug: author.slug,
    bio: author.bio,
    birthYear: author.birthYear,
    deathYear: author.deathYear,
    nationality: author.nationality,
    imageUrl: author.imageUrl,
    ...(quoteCount === undefined ? {} : { quoteCount }),
  };
}

export function serializeTag(tag: Tag, quoteCount?: number) {
  return {
    id: tag.id,
    name: tag.name,
    slug: tag.slug,
    description: tag.description,
    ...(quoteCount === undefined ? {} : { quoteCount }),
  };
}

export const quoteInclude = {
  author: true,
  tags: { include: { tag: true } },
} as const;
