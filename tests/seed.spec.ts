import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { parse } from "dotenv";
import { beforeAll, describe, expect, it } from "vitest";
import {
  BATTLES_DATA,
  ERAS,
  HISTORICAL_DATA,
  PERSONALITIES_DATA,
  REGIONS,
} from "../src/data/historicalData";
import { getEmpireLifecycle } from "../src/lib/timeline";
import type { Power } from "../src/types/history";

type RelationAliasTarget = string | { label: string };
type SourceRecord = (typeof HISTORICAL_DATA)[number]
  | (typeof PERSONALITIES_DATA)[number]
  | (typeof BATTLES_DATA)[number];

// These stub battle region rows were added manually after the seed.
const STUB_BATTLE_REGION_ROWS = 15;

const testEnv = parse(readFileSync(resolve(process.cwd(), ".env.test")));
const supabaseUrl = testEnv.VITE_SUPABASE_URL?.trim();
const publishableKey = testEnv.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

if (!supabaseUrl || !publishableKey) {
  throw new Error(
    ".env.test must define VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.",
  );
}

const supabase = createClient(supabaseUrl, publishableKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const aliases = JSON.parse(
  readFileSync(resolve(process.cwd(), "scripts", "relation-aliases.json"), "utf8"),
) as Record<string, RelationAliasTarget[]>;

function normalizeName(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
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

function sourceRecords(): SourceRecord[] {
  return [
    ...HISTORICAL_DATA,
    ...PERSONALITIES_DATA,
    ...BATTLES_DATA,
  ];
}

function distinctStubBattles(): Array<{ name: string; year: number; slug: string }> {
  const standaloneKeys = new Set(
    BATTLES_DATA.map((battle) =>
      JSON.stringify([normalizeName(battle.name), battle.year]),
    ),
  );
  const stubs: Array<{ name: string; year: number; slug: string }> = [];

  for (const power of HISTORICAL_DATA) {
    for (const reference of power.keyBattles ?? []) {
      const key = JSON.stringify([
        normalizeName(reference.name),
        reference.year,
      ]);
      if (standaloneKeys.has(key)) continue;

      const fuzzyMatches = BATTLES_DATA.filter(
        (battle) =>
          battle.year === reference.year &&
          similarityScore(reference.name, battle.name) >= 0.78,
      );
      if (fuzzyMatches.length === 1) continue;

      const existing = stubs.find(
        (stub) =>
          stub.year === reference.year &&
          (normalizeName(stub.name) === normalizeName(reference.name) ||
            similarityScore(reference.name, stub.name) >= 0.78),
      );
      if (!existing) {
        stubs.push({
          name: reference.name,
          year: reference.year,
          slug: slugify(reference.name),
        });
      }
    }
  }
  return stubs;
}

function expectedEntityBattleCount(): number {
  const standaloneByKey = new Set(
    BATTLES_DATA.map((battle) =>
      JSON.stringify([normalizeName(battle.name), battle.year]),
    ),
  );
  const stubs = distinctStubBattles();
  const associations = new Set<string>();

  for (const power of HISTORICAL_DATA) {
    for (const reference of power.keyBattles ?? []) {
      const exactKey = JSON.stringify([
        normalizeName(reference.name),
        reference.year,
      ]);
      const fuzzyMatches = BATTLES_DATA.filter(
        (battle) =>
          battle.year === reference.year &&
          similarityScore(reference.name, battle.name) >= 0.78,
      );
      const battleSlug = standaloneByKey.has(exactKey)
        ? BATTLES_DATA.find(
            (battle) =>
              normalizeName(battle.name) === normalizeName(reference.name) &&
              battle.year === reference.year,
          )!.id
        : fuzzyMatches.length === 1
          ? fuzzyMatches[0].id
          : stubs.find(
              (stub) =>
                stub.year === reference.year &&
                (normalizeName(stub.name) === normalizeName(reference.name) ||
                  similarityScore(reference.name, stub.name) >= 0.78),
            )!.slug;
      associations.add(JSON.stringify([power.id, battleSlug]));
    }
  }
  return associations.size;
}

function expectedRelationCount(): number {
  const records = sourceRecords();
  const nameToSlugs = new Map<string, string[]>();
  for (const record of records) {
    const key = normalizeName(record.name);
    nameToSlugs.set(key, [...(nameToSlugs.get(key) ?? []), record.id]);
  }
  const edgeKeys = new Set<string>();

  for (const record of records) {
    for (const [field, rawLabel] of [
      ["precededBy", record.precededBy],
      ["supersededBy", record.supersededBy],
    ] as const) {
      const label = rawLabel?.trim();
      if (!label) continue;

      let targets: RelationAliasTarget[];
      if (Object.prototype.hasOwnProperty.call(aliases, label)) {
        targets = aliases[label];
        if (targets.length === 0) targets = [{ label }];
      } else {
        const exactNames = nameToSlugs.get(normalizeName(label)) ?? [];
        targets =
          exactNames.length === 1
            ? [exactNames[0]]
            : [{ label }];
      }

      for (const target of targets) {
        const endpoint =
          typeof target === "string"
            ? `id:${target}`
            : `label:${target.label}`;
        const from = field === "precededBy" ? endpoint : `id:${record.id}`;
        const to = field === "supersededBy" ? endpoint : `id:${record.id}`;
        edgeKeys.add(JSON.stringify([from, "succeeded_by", to]));
      }
    }
  }
  return edgeKeys.size;
}

async function exactCount(table: string): Promise<number> {
  const { count, error } = await supabase
    .from(table)
    .select("*", { count: "exact", head: true });
  if (error) throw new Error(`${table} count request failed: ${error.message}`);
  return count ?? 0;
}

function phaseCode(power: Power, year: number): string {
  const status = getEmpireLifecycle(power, year).status;
  if (status === "Inactive") {
    return year < power.start ? "not_started" : "ended";
  }
  if (status === "Rise / Expansion") return "rise";
  if (status === "Zenith / Peak") return "zenith";
  return "decline";
}

describe("hosted seed verification (publishable-key only)", () => {
  beforeAll(() => {
    expect(new URL(supabaseUrl).protocol).toBe("https:");
  });

  it("matches the source collection and association counts", async () => {
    const source = sourceRecords();
    const stubs = distinctStubBattles();
    const expectedRegions = source.reduce((total, record) => {
      const regions = [
        record.region,
        ...("regions" in record ? record.regions ?? [] : []),
      ];
      return total + new Set(regions).size;
    }, 0);
    const expectedReigns = HISTORICAL_DATA.reduce(
      (total, power) => total + (power.rulers?.length ?? 0),
      0,
    );

    const expectedCounts: Record<string, number> = {
      regions: REGIONS.length,
      eras: ERAS.length,
      entities: source.length + stubs.length,
      entity_regions: expectedRegions + STUB_BATTLE_REGION_ROWS,
      entity_relations: expectedRelationCount(),
      reigns: expectedReigns,
      battles: BATTLES_DATA.length + stubs.length,
      entity_battles: expectedEntityBattleCount(),
    };

    for (const [table, expected] of Object.entries(expectedCounts)) {
      await expect(exactCount(table), `${table} row count`).resolves.toBe(
        expected,
      );
    }
  });

  it("finds every source entity and nested-battle stub slug in the hosted archive", async () => {
    const expectedSlugs = [
      ...sourceRecords().map((record) => record.id),
      ...distinctStubBattles().map((battle) => battle.slug),
    ];
    const { data, error } = await supabase
      .from("entities")
      .select("slug")
      .in("slug", expectedSlugs);
    expect(error).toBeNull();

    const foundSlugs = new Set((data ?? []).map((entity) => entity.slug));
    const missingSlugs = expectedSlugs.filter((slug) => !foundSlugs.has(slug));
    expect(missingSlugs, `Missing archive slugs: ${missingSlugs.join(", ")}`).toEqual(
      [],
    );
  });

  // One-time Phase 1 snapshot; retire this check after Phase 3.
  it("matches the one-time seeded row-count snapshot", async () => {
    const snapshotCounts: Record<string, number> = {
      entities: 112,
      reigns: 154,
      entity_relations: 81,
      battles: 49,
      entity_battles: 49,
      entity_regions: 139,
    };

    await Promise.all(
      Object.entries(snapshotCounts).map(async ([table, expected]) => {
        await expect(exactCount(table), `${table} snapshot count`).resolves.toBe(
          expected,
        );
      }),
    );
  });

  it("has no published entity whose start year follows its end year", async () => {
    const { data, error } = await supabase
      .from("entities")
      .select("slug,start_year,end_year");
    expect(error).toBeNull();
    expect(data).not.toBeNull();
    for (const entity of data ?? []) {
      expect(
        entity.start_year,
        `${entity.slug} start_year <= end_year`,
      ).toBeLessThanOrEqual(entity.end_year);
    }
  });

  it("has an id or label on both sides of every visible relation", async () => {
    const { data, error } = await supabase
      .from("entity_relations")
      .select("from_id,from_label,to_id,to_label");
    expect(error).toBeNull();
    expect(data).not.toBeNull();
    for (const relation of data ?? []) {
      expect(
        relation.from_id !== null || relation.from_label !== null,
      ).toBe(true);
      expect(relation.to_id !== null || relation.to_label !== null).toBe(true);
    }
  });

  it("rejects anonymous insert and prevents changing an existing entity", async () => {
    const probeSlug = `stage5-read-only-probe-${randomUUID()}`;
    const { error: insertError } = await supabase.from("entities").insert({
      slug: probeSlug,
      type: "power",
      name: "Read-only permission probe",
      start_year: 1,
      end_year: 1,
      summary: "This row must be rejected by anonymous permissions.",
      status: "draft",
    });
    expect(insertError).not.toBeNull();

    const { data: before, error: beforeError } = await supabase
      .from("entities")
      .select("name")
      .eq("slug", "abbasid")
      .single();
    expect(beforeError).toBeNull();
    expect(before).not.toBeNull();

    const { error: updateError } = await supabase
      .from("entities")
      .update({ name: before!.name })
      .eq("slug", "abbasid");
    expect(updateError).not.toBeNull();

    const { data: after, error: afterError } = await supabase
      .from("entities")
      .select("name")
      .eq("slug", "abbasid")
      .single();
    expect(afterError).toBeNull();
    expect(after?.name).toBe(before?.name);
  });

  it("matches entity_phase at lifecycle boundaries across six powers", async () => {
    const sampleSlugs = [
      "sasanian",
      "byzantine",
      "umayyad",
      "abbasid",
      "seljuq",
      "ottoman",
    ];
    const powers = HISTORICAL_DATA.filter((power) =>
      sampleSlugs.includes(power.id),
    );
    expect(powers).toHaveLength(sampleSlugs.length);

    const { data, error } = await supabase
      .from("entities")
      .select("id,slug")
      .in("slug", sampleSlugs);
    expect(error).toBeNull();
    const idsBySlug = new Map((data ?? []).map((entity) => [entity.slug, entity.id]));
    expect(idsBySlug.size).toBe(sampleSlugs.length);

    const phaseChecks = powers.flatMap((power) => {
      expect(power.pinnacleStart, `${power.id} peak start`).toBeDefined();
      expect(power.pinnacleEnd, `${power.id} peak end`).toBeDefined();
      const years = [
        power.start - 1,
        power.start,
        power.pinnacleStart!,
        power.pinnacleEnd!,
        power.end,
        power.end + 1,
      ];

      return years.map(async (year) => {
        const expected = phaseCode(power, year);
        const { data: actual, error: phaseError } = await supabase.rpc(
          "entity_phase",
          { p_entity_id: idsBySlug.get(power.id)!, p_year: year },
        );
        expect(phaseError, `${power.id} at ${year}`).toBeNull();
        expect(
          actual,
          `Mismatch: slug=${power.id}, year=${year}, expected phase=${expected}, actual phase=${String(actual)}`,
        ).toBe(expected);
      });
    });

    await Promise.all(phaseChecks);
  }, 30000);
});
