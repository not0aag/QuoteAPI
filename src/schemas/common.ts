export const errorSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['error'],
  properties: {
    error: {
      type: 'object',
      additionalProperties: false,
      required: ['code', 'message'],
      properties: {
        code: { type: 'string' },
        message: { type: 'string' },
        details: {},
      },
    },
  },
} as const;

export const paginationMetaSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['page', 'limit', 'total', 'totalPages', 'hasNext', 'hasPrev', 'nextCursor'],
  properties: {
    page: { type: 'integer' },
    limit: { type: 'integer' },
    total: { type: 'integer' },
    totalPages: { type: 'integer' },
    hasNext: { type: 'boolean' },
    hasPrev: { type: 'boolean' },
    nextCursor: { type: ['string', 'null'] },
  },
} as const;

export const authorSummarySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'name', 'slug'],
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    slug: { type: 'string' },
  },
} as const;

export const tagSummarySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'name', 'slug'],
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    slug: { type: 'string' },
  },
} as const;

export const quoteSchema = {
  type: 'object',
  additionalProperties: false,
  required: [
    'id',
    'text',
    'author',
    'tags',
    'category',
    'language',
    'length',
    'source',
    'year',
    'createdAt',
    'updatedAt',
  ],
  properties: {
    id: { type: 'string' },
    text: { type: 'string' },
    author: authorSummarySchema,
    tags: { type: 'array', items: tagSummarySchema },
    category: { type: 'string' },
    language: { type: 'string' },
    length: { type: 'integer' },
    source: { type: ['string', 'null'] },
    year: { type: ['integer', 'null'] },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' },
  },
} as const;

export const quoteListQuerySchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    page: { type: 'integer', minimum: 1, default: 1 },
    limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
    cursor: { type: 'string' },
    sort: { type: 'string', enum: ['createdAt', 'length', 'author', 'text'], default: 'createdAt' },
    order: { type: 'string', enum: ['asc', 'desc'], default: 'desc' },
    author: { type: 'string', description: 'Author slug or name fragment' },
    tag: { type: 'string', description: 'Comma-separated tag slugs' },
    tagMode: { type: 'string', enum: ['and', 'or'], default: 'or' },
    category: { type: 'string' },
    language: { type: 'string' },
    minLength: { type: 'integer', minimum: 1 },
    maxLength: { type: 'integer', minimum: 1 },
  },
} as const;

export const idParamSchema = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'string', minLength: 1 } },
} as const;

export const slugParamSchema = {
  type: 'object',
  required: ['slug'],
  properties: { slug: { type: 'string', minLength: 1 } },
} as const;

export const securityApiKey: Array<Record<string, string[]>> = [
  { ApiKeyAuth: [] },
  { BearerAuth: [] },
];
