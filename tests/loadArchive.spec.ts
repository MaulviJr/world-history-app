import { describe, expect, it, vi } from "vitest";
import { loadWithFallback } from "../src/lib/db/loadArchive";

const liveData = { records: ["fresh"] };
const snapshotData = {
  records: ["bundled"],
  generatedAt: "2026-12-29T10:54:02.182Z",
};

describe("loadWithFallback", () => {
  it("returns live data and writes it to cache once", async () => {
    const writeCache = vi.fn();

    await expect(
      loadWithFallback({
        fetchLive: async () => liveData,
        readCache: () => null,
        writeCache,
        loadSnapshot: async () => snapshotData,
      }),
    ).resolves.toEqual({ ...liveData, source: "live" });

    expect(writeCache).toHaveBeenCalledTimes(1);
  });

  it("rethrows the live error when a saved copy exists", async () => {
    const liveError = new Error("Live request failed");
    const writeCache = vi.fn();
    const loadSnapshot = vi.fn(async () => snapshotData);

    await expect(
      loadWithFallback({
        fetchLive: async () => {
          throw liveError;
        },
        readCache: () => ({ savedAt: 123 }),
        writeCache,
        loadSnapshot,
      }),
    ).rejects.toBe(liveError);

    expect(loadSnapshot).not.toHaveBeenCalled();
    expect(writeCache).not.toHaveBeenCalled();
  });

  it("returns the snapshot when live fails and no saved copy exists", async () => {
    const writeCache = vi.fn();

    await expect(
      loadWithFallback({
        fetchLive: async () => {
          throw new Error("Live request failed");
        },
        readCache: () => null,
        writeCache,
        loadSnapshot: async () => snapshotData,
      }),
    ).resolves.toEqual({ ...snapshotData, source: "snapshot" });

    expect(writeCache).not.toHaveBeenCalled();
  });

  it("treats an undefined cache read as no saved copy", async () => {
    const writeCache = vi.fn();

    await expect(
      loadWithFallback({
        fetchLive: async () => {
          throw new Error("Live request failed");
        },
        readCache: () => undefined,
        writeCache,
        loadSnapshot: async () => snapshotData,
      }),
    ).resolves.toEqual({ ...snapshotData, source: "snapshot" });

    expect(writeCache).not.toHaveBeenCalled();
  });

  it("rethrows the live error when the snapshot loader returns null", async () => {
    const liveError = new Error("Live request failed");
    const writeCache = vi.fn();

    await expect(
      loadWithFallback({
        fetchLive: async () => {
          throw liveError;
        },
        readCache: () => null,
        writeCache,
        loadSnapshot: async () => null,
      }),
    ).rejects.toBe(liveError);

    expect(writeCache).not.toHaveBeenCalled();
  });

  it("rethrows the live error when the snapshot loader throws", async () => {
    const liveError = new Error("Live request failed");
    const writeCache = vi.fn();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      await expect(
        loadWithFallback({
          fetchLive: async () => {
            throw liveError;
          },
          readCache: () => null,
          writeCache,
          loadSnapshot: async () => {
            throw new Error("Snapshot unavailable");
          },
        }),
      ).rejects.toBe(liveError);
    } finally {
      warn.mockRestore();
    }

    expect(writeCache).not.toHaveBeenCalled();
  });
});
