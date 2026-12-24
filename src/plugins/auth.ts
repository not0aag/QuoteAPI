import type { FastifyReply, FastifyRequest } from 'fastify';
import { Errors } from '../lib/errors.js';
import { hashApiKey } from '../lib/hash.js';

export function extractApiKey(request: FastifyRequest): string | undefined {
  const header = request.headers['x-api-key'];
  if (typeof header === 'string' && header.trim()) return header.trim();
  const auth = request.headers.authorization;
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return undefined;
}

export async function resolveApiKey(request: FastifyRequest): Promise<void> {
  const raw = extractApiKey(request);
  if (!raw) return;
  const record = await request.server.prisma.apiKey.findUnique({
    where: { keyHash: hashApiKey(raw) },
  });
  if (!record || record.revokedAt) {
    throw Errors.unauthorized('The provided API key is invalid or revoked.');
  }
  request.apiKey = {
    id: record.id,
    name: record.name,
    tier: record.tier,
    scopes: record.scopes
      .split(',')
      .map((scope) => scope.trim())
      .filter(Boolean),
    prefix: record.prefix,
  };
}

export function requireScope(scope: string) {
  return async (request: FastifyRequest, _reply: FastifyReply) => {
    await resolveApiKey(request);
    if (!request.apiKey) throw Errors.unauthorized();
    if (!request.apiKey.scopes.includes(scope) && !request.apiKey.scopes.includes('admin')) {
      throw Errors.forbidden(`API key is missing required scope "${scope}".`);
    }
  };
}
