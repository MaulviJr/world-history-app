import { mapEntities, mapRegions } from "./mapEntity";
import type { EntityCollections } from "./mapEntity";
import type { Database } from "../../types/database";

export type ArchiveData = {
  collections: EntityCollections;
  regions: ReturnType<typeof mapRegions>;
  errors: string[];
  generatedAt?: string;
};

export type ArchiveResult = ArchiveData & {
  source: "live" | "snapshot";
};

type LoadWithFallbackDependencies<T extends object> = {
  fetchLive: () => Promise<T>;
  readCache: () => unknown;
  writeCache: (result: T & { source: "live" }) => void;
  loadSnapshot: () => Promise<(T & { generatedAt?: string }) | null>;
};

export async function loadWithFallback<T extends object>({
  fetchLive,
  readCache,
  writeCache,
  loadSnapshot,
}: LoadWithFallbackDependencies<T>): Promise<
  T & { source: "live" | "snapshot"; generatedAt?: string }
> {
  let result: T;
  try {
    result = await fetchLive();
  } catch (liveError) {
    if (readCache() != null) {
      // Re-throw so TanStack Query retains its initial cached data and marks the refresh as failed.
      throw liveError;
    }

    try {
      const snapshot = await loadSnapshot();
      if (snapshot) {
        // Do not cache a snapshot: that would give old bundled data a fresh local savedAt.
        return { ...snapshot, source: "snapshot" };
      }
    } catch (snapshotError) {
      // Preserve the live error when the bundled snapshot is unavailable or invalid.
      console.warn("Bundled archive snapshot could not be loaded:", snapshotError);
    }
    throw liveError;
  }

  const liveResult = { ...result, source: "live" as const };
  writeCache(liveResult);
  return liveResult;
}

export async function loadSnapshot(): Promise<
  ArchiveData & { generatedAt: string }
> {
  const snapshotModule = await import("../../data/snapshot.json");
  // JSON inference widens enum literals such as status; these rows come from the typed database view.
  const snapshot = snapshotModule.default as {
    generatedAt: string;
    entities: Database["public"]["Views"]["entities_full"]["Row"][];
    regions: Database["public"]["Tables"]["regions"]["Row"][];
  };
  const mappedEntities = mapEntities(snapshot.entities);
  if (mappedEntities.errors.length > 0) {
    console.warn("Snapshot mapping errors:", mappedEntities.errors);
  }

  return {
    collections: mappedEntities.collections,
    regions: mapRegions(snapshot.regions),
    errors: mappedEntities.errors,
    generatedAt: snapshot.generatedAt,
  };
}
