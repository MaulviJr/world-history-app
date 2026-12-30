import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../utils/supabase";
import { mapEntities, mapRegions } from "../lib/db/mapEntity";
import { CACHE_VERSION, readCache, writeCache } from "../lib/db/localCache";
import { loadSnapshot, loadWithFallback } from "../lib/db/loadArchive";
import type { Battle, Personality, Power } from "../types/history";

const TEN_MINUTES = 10 * 60 * 1000;
const EMPTY_POWERS: Power[] = [];
const EMPTY_PERSONALITIES: Personality[] = [];
const EMPTY_BATTLES: Battle[] = [];
type ArchiveRegion = ReturnType<typeof mapRegions>[number];
const EMPTY_REGIONS: ArchiveRegion[] = [];

async function fetchLiveArchive() {
  const signal = AbortSignal.timeout(8_000);
  const [entities, regions] = await Promise.all([
    supabase
      .from("entities_full")
      .select("*")
      .order("start_year")
      .order("name")
      .abortSignal(signal),
    supabase
      .from("regions")
      .select("*")
      .order("sort_order")
      .abortSignal(signal),
  ]);

  if (entities.error) throw entities.error;
  if (regions.error) throw regions.error;

  const mappedEntities = mapEntities(entities.data);
  const mappedRegions = mapRegions(regions.data);
  if (mappedEntities.errors.length) {
    console.warn("Archive mapping errors:", mappedEntities.errors);
  }
  const result = {
    collections: mappedEntities.collections,
    regions: mappedRegions,
    errors: mappedEntities.errors,
  };
  return result;
}

async function loadArchive() {
  return loadWithFallback({
    fetchLive: fetchLiveArchive,
    readCache: () => readCache(),
    writeCache: (result) => writeCache(result),
    loadSnapshot,
  });
}

export function useEntities() {
  const query = useQuery({
    queryKey: ["archive", CACHE_VERSION],
    queryFn: loadArchive,
    // Snapshot data should be revalidated immediately so a live copy can replace it.
    staleTime: (query) =>
      query.state.data?.source === "snapshot" ? 0 : TEN_MINUTES,
    initialData: () => readCache<Awaited<ReturnType<typeof loadArchive>>>()?.data,
    initialDataUpdatedAt: () => readCache()?.savedAt,
  });
  const hasData = query.data !== undefined;
  const collections = useMemo(
    () => ({
      powers: query.data?.collections.historicalData ?? EMPTY_POWERS,
      personalities:
        query.data?.collections.personalitiesData ?? EMPTY_PERSONALITIES,
      battles: query.data?.collections.battlesData ?? EMPTY_BATTLES,
      regions: query.data?.regions ?? EMPTY_REGIONS,
    }),
    [query.data],
  );

  return {
    ...collections,
    isLoading: query.isLoading,
    isError: query.isError && !hasData,
    refreshFailed: query.isError && hasData,
    isFetching: query.isFetching,
    error: query.error,
    refetch: query.refetch,
    source: query.data?.source,
    generatedAt: query.data?.generatedAt,
  };
}