export interface SearchableQuote {
  id: string;
  text: string;
  authorName: string;
}

export interface RankedHit<T extends SearchableQuote> {
  item: T;
  score: number;
  snippet: string;
}

const TOKEN_RE = /[\p{L}\p{N}']+/gu;

export function tokenize(value: string): string[] {
  return (value.toLowerCase().match(TOKEN_RE) ?? []).filter((token) => token.length > 1);
}

export function highlightSnippet(text: string, query: string, radius = 80): string {
  const needle = query.trim();
  if (!needle) return text;
  const lower = text.toLowerCase();
  const idx = lower.indexOf(needle.toLowerCase());
  if (idx >= 0) {
    const start = Math.max(0, idx - radius);
    const end = Math.min(text.length, idx + needle.length + radius);
    const prefix = start > 0 ? '…' : '';
    const suffix = end < text.length ? '…' : '';
    const before = escapeHtml(text.slice(start, idx));
    const match = escapeHtml(text.slice(idx, idx + needle.length));
    const after = escapeHtml(text.slice(idx + needle.length, end));
    return `${prefix}${before}<mark>${match}</mark>${after}${suffix}`;
  }

  const tokens = tokenize(needle);
  let snippet = escapeHtml(text);
  for (const token of tokens) {
    const re = new RegExp(`(${escapeRegExp(token)})`, 'ig');
    snippet = snippet.replace(re, '<mark>$1</mark>');
  }
  if (snippet.length > radius * 2 + 20) {
    const markAt = snippet.toLowerCase().indexOf('<mark>');
    const start = Math.max(0, markAt - radius);
    snippet = `${start > 0 ? '…' : ''}${snippet.slice(start, start + radius * 2 + 40)}${start + radius * 2 + 40 < snippet.length ? '…' : ''}`;
  }
  return snippet;
}

export function rankQuotes<T extends SearchableQuote>(items: T[], query: string): RankedHit<T>[] {
  const phrase = query.trim().toLowerCase();
  const tokens = tokenize(query);
  if (!phrase) return [];

  const hits: RankedHit<T>[] = [];
  for (const item of items) {
    const text = item.text.toLowerCase();
    const author = item.authorName.toLowerCase();
    let score = 0;
    if (text === phrase) score += 100;
    if (text.includes(phrase)) score += 40;
    if (author.includes(phrase)) score += 25;
    for (const token of tokens) {
      if (text.split(/\W+/).includes(token)) score += 8;
      else if (text.includes(token)) score += 4;
      if (author.includes(token)) score += 6;
    }
    if (score > 0) {
      hits.push({ item, score, snippet: highlightSnippet(item.text, query) });
    }
  }

  hits.sort((a, b) => b.score - a.score || a.item.text.localeCompare(b.item.text));
  return hits;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
