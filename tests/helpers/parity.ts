import type { Entity, KeyBattle, Ruler } from "../../src/types/history";

type ComparableEntity = Pick<Entity, "id" | "name"> & {
  start?: number;
  end?: number;
  region?: string;
  subArea?: string;
  desc?: string;
  significance?: string;
  geopoliticalNotes?: string;
  pinnacleStart?: number;
  pinnacleEnd?: number;
  regions?: string[];
  rulers?: Ruler[];
  keyBattles?: KeyBattle[];
  year?: number;
  context?: string;
  belligerents?: string;
  leaders?: string;
  outcome?: string;
};

export interface EntityDifference {
  id: string;
  field: string;
  oldValue: unknown;
  newValue: unknown;
}

function blank(value: unknown): unknown {
  return value == null || value === "" ? null : value;
}

function equal(left: unknown, right: unknown): boolean {
  return JSON.stringify(blank(left)) === JSON.stringify(blank(right));
}

function compareScalar(
  differences: EntityDifference[],
  id: string,
  field: string,
  oldValue: unknown,
  newValue: unknown,
): void {
  if (!equal(oldValue, newValue)) {
    differences.push({ id, field, oldValue, newValue });
  }
}

export function compareEntity(
  old: ComparableEntity,
  fresh: ComparableEntity,
): EntityDifference[] {
  const differences: EntityDifference[] = [];

  for (const field of [
    "name",
    "start",
    "end",
    "region",
    "subArea",
    "desc",
    "significance",
    "geopoliticalNotes",
    "pinnacleStart",
    "pinnacleEnd",
    "year",
    "context",
    "belligerents",
    "leaders",
    "outcome",
  ] as const) {
    if (
      (field === "start" || field === "end") &&
      (old.context !== undefined || fresh.context !== undefined)
    ) {
      continue;
    }
    compareScalar(differences, old.id, field, old[field], fresh[field]);
  }

  const oldRegions = [...(old.regions ?? [])].sort();
  const newRegions = [...(fresh.regions ?? [])].sort();
  compareScalar(differences, old.id, "regions", oldRegions, newRegions);

  const oldRulers = (old.rulers ?? []).map(({ name, start, end, phase }) => [
    name,
    start,
    end,
    phase,
  ]);
  const newRulers = (fresh.rulers ?? []).map(({ name, start, end, phase }) => [
    name,
    start,
    end,
    phase,
  ]);
  compareTuples(differences, old.id, "rulers", oldRulers, newRulers);

  const oldKeyBattles = (old.keyBattles ?? []).map(({ name, year, impact }) => [
    name,
    year,
    impact,
  ]);
  const newKeyBattles = (fresh.keyBattles ?? []).map(
    ({ name, year, impact }) => [name, year, impact],
  );
  compareTuples(differences, old.id, "keyBattles", oldKeyBattles, newKeyBattles);

  return differences;
}

function compareTuples(
  differences: EntityDifference[],
  id: string,
  field: string,
  oldValues: unknown[][],
  newValues: unknown[][],
): void {
  compareScalar(differences, id, `${field}.length`, oldValues.length, newValues.length);

  for (let index = 0; index < Math.max(oldValues.length, newValues.length); index += 1) {
    compareScalar(
      differences,
      id,
      `${field}[${index}]`,
      oldValues[index],
      newValues[index],
    );
  }
}
