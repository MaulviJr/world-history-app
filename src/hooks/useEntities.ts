import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../utils/supabase";
import { mapEntities, mapRegions } from "../lib/db/mapEntity";
import { CACHE_VERSION, readCache, writeCache } from "../lib/db/localCache";
import type { Battle, Personality, Power } from "../types/history";

const TEN_MINUTES = 10 * 60 * 1000;
const EMPTY_POWERS: Power[] = [];
const EMPTY_PERSONALITIES: Personality[] = [];
const EMPTY_BATTLES: Battle[] = [];
type ArchiveRegion = ReturnType<typeof mapRegions>[number];
const EMPTY_REGIONS: ArchiveRegion[] = [];

async function loadArchive() {
  const [entities, regions] = await Promise.all([
    supabase.from("entities_full").select("*").order("start_year").order("name"),
    supabase.from("regions").select("*").order("sort_order"),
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

  writeCache(result);

  return result;
}

export function useEntities() {
  const query = useQuery({
    queryKey: ["archive", CACHE_VERSION],
    queryFn: loadArchive,
    staleTime: TEN_MINUTES,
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
  };
}