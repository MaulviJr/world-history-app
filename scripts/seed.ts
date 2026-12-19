import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { parse as parseEnv } from "dotenv";
import {
  BATTLES_DATA,
  ERAS,
  HISTORICAL_DATA,
  PERSONALITIES_DATA,
  REGIONS,
} from "../src/data/historicalData.ts";
import type {
  Battle,
  Empire,
  KeyBattle,
  Personality,
  Ruler,
} from "../src/types/history.ts";

type SourceRecord = Empire | Personality | Battle;
type EntityRow = {
  slug: string;
  type: string;
  name: string;
  start_year: number | null;
  end_year: number | null;
  pinnacle_start: number | null;
  pinnacle_end: number | null;
  summary: string;
  significance: string | null;
  geopolitical_notes: string | null;
  status: "draft" | "published";
};
type EntityPlan = {
  row: EntityRow;
  sourceId: string | null;
  stub: boolean;
};
type EntityRegionPlan = {
  entitySlug: string;
  regionSlug: string;
  is_primary: boolean;
  sub_area: string | null;
};
type ReignPlan = {
  entitySlug: string;
  name: string;
  start_year: number;
  end_year: number;
  phase: string;
  sort_order: number;
};
type BattlePlan = {
  battleSlug: string;
  battle_year: number;
  context: string | null;
  belligerents: string | null;
  leaders: string | null;
  outcome: string | null;
  significance: string | null;
};
type EntityBattlePlan = {
  entitySlug: string;
  battleSlug: string;
  impact: string;
  sort_order: number;
};
type RelationPlan = {
  fromSlug: string | null;
  fromLabel: string | null;
  toSlug: string | null;
  toLabel: string | null;
  type: "succeeded_by";
  note: null;
  sourceEntity: string;
  sourceField: "precededBy" | "supersededBy";
  sourceLabel: string;
};
type RelationAliasTarget = string | { label: string };
type FuzzyBattleMerge = {
  sourceName: string;
  sourceYear: number;
  matchedName: string;
  matchedYear: number;
  score: number;
  target: "standalone" | "nested_stub";
};
type SeedPlan = {
  regions: Array<{
    slug: string;
    title: string;
    description: string;
    sort_order: number;
  }>;
  eras: Array<{ label: string; year: number; sort_order: number }>;
  entities: EntityPlan[];
  entityRegions: EntityRegionPlan[];
  reigns: ReignPlan[];
  battles: BattlePlan[];
  entityBattles: EntityBattlePlan[];
  relations: RelationPlan[];
  duplicateEdgesRemoved: number;
  duplicateKeyBattleAssociationsRemoved: number;
  battlesMerged: number;
  nestedBattlesUnmatched: number;
  unresolvedRelations: Array<{ entity: string; field: string; label: string }>;
  fuzzyBattleMerges: FuzzyBattleMerge[];
  stubBattlesPublished: Array<{ slug: string; name: string; year: number }>;
  relationCountsBeforeAliases: { resolved: number; unresolved: number };
  relationCountsAfterAliases: { resolved: number; unresolved: number };
};
type TableStats = {
  planned: number;
  inserted: number;
  updated: number;
  deleted: number;
  failed: number;
};
type SeedReport = {
  mode: "dry-run" | "seed";
  tables: Record<string, TableStats>;
  battlesMerged: number;
  nestedBattlesMatched: number;
  nestedBattlesUnmatched: number;
  duplicateKeyBattleAssociationsRemoved: number;
  stubBattlesPublished: Array<{ slug: string; name: string; year: number }>;
  fuzzyBattleMerges: FuzzyBattleMerge[];
  relationAliasDraft: Record<string, RelationAliasTarget[]>;
  ambiguousAliasLabels: string[];
  relations: {
    resolved: number;
    unresolved: Array<{ entity: string; field: string; label: string }>;
    duplicateEdgesRemoved: number;
    beforeAliases: { resolved: number; unresolved: number };
    afterAliases: { resolved: number; unresolved: number };
  };
  mojibakeFindings: Array<{ path: string; text: string }>;
  validationFailures: string[];
  blockers: string[];
};

const TABLE_NAMES = [
  "regions",
  "eras",
  "entities",
  "entity_regions",
  "entity_relations",
  "reigns",
  "battles",
  "battle_participants",
  "entity_battles",
  "sources",
  "entity_sources",
  "profiles",
  "revisions",
  "suggestions",
  "entity_chunks",
  "ai_chronicles",
  "chat_sessions",
  "chat_messages",
  "ai_usage",
];
const PLACEHOLDER_SUMMARY =
  "Imported from a key battle reference; details pending.";
const BATCH_SIZE = 100;
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
// The seed uses dynamic table names before generated database types exist.
type SeedClient = SupabaseClient<any, "public">;

function emptyStats(): TableStats {
  return { planned: 0, inserted: 0, updated: 0, deleted: 0, failed: 0 };
}

function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeName(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function normalizeBattleKey(name: string, year: number): string {
  return `${normalizeName(name)}\u0000${year}`;
}

function similarityScore(left: string, right: string): number {
  const a = normalizeName(left);
  const b = normalizeName(right);
  if (a === b) return 1;
  const previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let row = 1; row <= a.length; row += 1) {
    let diagonal = previous[0];
    previous[0] = row;
    for (let column = 1; column <= b.length; column += 1) {
      const above = previous[column];
      previous[column] = Math.min(
        previous[column] + 1,
        previous[column - 1] + 1,
        diagonal + (a[row - 1] === b[column - 1] ? 0 : 1),
      );
      diagonal = above;
    }
  }
  return 1 - previous[b.length] / Math.max(a.length, b.length, 1);
}

function splitIntoBatches<T>(items: T[], size = BATCH_SIZE): T[][] {
  const batches: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    batches.push(items.slice(index, index + size));
  }
  return batches;
}

function errorText(error: unknown): string {
  if (typeof error === "object" && error !== null && "message" in error) {
    return String(error.message);
  }
  return String(error);
}

function recordRows(data: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(data)) return [];
  return data.filter(
    (row): row is Record<string, unknown> =>
      typeof row === "object" && row !== null,
  );
}

function addFailure(report: SeedReport, message: string, table?: string): void {
  report.validationFailures.push(message);
  if (table) report.tables[table].failed += 1;
  console.error(`ERROR: ${message}`);
}

