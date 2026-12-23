import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { parse } from "dotenv";
import { beforeAll, describe, expect, it } from "vitest";
import {
  BATTLES_DATA,
  HISTORICAL_DATA,
  PERSONALITIES_DATA,
} from "../src/data/historicalData";
import { mapEntities } from "../src/lib/db/mapEntity";
import type { Database } from "../src/types/database";
import type { Entity } from "../src/types/history";
import { compareEntity } from "./helpers/parity";

const EXPECTED_NEW_IDS = [
  "battle-of-peshawar",
  "battle-of-saragossa",
  "battle-of-ankara",
  "battle-of-las-navas-de-tolosa",
  "fall-of-toledo",
  "battle-of-mohacs",
  "siege-of-jerusalem",
  "battle-of-myriokephalon",
  "battle-of-talikota",
  "battle-of-the-zab",
  "conquest-of-egypt",
  "conquest-of-constantinople",
  "buyid-entry-into-baghdad",
  "indian-rebellion-sepoy-mutiny",
  "battle-of-kili",
];

const ALLOWED: Array<{ id?: string; field: string; reason: string }> = [
  { id: "sindh-umayyad-abbasid", field: "keyBattles[0]",
    reason: "Nested battle merged into the standalone 'Conquest of Sindh (Debal & Alor)' by the seed; canonical name now shown." },
  { id: "almohad", field: "keyBattles[0]",
    reason: "Nested '(Al-Uqab)' label merged into the single Las Navas de Tolosa record; alternate name dropped." },
];



type SourceEntity =
  | (typeof HISTORICAL_DATA)[number]
  | (typeof PERSONALITIES_DATA)[number]
  | (typeof BATTLES_DATA)[number];
type EntityFullRow = Database["public"]["Views"]["entities_full"]["Row"];

const testEnv = parse(readFileSync(resolve(process.cwd(), ".env.test")));
const supabaseUrl = testEnv.VITE_SUPABASE_URL?.trim();
const publishableKey = testEnv.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

if (!supabaseUrl || !publishableKey) {
  throw new Error(
    ".env.test must define VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.",
  );
}

const supabase = createClient<Database>(supabaseUrl, publishableKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const oldEntities: SourceEntity[] = [
  ...HISTORICAL_DATA,
  ...PERSONALITIES_DATA,
  ...BATTLES_DATA,
];
let freshEntities: Entity[] = [];
let mapperErrors: string[] = [];
let oldById = new Map<string, SourceEntity>();
let freshById = new Map<string, Entity>();

function isAllowed(difference: { id: string; field: string }): boolean {
  return ALLOWED.some(
    (entry) =>
      entry.field === difference.field &&
      (entry.id === undefined || entry.id === difference.id),
  );
}

function relationText(value: string | undefined): string {
  return value ?? "";
}

function relationDifferences(): Array<{
  id: string;
  "old precededBy": string;
  "new precededBy": string;
  "old supersededBy": string;
  "new supersededBy": string;
}> {
  const results: Array<{
    id: string;
    "old precededBy": string;
    "new precededBy": string;
    "old supersededBy": string;
    "new supersededBy": string;
  }> = [];

  for (const [id, oldEntity] of oldById) {
    const newEntity = freshById.get(id);
    if (!newEntity) continue;

    const oldPrecededBy = relationText(oldEntity.precededBy);
    const newPrecededBy = relationText(newEntity.precededBy);
    const oldSupersededBy = relationText(oldEntity.supersededBy);
    const newSupersededBy = relationText(newEntity.supersededBy);

    if (
      oldPrecededBy !== newPrecededBy ||
      oldSupersededBy !== newSupersededBy
    ) {
      results.push({
        id,
        "old precededBy": oldPrecededBy,
        "new precededBy": newPrecededBy,
        "old supersededBy": oldSupersededBy,
        "new supersededBy": newSupersededBy,
      });
    }
  }
  return results;
}

function missingOldRelationNames(): Array<{
  id: string;
  field: "precededBy" | "supersededBy";
  oldNamePart: string;
  newText: string;
}> {
  const results: Array<{
    id: string;
    field: "precededBy" | "supersededBy";
    oldNamePart: string;
    newText: string;
  }> = [];

  for (const [id, oldEntity] of oldById) {
    const newEntity = freshById.get(id);
    if (!newEntity) continue;

    for (const field of ["precededBy", "supersededBy"] as const) {
      const newText = relationText(newEntity[field]);
      const oldParts = relationText(oldEntity[field])
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);

      for (const oldNamePart of oldParts) {
        if (!newText.includes(oldNamePart)) {
          results.push({ id, field, oldNamePart, newText });
        }
      }
    }
  }
  return results;
}

