import type { Database } from "../../types/database";
import type {
  Battle,
  Entity,
  Personality,
  Power,
} from "../../types/history";

type EntityFullRow = Database["public"]["Views"]["entities_full"]["Row"];
type RegionRow = Database["public"]["Tables"]["regions"]["Row"];
type EraRow = Database["public"]["Tables"]["eras"]["Row"];
type JsonRecord = Record<string, unknown>;

export const DETAILS_PENDING = "Details pending";

export interface EntityCollections {
  historicalData: Power[];
  personalitiesData: Personality[];
  battlesData: Battle[];
}

export interface EntityMappingResult {
  collections: EntityCollections;
  errors: string[];
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredRecord(value: unknown, field: string, entityId: string): JsonRecord {
  if (!isRecord(value)) {
    throw new Error(`Entity ${entityId} has invalid ${field} data.`);
  }
  return value;
}

function records(value: unknown, field: string, entityId: string): JsonRecord[] {
  if (value == null) return [];
  if (!Array.isArray(value)) {
    throw new Error(`Entity ${entityId} has invalid ${field} data.`);
  }
  return value.map((item, index) =>
    requiredRecord(item, `${field}[${index}]`, entityId),
  );
}

function requiredString(value: unknown, field: string, entityId: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`Entity ${entityId} is missing ${field}.`);
  }
  return value;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

function stringOrFallback(
  value: unknown,
  fallback: string,
  field: string,
  entityId: string,
): string {
  if (value == null) return fallback;
  if (typeof value !== "string") {
    throw new Error(`Entity ${entityId} has invalid ${field} data.`);
  }
  return value;
}