function findMojibake(value: unknown): Array<{ path: string; text: string }> {
  const findings: Array<{ path: string; text: string }> = [];
  const visited = new Set<object>();

  function visit(current: unknown, path: string): void {
    if (typeof current === "string") {
      if (/[ÃÄÅÂ]|â€/u.test(current)) {
        findings.push({ path, text: current });
      }
      return;
    }
    if (typeof current !== "object" || current === null || visited.has(current)) {
      return;
    }

    visited.add(current);
    if (Array.isArray(current)) {
      current.forEach((item, index) => visit(item, `${path}[${index}]`));
      return;
    }

    for (const [key, item] of Object.entries(current)) {
      visit(item, `${path}.${key}`);
    }
  }

  visit(
    {
      HISTORICAL_DATA,
      PERSONALITIES_DATA,
      BATTLES_DATA,
      REGIONS,
      ERAS,
    },
    "historicalData",
  );
  return findings;
}

function collectSourceRecords(): Array<{
  record: SourceRecord;
  collection: string;
  type: string;
}> {
  return [
    ...HISTORICAL_DATA.map((record) => ({
      record,
      collection: "HISTORICAL_DATA",
      type: "power",
    })),
    ...PERSONALITIES_DATA.map((record) => ({
      record,
      collection: "PERSONALITIES_DATA",
      type: record.type,
    })),
    ...BATTLES_DATA.map((record) => ({
      record,
      collection: "BATTLES_DATA",
      type: "battle",
    })),
  ];
}

