export function sanitizeText(value: string, max = 2000): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, max);
}

export function parseCsv(value: string | string[] | undefined): string[] {
  if (!value) return [];
  const parts = Array.isArray(value) ? value : value.split(',');
  return [...new Set(parts.map((part) => part.trim().toLowerCase()).filter(Boolean))];
}