function requiredNumber(value: unknown, field: string, entityId: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Entity ${entityId} is missing a valid ${field}.`);
  }
  return value;
}

function optionalNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function relationNames(
  value: unknown,
  field: string,
  entityId: string,
  nameField: "name" | "target_name",
): string | undefined {
  const names = records(value, field, entityId)
    .filter((relation) => relation.type === "succeeded_by")
    .map((relation) =>
      optionalString(relation[nameField]) ??
      (nameField === "target_name" ? optionalString(relation.to_label) : undefined),
    )
    .filter((name): name is string => name !== undefined);
  const sortedNames = [...new Set(names)].sort((left, right) =>
    left.localeCompare(right),
  );
  return sortedNames.length > 0 ? sortedNames.join(", ") : undefined;
}

function mapKeyBattles(value: unknown, entityId: string) {
  return records(value, "key_battles", entityId).map((battle, index) => ({
    name: requiredString(battle.name, `key_battles[${index}].name`, entityId),
    year: requiredNumber(battle.year, `key_battles[${index}].year`, entityId),
    impact: requiredString(
      battle.impact,
      `key_battles[${index}].impact`,
      entityId,
    ),
  }));
}

function mapRulers(value: unknown, entityId: string) {
  return records(value, "reigns", entityId).map((ruler, index) => ({
    name: requiredString(ruler.name, `reigns[${index}].name`, entityId),
    start: requiredNumber(
      ruler.start_year,
      `reigns[${index}].start_year`,
      entityId,
    ),
    end: requiredNumber(ruler.end_year, `reigns[${index}].end_year`, entityId),
    phase: requiredString(ruler.phase, `reigns[${index}].phase`, entityId),
  }));
}

function mappedRegions(
  row: EntityFullRow,
  entityId: string,
  allowUnassigned: boolean,
) {
  const regions = records(row.regions, "regions", entityId);
  const primary =
    regions.find((region) => region.is_primary === true) ?? regions[0];
  if (!primary) {
    if (allowUnassigned) {
      return {
        region: "Unassigned",
        subArea: "",
        regions: [],
        hasNoRegions: true,
      };
    }
    throw new Error(`Entity ${entityId} has no associated region.`);
  }

  return {
    region: requiredString(primary.title, "primary region title", entityId),
    subArea: optionalString(primary.sub_area) ?? "",
    regions: regions
      .map((region) => optionalString(region.title))
      .filter((title): title is string => title !== undefined),
    hasNoRegions: false,
  };
}

function isPersonalityType(type: string): type is Personality["type"] {
  return (
    type === "prophet" ||
    type === "ruler" ||
    type === "sufi" ||
    type === "jurist" ||
    type === "hadith"
  );
}

export function mapEntity(row: EntityFullRow): Entity {
  const entityId = optionalString(row.slug) ?? optionalString(row.id) ?? "unknown";
  const id = requiredString(row.slug ?? row.id, "slug or id", entityId);
  const name = requiredString(row.name, "name", id);
  const type = requiredString(row.type, "type", id);
  const { region, subArea, regions } = mappedRegions(
    row,
    id,
    type === "battle",
  );
  const start = optionalNumber(row.start_year);
  const end = optionalNumber(row.end_year);
  const summary = requiredString(row.summary, "summary", id);
  const significance = optionalString(row.significance);
  const precededBy = relationNames(row.preceded_by, "preceded_by", id, "name");
  const supersededBy = relationNames(
    row.outgoing_relations,
    "outgoing_relations",
    id,
    "target_name",
  );
  const geopoliticalNotes = optionalString(row.geopolitical_notes);
  const keyBattles = mapKeyBattles(row.key_battles, id);
  const rulers = mapRulers(row.reigns, id);
  const sharedFields = {
    ...(significance ? { significance } : {}),
    ...(precededBy ? { precededBy } : {}),
    ...(supersededBy ? { supersededBy } : {}),
    ...(geopoliticalNotes ? { geopoliticalNotes } : {}),
    ...(keyBattles.length > 0 ? { keyBattles } : {}),
    ...(rulers.length > 0 ? { rulers } : {}),
  };

  if (type === "power") {
    return {
      id,
      name,
      type,
      region,
      regions,
      subArea,
      start: requiredNumber(start, "start_year", id),
      end: requiredNumber(end, "end_year", id),
      pinnacleStart: optionalNumber(row.pinnacle_start),
      pinnacleEnd: optionalNumber(row.pinnacle_end),
      desc: summary,
      ...sharedFields,
    };
  }

  if (type === "battle") {
    const battle = requiredRecord(row.battle, "battle", id);

    return {
      id,
      name,
      type,
      year: requiredNumber(battle.battle_year, "battle.battle_year", id),
      region,
      ...(start !== undefined ? { start } : {}),
      ...(end !== undefined ? { end } : {}),
      context: stringOrFallback(battle.context, summary, "battle.context", id),
      belligerents: stringOrFallback(
        battle.belligerents,
        DETAILS_PENDING,
        "battle.belligerents",
        id,
      ),
      leaders: stringOrFallback(
        battle.leaders,
        DETAILS_PENDING,
        "battle.leaders",
        id,
      ),
      outcome: stringOrFallback(
        battle.outcome,
        DETAILS_PENDING,
        "battle.outcome",
        id,
      ),
      significance: stringOrFallback(
        row.significance,
        stringOrFallback(
          battle.significance,
          DETAILS_PENDING,
          "battle.significance",
          id,
        ),
        "significance",
        id,
      ),
      ...(subArea ? { subArea } : {}),
      ...sharedFields,
    };
  }

  if (!isPersonalityType(type)) {
    throw new Error(`Entity ${id} has unsupported type "${type}".`);
  }

  return {
    id,
    name,
    type,
    region,
    subArea,
    start: requiredNumber(start, "start_year", id),
    end: requiredNumber(end, "end_year", id),
    desc: summary,
    ...sharedFields,
  };
}

export function mapEntities(rows: EntityFullRow[]): EntityMappingResult {
  const collections: EntityCollections = {
    historicalData: [],
    personalitiesData: [],
    battlesData: [],
  };
  const errors: string[] = [];

  for (const row of rows) {
    const entityId = optionalString(row.slug) ?? optionalString(row.id) ?? "unknown";
    try {
      const entity = mapEntity(row);
      if (entity.type === "power") {
        collections.historicalData.push(entity);
      } else if (entity.type === "battle") {
        collections.battlesData.push(entity);
        if (row.regions == null || (Array.isArray(row.regions) && row.regions.length === 0)) {
          errors.push(
            `Warning: Battle entity ${entityId} has no region; mapped as "Unassigned".`,
          );
        }
      } else {
        collections.personalitiesData.push(entity);
      }
    } catch (error) {
      errors.push(
        error instanceof Error
          ? error.message
          : `Entity ${entityId} could not be mapped: ${String(error)}`,
      );
    }
  }

  return { collections, errors };
}

export function mapRegions(
  rows: Array<{ title: RegionRow["title"]; description: string | null }>,
) {
  return rows.map((region) => ({
    title: region.title,
    desc: region.description ?? "",
  }));
}

export function mapEras(rows: EraRow[]) {
  return rows.map((era) => ({
    label: era.label,
    year: era.year,
  }));
}