function buildPlan(
  report: SeedReport,
  relationAliases: Record<string, RelationAliasTarget[]>,
): SeedPlan {
  const plan: SeedPlan = {
    regions: REGIONS.map((region, index) => ({
      slug: slugify(region.title),
      title: region.title,
      description: region.desc,
      sort_order: index,
    })),
    eras: ERAS.map((era, index) => ({
      label: era.label,
      year: era.year,
      sort_order: index,
    })),
    entities: [],
    entityRegions: [],
    reigns: [],
    battles: [],
    entityBattles: [],
    relations: [],
    duplicateEdgesRemoved: 0,
    duplicateKeyBattleAssociationsRemoved: 0,
    battlesMerged: 0,
    nestedBattlesUnmatched: 0,
    unresolvedRelations: [],
    fuzzyBattleMerges: [],
    stubBattlesPublished: [],
    relationCountsBeforeAliases: { resolved: 0, unresolved: 0 },
    relationCountsAfterAliases: { resolved: 0, unresolved: 0 },
  };

  const sourceRecords = collectSourceRecords();
  for (const region of plan.regions) {
    if (!SLUG_PATTERN.test(region.slug)) {
      const message = `Invalid region slug "${region.slug}"; expected ^[a-z0-9]+(-[a-z0-9]+)*$.`;
      addFailure(report, message, "regions");
      report.blockers.push(message);
    }
  }
  const sourceEntityById = new Map<string, string>();
  const sourceSlugOwners = new Map<string, string>();
  const usedSlugs = new Map<string, string>();
  const sourceEntries: Array<{
    record: SourceRecord;
    slug: string;
    type: string;
  }> = [];

  function addEntity(
    row: EntityRow,
    sourceId: string | null,
    stub = false,
  ): string | null {
    if (!SLUG_PATTERN.test(row.slug)) {
      const message = `Invalid slug "${row.slug}" for "${row.name}"; expected ^[a-z0-9]+(-[a-z0-9]+)*$.`;
      addFailure(report, message, "entities");
      report.blockers.push(message);
      return null;
    }
    const owner = usedSlugs.get(row.slug);
    if (owner) {
      addFailure(
        report,
        `Slug collision "${row.slug}" between ${owner} and ${row.name}; record skipped.`,
        "entities",
      );
      return null;
    }
    usedSlugs.set(row.slug, row.name);
    plan.entities.push({ row, sourceId, stub });
    return row.slug;
  }

  for (const { record, collection, type } of sourceRecords) {
    const sourceId = typeof record.id === "string" ? record.id.trim() : "";
    const slug = sourceId || slugify(record.name);
    if (!slug) {
      addFailure(
        report,
        `${collection} record "${record.name}" has no usable slug; record skipped.`,
        "entities",
      );
      continue;
    }
    if (!SLUG_PATTERN.test(slug)) {
      const message = `${collection} record "${record.name}" has invalid slug "${slug}"; expected ^[a-z0-9]+(-[a-z0-9]+)*$.`;
      addFailure(report, message, "entities");
      report.blockers.push(message);
      continue;
    }

    const year = "year" in record ? record.year : undefined;
    const startYear = record.start ?? year ?? null;
    const endYear = record.end ?? year ?? null;
    const context = "context" in record ? record.context : null;
    const summary = record.desc ?? context;
    let invalid = false;

    if (startYear === null || endYear === null) {
      addFailure(
        report,
        `${collection} record "${record.name}" is missing a start or end year.`,
        "entities",
      );
      invalid = true;
    } else if (startYear > endYear) {
      addFailure(
        report,
        `${collection} record "${record.name}" has start year ${startYear} after end year ${endYear}.`,
        "entities",
      );
      invalid = true;
    }

    const pinnacleStart =
      "pinnacleStart" in record ? record.pinnacleStart ?? null : null;
    const pinnacleEnd =
      "pinnacleEnd" in record ? record.pinnacleEnd ?? null : null;
    if (
      pinnacleStart !== null &&
      (startYear === null || endYear === null ||
        pinnacleStart < startYear ||
        pinnacleStart > endYear)
    ) {
      addFailure(
        report,
        `${collection} record "${record.name}" has pinnacleStart ${pinnacleStart} outside its lifespan.`,
        "entities",
      );
      invalid = true;
    }
    if (
      pinnacleEnd !== null &&
      (startYear === null || endYear === null ||
        pinnacleEnd < startYear ||
        pinnacleEnd > endYear)
    ) {
      addFailure(
        report,
        `${collection} record "${record.name}" has pinnacleEnd ${pinnacleEnd} outside its lifespan.`,
        "entities",
      );
      invalid = true;
    }
    if (
      pinnacleStart !== null &&
      pinnacleEnd !== null &&
      pinnacleStart > pinnacleEnd
    ) {
      addFailure(
        report,
        `${collection} record "${record.name}" has pinnacleStart after pinnacleEnd.`,
        "entities",
      );
      invalid = true;
    }
    if (typeof summary !== "string" || !summary.trim()) {
      addFailure(
        report,
        `${collection} record "${record.name}" has no summary text.`,
        "entities",
      );
      invalid = true;
    }
    if (sourceId && sourceEntityById.has(sourceId)) {
      addFailure(
        report,
        `Duplicate source id "${sourceId}" found on "${record.name}"; record skipped.`,
        "entities",
      );
      invalid = true;
    }
    const existingOwner = sourceSlugOwners.get(slug);
    if (existingOwner) {
      addFailure(
        report,
        `Source slug collision "${slug}" between ${existingOwner} and "${record.name}"; record skipped.`,
        "entities",
      );
      invalid = true;
    }
    if (invalid) continue;

    const row: EntityRow = {
      slug,
      type,
      name: record.name,
      start_year: startYear,
      end_year: endYear,
      pinnacle_start: pinnacleStart,
      pinnacle_end: pinnacleEnd,
      summary,
      significance: record.significance ?? null,
      geopolitical_notes: record.geopoliticalNotes ?? null,
      status: "draft",
    };
    if (!addEntity(row, sourceId || null)) continue;

    if (sourceId) sourceEntityById.set(sourceId, slug);
    sourceSlugOwners.set(slug, record.name);
    sourceEntries.push({ record, slug, type });
  }

  const regionSlugs = new Set(plan.regions.map((region) => region.slug));
  for (const { record, slug, type } of sourceEntries) {
    const regionNames = [
      record.region,
      ...("regions" in record ? record.regions ?? [] : []),
    ].filter((region, index, all) => all.indexOf(region) === index);
    const primaryRegion = record.region;
    for (const [index, regionName] of regionNames.entries()) {
      const regionSlug = slugify(regionName);
      if (!regionSlugs.has(regionSlug)) {
        addFailure(
          report,
          `Unknown region "${regionName}" on entity "${record.name}".`,
          "entity_regions",
        );
        continue;
      }
      plan.entityRegions.push({
        entitySlug: slug,
        regionSlug,
        is_primary: regionName === primaryRegion || (!primaryRegion && index === 0),
        sub_area:
          regionName === primaryRegion || (!primaryRegion && index === 0)
            ? record.subArea ?? null
            : null,
      });
    }

    const rulers: Ruler[] = record.rulers ?? [];
    rulers.forEach((ruler, index) => {
      plan.reigns.push({
        entitySlug: slug,
        name: ruler.name,
        start_year: ruler.start,
        end_year: ruler.end,
        phase: ruler.phase,
        sort_order: index,
      });
    });

    if (type === "battle") {
      const battle = record as Battle;
      plan.battles.push({
        battleSlug: slug,
        battle_year: battle.year,
        context: battle.context ?? null,
        belligerents: battle.belligerents ?? null,
        leaders: battle.leaders ?? null,
        outcome: battle.outcome ?? null,
        significance: battle.significance ?? null,
      });
    }
  }

  const standaloneByKey = new Map<string, Battle[]>();
  for (const battle of BATTLES_DATA) {
    const key = normalizeBattleKey(battle.name, battle.year);
    const entries = standaloneByKey.get(key) ?? [];
    entries.push(battle);
    standaloneByKey.set(key, entries);
  }

  const stubByKey = new Map<string, string>();
  const createdStubs: Array<{ name: string; year: number; slug: string }> = [];
  const entityBattleKeys = new Set<string>();
  for (const { record, slug } of sourceEntries) {
    const references: KeyBattle[] = record.keyBattles ?? [];
    references.forEach((reference, sortOrder) => {
      const key = normalizeBattleKey(reference.name, reference.year);
      const exactMatches = standaloneByKey.get(key) ?? [];
      // Similarity is normalized Levenshtein; require >= 0.78 within two years.
      const fuzzyMatches =
        exactMatches.length > 0
          ? []
          : BATTLES_DATA.filter(
              (battle) =>
                battle.year === reference.year &&
                similarityScore(reference.name, battle.name) >= 0.78,
            );
      const likelyMatches = exactMatches.length > 0 ? exactMatches : fuzzyMatches;
      const matches = likelyMatches;
      let battleSlug: string | null = null;
      if (matches.length === 1) {
        battleSlug = matches[0].id;
        plan.battlesMerged += 1;
        if (exactMatches.length === 0) {
          plan.fuzzyBattleMerges.push({
            sourceName: reference.name,
            sourceYear: reference.year,
            matchedName: matches[0].name,
            matchedYear: matches[0].year,
            score: similarityScore(reference.name, matches[0].name),
            target: "standalone",
          });
        }
      } else {
        plan.nestedBattlesUnmatched += 1;
        if (matches.length > 1) {
          addFailure(
            report,
            `Nested battle "${reference.name}" (${reference.year}) matches multiple standalone battles.`,
          );
        }

        battleSlug = stubByKey.get(key) ?? null;
        if (!battleSlug) {
          const equivalentStub = createdStubs.find(
            (stub) =>
              stub.year === reference.year &&
              similarityScore(reference.name, stub.name) >= 0.78,
          );
          battleSlug = equivalentStub?.slug ?? null;
          if (equivalentStub) {
            plan.fuzzyBattleMerges.push({
              sourceName: reference.name,
              sourceYear: reference.year,
              matchedName: equivalentStub.name,
              matchedYear: equivalentStub.year,
              score: similarityScore(reference.name, equivalentStub.name),
              target: "nested_stub",
            });
          }
        }
        if (!battleSlug) {
          const generatedSlug = slugify(reference.name);
          if (!generatedSlug) {
            addFailure(
              report,
              `Nested battle "${reference.name}" has no usable slug.`,
              "entities",
            );
            return;
          }
          const stub: EntityRow = {
            slug: generatedSlug,
            type: "battle",
            name: reference.name,
            start_year: reference.year,
            end_year: reference.year,
            pinnacle_start: null,
            pinnacle_end: null,
            summary: PLACEHOLDER_SUMMARY,
            significance: null,
            geopolitical_notes: null,
            status: "published",
          };
          battleSlug = addEntity(stub, null, true);
          if (!battleSlug) return;
          stubByKey.set(key, battleSlug);
          createdStubs.push({
            name: reference.name,
            year: reference.year,
            slug: battleSlug,
          });
          plan.battles.push({
            battleSlug,
            battle_year: reference.year,
            context: null,
            belligerents: null,
            leaders: null,
            outcome: null,
            significance: null,
          });
          plan.stubBattlesPublished.push({
            slug: battleSlug,
            name: reference.name,
            year: reference.year,
          });
        }
      }

      const associationKey = JSON.stringify([slug, battleSlug]);
      if (entityBattleKeys.has(associationKey)) {
        plan.duplicateKeyBattleAssociationsRemoved += 1;
        return;
      }
      entityBattleKeys.add(associationKey);
      plan.entityBattles.push({
        entitySlug: slug,
        battleSlug,
        impact: reference.impact,
        sort_order: sortOrder,
      });
    });
  }

  const entityNames = new Map<string, EntityPlan[]>();
  const entitiesBySlug = new Map(
    plan.entities.map((entity) => [entity.row.slug, entity]),
  );
  const validAliases = new Map<string, RelationAliasTarget[]>();
  for (const [label, targets] of Object.entries(relationAliases)) {
    const checkedTargets: RelationAliasTarget[] = [];
    for (const target of targets) {
      if (typeof target === "string") {
        if (!SLUG_PATTERN.test(target)) {
          report.blockers.push(
            `Relation alias "${label}" contains invalid slug "${target}"; expected ^[a-z0-9]+(-[a-z0-9]+)*$.`,
          );
          continue;
        }
        if (!entitiesBySlug.has(target)) {
          report.blockers.push(
            `Relation alias "${label}" points to unknown entity slug "${target}".`,
          );
          continue;
        }
        checkedTargets.push(target);
      } else {
        checkedTargets.push({ label: target.label.trim() });
      }
    }
    validAliases.set(label, checkedTargets);
  }
  for (const entity of plan.entities) {
    const key = normalizeName(entity.row.name);
    const names = entityNames.get(key) ?? [];
    names.push(entity);
    entityNames.set(key, names);
  }

  function resolveSourceLabel(label: string): EntityPlan | null {
    const matches = entityNames.get(normalizeName(label)) ?? [];
    return matches.length === 1 ? matches[0] : null;
  }

  const beforeEdgeKeys = new Set<string>();
  const afterEdgeKeys = new Set<string>();
  let beforeResolved = 0;
  let beforeUnresolved = 0;
  let afterResolved = 0;
  let afterUnresolved = 0;

  function endpointsFor(
    field: "precededBy" | "supersededBy",
    entitySlug: string,
    target: { slug: string | null; label: string | null },
    entry: { record: SourceRecord; slug: string },
    originalLabel: string,
  ): RelationPlan {
    return {
      fromSlug:
      field === "precededBy" ? target.slug : entitySlug,
      fromLabel:
      field === "precededBy" ? target.label : null,
      toSlug:
      field === "supersededBy" ? target.slug : entitySlug,
      toLabel:
      field === "supersededBy" ? target.label : null,
      type: "succeeded_by",
      note: null,
      sourceEntity: entry.record.name,
      sourceField: field,
      sourceLabel: originalLabel,
    };
  }

  function addCount(
    relation: RelationPlan,
    seen: Set<string>,
    countResolved: (increment: number) => void,
    countUnresolved: (increment: number) => void,
  ): void {
    const key = edgeKey({
      from_id: relation.fromSlug,
      from_label: relation.fromLabel,
      to_id: relation.toSlug,
      to_label: relation.toLabel,
      type: relation.type,
    });
    if (seen.has(key)) return;
    seen.add(key);
    if (relation.fromSlug && relation.toSlug) countResolved(1);
    else countUnresolved(1);
  }

  function addRelation(
    entry: { record: SourceRecord; slug: string },
    field: "precededBy" | "supersededBy",
    labelValue: string | undefined,
  ): void {
    const label = labelValue?.trim();
    if (!label) return;

    const defaultMatch = resolveSourceLabel(label);
    const beforeRelation = endpointsFor(
      field,
      entry.slug,
      defaultMatch
      ? { slug: defaultMatch.row.slug, label: null }
      : { slug: null, label },
      entry,
      label,
    );
    addCount(
      beforeRelation,
      beforeEdgeKeys,
      (n) => (beforeResolved += n),
      (n) => (beforeUnresolved += n),
    );

    const aliasTargets = Object.prototype.hasOwnProperty.call(
      relationAliases,
      label,
    )
      ? validAliases.get(label) ?? []
      : null;
    const targets =
      aliasTargets === null
      ? [
          defaultMatch
            ? { slug: defaultMatch.row.slug, label: null }
            : { slug: null, label },
        ]
      : aliasTargets.length === 0
        ? [{ slug: null, label }]
        : aliasTargets.map((target) =>
            typeof target === "string"
              ? { slug: target, label: null }
              : { slug: null, label: target.label },
          );

    for (const target of targets) {
      const relation = endpointsFor(
      field,
      entry.slug,
      target,
      entry,
      label,
      );
      const key = edgeKey({
      from_id: relation.fromSlug,
      from_label: relation.fromLabel,
      to_id: relation.toSlug,
      to_label: relation.toLabel,
      type: relation.type,
      });
      if (afterEdgeKeys.has(key)) {
      plan.duplicateEdgesRemoved += 1;
      continue;
      }
      afterEdgeKeys.add(key);
      plan.relations.push(relation);
      if (relation.fromSlug && relation.toSlug) {
      afterResolved += 1;
      } else {
      afterUnresolved += 1;
      plan.unresolvedRelations.push({
        entity: entry.record.name,
        field,
        label: target.label ?? label,
      });
      }
    }
  }

  for (const entry of sourceEntries) {
    addRelation(entry, "precededBy", entry.record.precededBy);
    addRelation(entry, "supersededBy", entry.record.supersededBy);
  }

  report.tables.regions.planned = plan.regions.length;
  report.tables.eras.planned = plan.eras.length;
  report.tables.entities.planned = plan.entities.length;
  report.tables.entity_regions.planned = plan.entityRegions.length;
  report.tables.reigns.planned = plan.reigns.length;
  report.tables.battles.planned = plan.battles.length;
  report.tables.entity_battles.planned = plan.entityBattles.length;
  report.tables.entity_relations.planned = plan.relations.length;
  report.battlesMerged = plan.battlesMerged;
  report.nestedBattlesMatched = plan.battlesMerged;
  report.nestedBattlesUnmatched = plan.nestedBattlesUnmatched;
  report.fuzzyBattleMerges = plan.fuzzyBattleMerges;
  report.stubBattlesPublished = plan.stubBattlesPublished;
  report.duplicateKeyBattleAssociationsRemoved =
    plan.duplicateKeyBattleAssociationsRemoved;
  report.relations.unresolved = plan.unresolvedRelations;
  report.relations.resolved = afterResolved;
  report.relations.duplicateEdgesRemoved = plan.duplicateEdgesRemoved;
  plan.relationCountsBeforeAliases = {
    resolved: beforeResolved,
    unresolved: beforeUnresolved,
  };
  plan.relationCountsAfterAliases = {
    resolved: afterResolved,
    unresolved: afterUnresolved,
  };
  report.relations.beforeAliases = plan.relationCountsBeforeAliases;
  report.relations.afterAliases = plan.relationCountsAfterAliases;
  return plan;
}

