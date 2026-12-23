import { describe, expect, it } from "vitest";
import { CACHE_VERSION, readCache, writeCache } from "../src/lib/db/localCache";

const CACHE_KEY = "history-archive-cache";

class FakeStorage implements Storage {
  private readonly values = new Map<string, string>();

  get length() {
    return this.values.size;
  }

  clear(): void {
    this.values.clear();
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.values.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

describe("local archive cache", () => {
  it("writes and reads data with a numeric savedAt", () => {
    const storage = new FakeStorage();
    const data = { powers: ["Abbasids"] };

    writeCache(data, storage);

    expect(readCache<typeof data>(storage)).toEqual({
      version: CACHE_VERSION,
      savedAt: expect.any(Number),
      data,
    });
  });

  it("returns null for an entry with a different version", () => {
    const storage = new FakeStorage();
    storage.setItem(
      CACHE_KEY,
      JSON.stringify({ version: CACHE_VERSION + 1, savedAt: 123, data: {} }),
    );

    expect(readCache(storage)).toBeNull();
  });

  it("returns null for corrupt JSON without throwing", () => {
    const storage = new FakeStorage();
    storage.setItem(CACHE_KEY, "{");

    expect(() => readCache(storage)).not.toThrow();
    expect(readCache(storage)).toBeNull();
  });

  it("does not throw when storage setItem fails", () => {
    const storage = new FakeStorage();
    storage.setItem = () => {
      throw new Error("storage unavailable");
    };

    expect(() => writeCache({ value: 1 }, storage)).not.toThrow();
  });

  it("returns null without throwing when storage getItem fails", () => {
    const storage = new FakeStorage();
    storage.getItem = () => {
      throw new Error("storage unavailable");
    };

    expect(() => readCache(storage)).not.toThrow();
    expect(readCache(storage)).toBeNull();
  });

  it("returns null when the entry is missing", () => {
    expect(readCache(new FakeStorage())).toBeNull();
  });
});
