import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from '../config/index.js';

export function hashApiKey(rawKey: string, pepper = env.apiKeyPepper): string {
  return createHash('sha256').update(`${pepper}${rawKey}`).digest('hex');
}

export function generateApiKey(kind: 'user' | 'admin' | 'pro' = 'user'): string {
  const token = randomBytes(18).toString('hex');
  return `qapi_${kind}_${token}`;
}

export function keyPrefix(rawKey: string): string {
  return rawKey.slice(0, 16);
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