function loadSeedEnv(report: SeedReport): {
  url: string | null;
  secretKey: string | null;
} {
  const envPath = resolve(process.cwd(), ".env.seed");
  let values: Record<string, string> = {};
  try {
    values = parseEnv(readFileSync(envPath));
  } catch {
    report.blockers.push("Missing .env.seed file.");
  }

  const url = values.SUPABASE_URL?.trim() || null;
  const secretKey =
    values.SUPABASE_SECRET_KEY?.trim() ||
    values.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    null;
  if (!values.SUPABASE_SECRET_KEY?.trim() && values.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    console.warn(
      "Deprecation warning: SUPABASE_SERVICE_ROLE_KEY is deprecated; use SUPABASE_SECRET_KEY in .env.seed.",
    );
  }
  if (!url) report.blockers.push("SUPABASE_URL is missing from .env.seed.");
  if (!secretKey) {
    report.blockers.push("SUPABASE_SECRET_KEY is missing from .env.seed.");
  }
  return { url, secretKey };
}

function localHostname(urlValue: string): boolean {
  try {
    const hostname = new URL(urlValue).hostname.toLowerCase();
    return (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "[::1]"
    );
  } catch {
    return false;
  }
}

function makeReport(mode: "dry-run" | "seed"): SeedReport {
  return {
    mode,
    tables: Object.fromEntries(TABLE_NAMES.map((table) => [table, emptyStats()])),
    battlesMerged: 0,
    nestedBattlesMatched: 0,
    nestedBattlesUnmatched: 0,
    duplicateKeyBattleAssociationsRemoved: 0,
    stubBattlesPublished: [],
    fuzzyBattleMerges: [],
    relationAliasDraft: {},
    ambiguousAliasLabels: [
      "Byzantine Anatolia",
      "Visigothic Remnants",
      "Adil Shahi Remnants",
      "Ghaznavid Remnants",
      "Timurid Remnants in Kabul",
      "Ilkhanate Successor States",
      "Ghaznavid Borderlands",
      "Seljuks",
      "Seljuk Rule in the Levant",
      "Umayyad & Abbasid Governorate of Sind",
      "British Empire (source slug british-east-india-company names British East India Company)",
    ],
    relations: {
      resolved: 0,
      unresolved: [],
      duplicateEdgesRemoved: 0,
      beforeAliases: { resolved: 0, unresolved: 0 },
      afterAliases: { resolved: 0, unresolved: 0 },
    },
    mojibakeFindings: findMojibake({
      HISTORICAL_DATA,
      PERSONALITIES_DATA,
      BATTLES_DATA,
      REGIONS,
      ERAS,
    }),
    validationFailures: [],
    blockers: [],
  };
}

