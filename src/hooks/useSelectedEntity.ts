import { useEffect } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { DEFAULT_YEAR, MAX_YEAR, MIN_YEAR } from "../config/timeline";
import { parseEntitySlug, parseYear } from "../lib/urlState";
import type { Battle, Entity, Personality, Power } from "../types/history";

interface EntityCollections {
  powers: Power[];
  personalities: Personality[];
  battles: Battle[];
  isLoading: boolean;
  isError: boolean;
  currentYear: number;
}

type EntityCollectionData = Pick<
  EntityCollections,
  "powers" | "personalities" | "battles"
>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function decideClose(
  state: unknown,
  currentYear: number,
): "back" | "replace" {
  if (
    !Number.isFinite(currentYear) ||
    !isRecord(state) ||
    state.openedFromApp !== true
  ) {
    return "replace";
  }
  const yearAtOpen =
    typeof state.yearAtOpen === "string" ? state.yearAtOpen : null;
  return (parseYear(yearAtOpen, MIN_YEAR, MAX_YEAR) ?? DEFAULT_YEAR) ===
    currentYear
    ? "back"
    : "replace";
}

export function buildCloseParams(
  searchParams: URLSearchParams,
  currentYear: number,
  decision: "back" | "replace",
): URLSearchParams {
  const next = new URLSearchParams(searchParams);
  if (decision === "replace") {
    next.delete("entity");
    if (Number.isFinite(currentYear)) {
      next.set("year", String(currentYear));
    }
  }
  return next;
}

export function resolveEntityFromSlug(
  slug: string | null,
  { powers, personalities, battles }: EntityCollectionData,
): Entity | null {
  if (slug === null) return null;
  return (
    powers.find((entity) => entity.id === slug) ??
    personalities.find((entity) => entity.id === slug) ??
    battles.find((entity) => entity.id === slug) ??
    null
  );
}

export function useSelectedEntity({
  powers,
  personalities,
  battles,
  isLoading,
  isError,
  currentYear,
}: EntityCollections): [Entity | null, (entity: Entity | null) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const rawSlug = searchParams.get("entity");
  const slug = parseEntitySlug(rawSlug);
  const selectedEntity =
    !isLoading && !isError
      ? resolveEntityFromSlug(slug, { powers, personalities, battles })
      : null;

  useEffect(() => {
    if (isLoading || isError || rawSlug === null) return;
    if (slug && selectedEntity) return;

    const next = new URLSearchParams(searchParams);
    next.delete("entity");
    setSearchParams(next, { replace: true, state: location.state });
  }, [
    isLoading,
    isError,
    rawSlug,
    searchParams,
    selectedEntity,
    setSearchParams,
    slug,
    location.state,
  ]);

  const setSelectedEntity = (entity: Entity | null) => {
    if (entity === null) {
      if (decideClose(location.state, currentYear) === "back") {
        navigate(-1);
        return;
      }

      const next = buildCloseParams(searchParams, currentYear, "replace");
      setSearchParams(next, { replace: true, state: location.state });
      return;
    }

    const replacingOpenEntity = selectedEntity !== null;
    const next = new URLSearchParams(searchParams);
    next.set("entity", entity.id);
    setSearchParams(next, {
      replace: replacingOpenEntity,
      state: replacingOpenEntity
        ? location.state
        : {
            openedFromApp: true,
            yearAtOpen: searchParams.get("year"),
          },
    });
  };

  return [selectedEntity, setSelectedEntity];
}
