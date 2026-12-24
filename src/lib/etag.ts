import { createHash } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';

export function computeEtag(payload: unknown): string {
  const hash = createHash('sha1').update(JSON.stringify(payload)).digest('base64url');
  return `"${hash}"`;
}

export function applyCacheHeaders(
  request: FastifyRequest,
  reply: FastifyReply,
  payload: unknown,
  cacheControl: string,
): boolean {
  const etag = computeEtag(payload);
  reply.header('ETag', etag);
  reply.header('Cache-Control', cacheControl);
  const incoming = request.headers['if-none-match'];
  if (incoming && incoming === etag) {
    reply.code(304).send();
    return true;
  }
  return false;
}