function loadRelationAliases(
  report: SeedReport,
): Record<string, RelationAliasTarget[]> {
  const aliasPath = resolve(process.cwd(), "scripts", "relation-aliases.json");
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(aliasPath, "utf8"));
  } catch (error) {
    report.blockers.push(
      `Could not read scripts/relation-aliases.json: ${errorText(error)}`,
    );
    return {};
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    report.blockers.push(
      "scripts/relation-aliases.json must map exact labels to target arrays.",
    );
    return {};
  }

  const aliases: Record<string, RelationAliasTarget[]> = {};
  for (const [label, rawTargets] of Object.entries(parsed)) {
    if (!label.trim() || !Array.isArray(rawTargets)) {
      report.blockers.push(
        `Invalid relation alias entry for "${label}"; value must be an array of slugs or label objects.`,
      );
      continue;
    }
    const targets: RelationAliasTarget[] = [];
    for (const target of rawTargets) {
      if (typeof target === "string" && target.trim()) {
        targets.push(target.trim());
      } else if (
        typeof target === "object" &&
        target !== null &&
        !Array.isArray(target) &&
        "label" in target &&
        typeof target.label === "string" &&
        target.label.trim()
      ) {
        targets.push({ label: target.label.trim() });
      } else {
        report.blockers.push(
          `Invalid target in relation alias "${label}"; use a non-empty slug string or {"label":"text"}.`,
        );
      }
    }
    aliases[label] = targets;
  }
  report.relationAliasDraft = aliases;
  return aliases;
}

function chunkKey(rows: Array<Record<string, unknown>>, columns: string[]): Set<string> {
  return new Set(
    rows.map((row) => JSON.stringify(columns.map((column) => row[column]))),
  );
}

async function fetchExisting(
  client: SeedClient,
  table: string,
  rows: Array<Record<string, unknown>>,
  keyColumns: string[],
  selectColumns: string,
): Promise<Set<string>> {
  if (!rows.length) return new Set();
  const values = [...new Set(rows.map((row) => row[keyColumns[0]]))];
  const existing = new Set<string>();
  for (const valuesBatch of splitIntoBatches(values, BATCH_SIZE)) {
    const { data, error } = await client
      .from(table)
      .select(selectColumns)
      .in(keyColumns[0], valuesBatch);
    if (error) throw new Error(`${table} existence check failed: ${error.message}`);
    for (const key of chunkKey(recordRows(data), keyColumns)) {
      existing.add(key);
    }
  }
  return existing;
}

async function upsertRows(
  client: SeedClient,
  report: SeedReport,
  table: string,
  rows: Array<Record<string, unknown>>,
  keyColumns: string[],
  selectColumns = "*",
): Promise<Array<Record<string, unknown>>> {
  if (!rows.length) return [];
  const existing = await fetchExisting(client, table, rows, keyColumns, keyColumns.join(","));
  const saved: Array<Record<string, unknown>> = [];

  async function saveOne(row: Record<string, unknown>): Promise<void> {
    const key = JSON.stringify(keyColumns.map((column) => row[column]));
    const { data, error } = await client
      .from(table)
      .upsert(row, { onConflict: keyColumns.join(",") })
      .select(selectColumns);
    if (error) {
      report.tables[table].failed += 1;
      addFailure(report, `${table} row ${key} failed: ${error.message}`);
      return;
    }
    report.tables[table][existing.has(key) ? "updated" : "inserted"] += 1;
    saved.push(...recordRows(data));
  }

  for (const batch of splitIntoBatches(rows)) {
    const { data, error } = await client
      .from(table)
      .upsert(batch, { onConflict: keyColumns.join(",") })
      .select(selectColumns);
    if (error) {
      console.error(`WARN: ${table} batch failed; retrying records individually.`);
      for (const row of batch) await saveOne(row);
      continue;
    }
    for (const row of batch) {
      const key = JSON.stringify(keyColumns.map((column) => row[column]));
      report.tables[table][existing.has(key) ? "updated" : "inserted"] += 1;
    }
    saved.push(...recordRows(data));
  }
  return saved;
}

