import { useEffect } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { parseEntitySlug } from "../lib/urlState";
import type { Battle, Entity, Personality, Power } from "../types/history";

interface EntityCollections {
  powers: Power[];
  personalities: Personality[];
  battles: Battle[];
  isLoading: boolean;
  isError: boolean;
}

export function useSelectedEntity({
  powers,
  personalities,
  battles,
  isLoading,
  isError,
}: EntityCollections): [Entity | null, (entity: Entity | null) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const rawSlug = searchParams.get("entity");
  const slug = parseEntitySlug(rawSlug);
  const selectedEntity =
    !isLoading && !isError && slug
      ? powers.find((entity) => entity.id === slug) ??
        personalities.find((entity) => entity.id === slug) ??
        battles.find((entity) => entity.id === slug) ??
        null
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
      if (location.state?.openedFromApp) {
        navigate(-1);
        return;
      }

      const next = new URLSearchParams(searchParams);
      next.delete("entity");
      setSearchParams(next, { replace: true, state: location.state });
      return;
    }

    const next = new URLSearchParams(searchParams);
    next.set("entity", entity.id);
    setSearchParams(next, {
      replace: false,
      state: { openedFromApp: true },
    });
  };

  return [selectedEntity, setSelectedEntity];
}
