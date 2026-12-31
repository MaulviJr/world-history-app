// src/lib/urlState.ts
export function parseYear(raw: string | null, min: number, max: number): number | null {
  if (raw === null) return null;
  const trimmed = raw.trim();
  if (!/^-?\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  return Math.min(Math.max(num, min), max);
}

export function parseEntitySlug(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const pattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  if (!pattern.test(trimmed)) return null;
  return trimmed;
}