async function seedRegions(
  client: SeedClient,
  report: SeedReport,
  plan: SeedPlan,
): Promise<Map<string, number>> {
  const rows = plan.regions.map((region) => ({
    slug: region.slug,
    title: region.title,
    description: region.description,
    sort_order: region.sort_order,
  }));
  const saved = await upsertRows(client, report, "regions", rows, ["slug"], "id,slug");
  return new Map(saved.map((row) => [String(row.slug), Number(row.id)]));
}

async function seedEras(
  client: SeedClient,
  report: SeedReport,
  eras: SeedPlan["eras"],
): Promise<void> {
  const { data, error } = await client
    .from("eras")
    .select("id,label,year,sort_order");
  if (error) throw new Error(`eras lookup failed: ${error.message}`);
  const existing = (data ?? []) as Array<{
    id: number;
    label: string;
    year: number;
    sort_order: number;
  }>;

  for (const era of eras) {
    const matches = existing.filter(
      (row) => row.label === era.label && row.year === era.year,
    );
    if (matches.length > 1) {
      addFailure(
        report,
        `Multiple eras already exist for "${era.label}" (${era.year}); left unchanged.`,
        "eras",
      );
      continue;
    }
    const result = matches[0]
      ? await client
          .from("eras")
          .update({ sort_order: era.sort_order })
          .eq("id", matches[0].id)
          .select("id")
      : await client.from("eras").insert(era).select("id");
    if (result.error) {
      report.tables.eras.failed += 1;
      addFailure(
        report,
        `Era "${era.label}" (${era.year}) failed: ${result.error.message}`,
      );
    } else if (matches[0]) {
      report.tables.eras.updated += 1;
    } else {
      report.tables.eras.inserted += 1;
    }
  }
}

async function seedEntities(
  client: SeedClient,
  report: SeedReport,
  entities: EntityPlan[],
): Promise<Map<string, string>> {
  const slugs = entities.map(({ row }) => row.slug);
  const stubSlugs = new Set(
    entities.filter(({ stub }) => stub).map(({ row }) => row.slug),
  );
  const statuses = new Map<string, string>();
  for (const batch of splitIntoBatches(slugs)) {
    const { data, error } = await client
      .from("entities")
      .select("slug,status")
      .in("slug", batch);
    if (error) throw new Error(`entities status lookup failed: ${error.message}`);
    for (const row of recordRows(data)) {
      statuses.set(String(row.slug), String(row.status));
    }
  }

  const rows = entities.map(({ row }) => ({
    ...row,
    status: stubSlugs.has(row.slug)
      ? "published"
      : statuses.get(row.slug) ?? "draft",
  }));
  const saved = await upsertRows(client, report, "entities", rows, ["slug"], "id,slug");
  return new Map(saved.map((row) => [String(row.slug), String(row.id)]));
}

async function seedEntityRegions(
  client: SeedClient,
  report: SeedReport,
  rows: EntityRegionPlan[],
  entityIds: Map<string, string>,
  regionIds: Map<string, number>,
): Promise<void> {
  const values: Array<Record<string, unknown>> = [];
  for (const row of rows) {
    const entityId = entityIds.get(row.entitySlug);
    const regionId = regionIds.get(row.regionSlug);
    if (!entityId || regionId === undefined) {
      report.tables.entity_regions.failed += 1;
      addFailure(
        report,
        `Cannot resolve entity/region for association ${row.entitySlug}/${row.regionSlug}.`,
      );
      continue;
    }
    values.push({
      entity_id: entityId,
      region_id: regionId,
      is_primary: row.is_primary,
      sub_area: row.sub_area,
    });
  }
  await upsertRows(
    client,
    report,
    "entity_regions",
    values,
    ["entity_id", "region_id"],
    "entity_id,region_id",
  );
}

async function replaceReigns(
  client: SeedClient,
  report: SeedReport,
  rows: ReignPlan[],
  entityIds: Map<string, string>,
): Promise<void> {
  const grouped = new Map<string, ReignPlan[]>();
  for (const row of rows) {
    const group = grouped.get(row.entitySlug) ?? [];
    group.push(row);
    grouped.set(row.entitySlug, group);
  }

  for (const [entitySlug, group] of grouped) {
    const entityId = entityIds.get(entitySlug);
    if (!entityId) {
      report.tables.reigns.failed += group.length;
      addFailure(report, `Cannot resolve entity for reigns on "${entitySlug}".`);
      continue;
    }

    const { data: oldRowsData, error: lookupError } = await client
      .from("reigns")
      .select("id,name,start_year,end_year,phase,sort_order")
      .eq("entity_id", entityId);
    if (lookupError) {
      report.tables.reigns.failed += group.length;
      addFailure(
        report,
        `Cannot load existing reigns for "${entitySlug}": ${lookupError.message}`,
      );
      continue;
    }

    const existingRows = recordRows(oldRowsData);
    const existingByOrder = new Map<number, Record<string, unknown>>();
    for (const oldRow of existingRows) {
      const sortOrder = Number(oldRow.sort_order);
      if (existingByOrder.has(sortOrder)) {
        addFailure(
          report,
          `Duplicate reign sort_order ${sortOrder} for "${entitySlug}"; ambiguous existing rows were left unchanged.`,
          "reigns",
        );
        existingByOrder.delete(sortOrder);
      } else {
        existingByOrder.set(sortOrder, oldRow);
      }
    }

    const desiredOrders = new Set(group.map((row) => row.sort_order));
    for (const row of group) {
      const existing = existingByOrder.get(row.sort_order);
      const values = {
        name: row.name,
        start_year: row.start_year,
        end_year: row.end_year,
        phase: row.phase,
        sort_order: row.sort_order,
      };
      if (!existing) {
        const { error: insertError } = await client
          .from("reigns")
          .insert({ entity_id: entityId, ...values });
        if (insertError) {
          report.tables.reigns.failed += 1;
          addFailure(
            report,
            `Cannot insert reign "${row.name}" for "${entitySlug}": ${insertError.message}`,
          );
        } else {
          report.tables.reigns.inserted += 1;
        }
        continue;
      }

      const unchanged =
        existing.name === values.name &&
        Number(existing.start_year) === values.start_year &&
        Number(existing.end_year) === values.end_year &&
        existing.phase === values.phase &&
        Number(existing.sort_order) === values.sort_order;
      if (unchanged) continue;

      const { error: updateError } = await client
        .from("reigns")
        .update(values)
        .eq("id", String(existing.id));
      if (updateError) {
        report.tables.reigns.failed += 1;
        addFailure(
          report,
          `Cannot update reign "${row.name}" for "${entitySlug}": ${updateError.message}`,
        );
      } else {
        report.tables.reigns.updated += 1;
      }
    }

    const staleIds = existingRows
      .filter((row) => !desiredOrders.has(Number(row.sort_order)))
      .map((row) => String(row.id));
    if (staleIds.length) {
      const { data: deleted, error: deleteError } = await client
        .from("reigns")
        .delete()
        .in("id", staleIds)
        .select("id");
      if (deleteError) {
        report.tables.reigns.failed += staleIds.length;
        addFailure(
          report,
          `Cannot delete obsolete reigns for "${entitySlug}": ${deleteError.message}`,
        );
      } else {
        report.tables.reigns.deleted += deleted?.length ?? 0;
      }
    }
  }
}

