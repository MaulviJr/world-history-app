const CACHE_KEY = "history-archive-cache";
export const CACHE_VERSION = 1;   // bump when the mapper's output shape changes

type Stored<T> = { version: number; savedAt: number; data: T };

export function readCache<T>(storage?: Storage): Stored<T> | null {
  try {
    const s = storage ?? localStorage;
    const item = s.getItem(CACHE_KEY);
    if (!item) return null;

    const parsed = JSON.parse(item);
    if (parsed.version !== CACHE_VERSION) return null;

    return parsed as Stored<T>;
  } catch { return null; }
}

export function writeCache<T>(data: T, storage?: Storage): void {
  try {
    const s = storage ?? localStorage;
    s.setItem(CACHE_KEY, JSON.stringify({ version: CACHE_VERSION, savedAt: Date.now(), data }));
  } catch { /* storage full or blocked: ignore, the cache is only a convenience */ }
}