describe("database parity with historical static data", () => {
  beforeAll(async () => {
    const { data, error } = await supabase
      .from("entities_full")
      .select("*")
      .order("start_year", { ascending: true })
      .order("name", { ascending: true });

    if (error) {
      throw new Error(`entities_full request failed: ${error.message}`);
    }

    const rows: EntityFullRow[] = data ?? [];
    const mapped = mapEntities(rows);
    mapperErrors = mapped.errors;
    freshEntities = [
      ...mapped.collections.historicalData,
      ...mapped.collections.personalitiesData,
      ...mapped.collections.battlesData,
    ];
    oldById = new Map(
      oldEntities.map((entity) => [entity.id, entity] as const),
    );
    freshById = new Map(
      freshEntities.map((entity) => [entity.id, entity] as const),
    );
  });

  it(
    "maps all database entities without errors",
    () => {
      if (mapperErrors.length > 0) {
        console.error("Mapper errors:", mapperErrors);
      }
      expect(mapperErrors, "Mapper errors from mapEntities").toEqual([]);
    },
    60000,
  );

  it(
    "contains every old entity id in the mapped database",
    () => {
      const missingIds = [...oldById.keys()].filter((id) => !freshById.has(id));
      expect(missingIds, `Missing old ids: ${missingIds.join(", ")}`).toEqual([]);
    },
    60000,
  );

  it(
    "has exactly the expected new entity ids",
    () => {
      const oldIds = new Set(oldById.keys());
      const freshOnlyIds = [...freshById.keys()].filter((id) => !oldIds.has(id));
      expect(freshOnlyIds.sort()).toEqual([...EXPECTED_NEW_IDS].sort());
    },
    60000,
  );

  it(
    "matches comparable fields and reports relation-text differences",
    () => {
      const allDifferences = [...oldById.entries()].flatMap(([id, oldEntity]) => {
        const newEntity = freshById.get(id);
        return newEntity ? compareEntity(oldEntity, newEntity) : [];
      });
      const unexpectedDifferences = allDifferences.filter(
        (difference) => !isAllowed(difference),
      );
      const allowedDifferences = allDifferences.filter(isAllowed);

      const relations = relationDifferences();
      if (relations.length > 0) {
        console.log("PrecededBy/supersededBy text differences (informational):");
        console.table(relations);
      }

      const missingNames = missingOldRelationNames();
      if (missingNames.length > 0) {
        console.log("Old relation names absent from the new relation text (informational):");
        console.table(missingNames);
      }

      const unexpectedIds = [...new Set(
        unexpectedDifferences.map((difference) => difference.id),
      )];
      for (const id of unexpectedIds) {
        console.log(`Unexpected differences for ${id}:`);
        console.table(
          unexpectedDifferences
            .filter((difference) => difference.id === id)
            .map(({ field, oldValue, newValue }) => ({
              field,
              oldValue,
              newValue,
            })),
        );
      }

      const entitiesCompared = [...oldById.keys()].filter((id) =>
        freshById.has(id),
      ).length;
      console.log("Parity summary:", {
        entitiesCompared,
        differencesFound: allDifferences.length,
        differencesAllowed: allowedDifferences.length,
      });

      expect(
        unexpectedDifferences,
        `Unexpected parity differences: ${JSON.stringify(unexpectedDifferences)}`,
      ).toEqual([]);
    },
    60000,
  );
});

describe("parity comparison self-check", () => {
  it("reports a changed ruler end year as one difference", () => {
    const original = HISTORICAL_DATA.find((entity) => entity.rulers?.length);
    if (!original?.rulers?.length) {
      throw new Error("No historical source entity with a ruler was found.");
    }

    const copied = {
      ...original,
      rulers: original.rulers.map((ruler, index) =>
        index === 0 ? { ...ruler, end: ruler.end + 1 } : ruler,
      ),
    };

    expect(compareEntity(original, copied)).toHaveLength(1);
  });
});