async function seedBattles(
  client: SeedClient,
  report: SeedReport,
  plan: SeedPlan,
  entityIds: Map<string, string>,
): Promise<void> {
  const values: Array<Record<string, unknown>> = [];
  for (const battle of plan.battles) {
    const entityId = entityIds.get(battle.battleSlug);
    if (!entityId) {
      report.tables.battles.failed += 1;
      addFailure(
        report,
        `Cannot resolve battle entity "${battle.battleSlug}" for battles table.`,
      );
      continue;
    }
    values.push({
      entity_id: entityId,
      battle_year: battle.battle_year,
      context: battle.context,
      belligerents: battle.belligerents,
      leaders: battle.leaders,
      outcome: battle.outcome,
      significance: battle.significance,
    });
  }
  await upsertRows(client, report, "battles", values, ["entity_id"], "entity_id");
}

async function seedEntityBattles(
  client: SeedClient,
  report: SeedReport,
  rows: EntityBattlePlan[],
  entityIds: Map<string, string>,
): Promise<void> {
  const values: Array<Record<string, unknown>> = [];
  for (const row of rows) {
    const entityId = entityIds.get(row.entitySlug);
    const battleId = entityIds.get(row.battleSlug);
    if (!entityId || !battleId) {
      report.tables.entity_battles.failed += 1;
      addFailure(
        report,
        `Cannot resolve entity/battle for key battle ${row.entitySlug}/${row.battleSlug}.`,
      );
      continue;
    }
    values.push({
      entity_id: entityId,
      battle_id: battleId,
      impact: row.impact,
      sort_order: row.sort_order,
    });
  }
  await upsertRows(
    client,
    report,
    "entity_battles",
    values,
    ["entity_id", "battle_id"],
    "entity_id,battle_id",
  );
}

function edgeKey(row: {
  from_id: string | null;
  from_label: string | null;
  to_id: string | null;
  to_label: string | null;
  type: string;
}): string {
  return JSON.stringify([
    row.from_id ?? `label:${row.from_label}`,
    row.type,
    row.to_id ?? `label:${row.to_label}`,
  ]);
}

async function seedRelations(
  client: SeedClient,
  report: SeedReport,
  relations: RelationPlan[],
  entityIds: Map<string, string>,
): Promise<void> {
  const { data, error } = await client
    .from("entity_relations")
    .select("id,from_id,from_label,to_id,to_label,type,note");
  if (error) throw new Error(`entity_relations lookup failed: ${error.message}`);
  const existingRows = recordRows(data).map((row) => ({
    id: String(row.id),
    from_id: typeof row.from_id === "string" ? row.from_id : null,
    from_label: typeof row.from_label === "string" ? row.from_label : null,
    to_id: typeof row.to_id === "string" ? row.to_id : null,
    to_label: typeof row.to_label === "string" ? row.to_label : null,
    type: String(row.type),
    note: typeof row.note === "string" ? row.note : null,
  }));
  const existingByKey = new Map(existingRows.map((row) => [edgeKey(row), row]));

  for (const relation of relations) {
    const fromId = relation.fromSlug
      ? entityIds.get(relation.fromSlug) ?? null
      : null;
    const toId = relation.toSlug ? entityIds.get(relation.toSlug) ?? null : null;
    if (
      (relation.fromSlug && !fromId) ||
      (relation.toSlug && !toId) ||
      (!fromId && !relation.fromLabel) ||
      (!toId && !relation.toLabel) ||
      (!fromId && !toId)
    ) {
      report.tables.entity_relations.failed += 1;
      addFailure(
        report,
        `Cannot resolve relation from "${relation.sourceEntity}" (${relation.sourceField}: "${relation.sourceLabel}").`,
      );
      continue;
    }

    const row = {
      from_id: fromId,
      from_label: relation.fromLabel,
      to_id: toId,
      to_label: relation.toLabel,
      type: relation.type,
      note: relation.note,
    };
    const key = edgeKey(row);
    const existing = existingByKey.get(key);
    if (existing) {
      const { error: updateError } = await client
        .from("entity_relations")
        .update(row)
        .eq("id", existing.id);
      if (updateError) {
        report.tables.entity_relations.failed += 1;
        addFailure(
          report,
          `Relation from "${relation.sourceEntity}" failed: ${updateError.message}`,
        );
      } else {
        report.tables.entity_relations.updated += 1;
      }
      continue;
    }

    const { data: inserted, error: insertError } = await client
      .from("entity_relations")
      .insert(row)
      .select("id");
    if (insertError) {
      report.tables.entity_relations.failed += 1;
      addFailure(
        report,
        `Relation from "${relation.sourceEntity}" failed: ${insertError.message}`,
      );
      continue;
    }
    report.tables.entity_relations.inserted += inserted?.length ?? 1;
    const insertedRow = recordRows(inserted)[0];
    existingByKey.set(key, { ...row, id: String(insertedRow?.id ?? "") });
  }
}

