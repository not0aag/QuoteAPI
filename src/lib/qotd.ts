import { createHash } from 'node:crypto';

export function utcDateStamp(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function pickQuoteOfTheDay<T>(items: T[], dateStamp: string): T {
  if (items.length === 0) {
    throw new Error('Cannot pick a quote of the day from an empty catalog.');
  }
  const digest = createHash('sha256').update(`quoteapi:qotd:${dateStamp}`).digest();
  const index = digest.readUInt32BE(0) % items.length;
  return items[index] as T;
}