async function publishEntities(
  client: SeedClient,
  report: SeedReport,
  entities: EntityPlan[],
): Promise<void> {
  const slugs = entities.filter((entity) => !entity.stub).map(({ row }) => row.slug);
  for (const batch of splitIntoBatches(slugs)) {
    const { data, error } = await client
      .from("entities")
      .update({ status: "published" })
      .in("slug", batch)
      .select("slug");
    if (error) {
      addFailure(report, `Publishing entity batch failed: ${error.message}`);
      continue;
    }
    console.log(`Published ${data?.length ?? 0} entities.`);
  }
}

async function resetSeededRows(
  client: SeedClient,
  report: SeedReport,
  entities: EntityPlan[],
): Promise<void> {
  const slugs = entities.map(({ row }) => row.slug);
  const ids: string[] = [];
  for (const batch of splitIntoBatches(slugs)) {
    const { data, error } = await client
      .from("entities")
      .select("id")
      .in("slug", batch);
    if (error) throw new Error(`reset entity lookup failed: ${error.message}`);
    ids.push(...recordRows(data).map((row) => String(row.id)));
  }
  if (!ids.length) return;

  const idList = ids.join(",");
  const { data: relationRows, error: relationLookupError } = await client
    .from("entity_relations")
    .select("id")
    .or(`from_id.in.(${idList}),to_id.in.(${idList})`);
  if (relationLookupError) {
    throw new Error(`reset relations lookup failed: ${relationLookupError.message}`);
  }
  const relationIds = recordRows(relationRows).map((row) => String(row.id));
  if (relationIds.length) {
    const { data, error } = await client
      .from("entity_relations")
      .delete()
      .in("id", relationIds)
      .select("id");
    if (error) throw new Error(`reset relations failed: ${error.message}`);
    report.tables.entity_relations.deleted += data?.length ?? 0;
  }

  const { data: keyBattleRows, error: keyBattleLookupError } = await client
    .from("entity_battles")
    .select("entity_id")
    .or(`entity_id.in.(${idList}),battle_id.in.(${idList})`);
  if (keyBattleLookupError) {
    throw new Error(`reset key battles lookup failed: ${keyBattleLookupError.message}`);
  }
  const parentIds = [
    ...new Set(recordRows(keyBattleRows).map((row) => String(row.entity_id))),
  ];
  for (const batch of splitIntoBatches(parentIds)) {
    const { data, error } = await client
      .from("entity_battles")
      .delete()
      .in("entity_id", batch)
      .select("entity_id");
    if (error) throw new Error(`reset key battles failed: ${error.message}`);
    report.tables.entity_battles.deleted += data?.length ?? 0;
  }

  const { data: deletedEntities, error: deleteError } = await client
    .from("entities")
    .delete()
    .in("id", ids)
    .select("slug");
  if (deleteError) throw new Error(`reset entities failed: ${deleteError.message}`);
  report.tables.entities.deleted += deletedEntities?.length ?? 0;
  console.log(
    `Reset removed ${deletedEntities?.length ?? 0} seeded entities and their cascading child rows. Shared regions and eras were preserved.`,
  );
}

async function runPass(
  report: SeedReport,
  label: string,
  work: () => Promise<void>,
): Promise<void> {
  console.log(`\nPass: ${label}`);
  try {
    await work();
  } catch (error) {
    addFailure(report, `${label} pass failed: ${errorText(error)}`);
  }
}

function printReport(report: SeedReport): void {
  console.log("\nSeed report:");
  console.log(JSON.stringify(report, null, 2));
}

async function main(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  const allowed = new Set(["--dry-run", "--reset"]);
  const invalidArgs = [...args].filter((arg) => !allowed.has(arg));
  if (invalidArgs.length) {
    throw new Error(`Unknown option(s): ${invalidArgs.join(", ")}`);
  }

  const dryRun = args.has("--dry-run");
  const reset = args.has("--reset");
  const report = makeReport(dryRun ? "dry-run" : "seed");
  const relationAliases = loadRelationAliases(report);
  const plan = buildPlan(report, relationAliases);
  const { url, secretKey } = loadSeedEnv(report);

  if (report.mojibakeFindings.length) {
    report.blockers.push(
      "Mojibake markers remain in source text; no seed operation is allowed.",
    );
  }
  if (reset && url && !localHostname(url)) {
    report.blockers.push("--reset is allowed only for localhost URLs.");
  }

  if (dryRun) {
    console.log("DRY RUN ONLY: no database requests or writes will be made.");
    if (reset) console.log("--reset requested; reset would be limited to localhost.");
    if (report.mojibakeFindings.length) {
      console.log("\nMojibake strings requiring correction:");
      for (const item of report.mojibakeFindings) {
        console.log(`- ${item.path}: ${JSON.stringify(item.text)}`);
      }
    }
    printReport(report);
    if (report.blockers.length) process.exitCode = 1;
    return;
  }

  if (report.blockers.length) {
    printReport(report);
    process.exitCode = 1;
    return;
  }

  if (!url || !secretKey) {
    printReport(report);
    process.exitCode = 1;
    return;
  }

  const client = createClient<any, "public">(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  if (reset) {
    await runPass(report, "reset seeded rows", () =>
      resetSeededRows(client, report, plan.entities),
    );
  }

  let regionIds = new Map<string, number>();
  let entityIds = new Map<string, string>();

  await runPass(report, "1. regions and eras", async () => {
    regionIds = await seedRegions(client, report, plan);
    await seedEras(client, report, plan.eras);
  });

  await runPass(report, "2. entities", async () => {
    entityIds = await seedEntities(client, report, plan.entities);
  });

  await runPass(report, "3. entity_regions", async () => {
    await seedEntityRegions(
      client,
      report,
      plan.entityRegions,
      entityIds,
      regionIds,
    );
  });

  await runPass(report, "4. reigns", async () => {
    await replaceReigns(client, report, plan.reigns, entityIds);
  });

  await runPass(report, "5. battles and entity_battles", async () => {
    await seedBattles(client, report, plan, entityIds);
    await seedEntityBattles(client, report, plan.entityBattles, entityIds);
  });

  await runPass(report, "6. entity_relations", async () => {
    await seedRelations(client, report, plan.relations, entityIds);
  });

  await runPass(report, "7. publish source entities", async () => {
    await publishEntities(client, report, plan.entities);
  });

  printReport(report);
  writeFileSync(
    resolve(process.cwd(), "seed-report.json"),
    `${JSON.stringify(report, null, 2)}\n`,
    "utf8",
  );
  console.log("Wrote seed-report.json.");
  if (report.validationFailures.length) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(`Seed aborted: ${errorText(error)}`);
  process.exitCode = 1;
});
