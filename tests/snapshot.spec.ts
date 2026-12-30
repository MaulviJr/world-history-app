import { describe, expect, it } from "vitest";
import snapshotFile from "../src/data/snapshot.json";
import type { Database } from "../src/types/database";
import { formatSnapshotDate } from "../src/lib/formatSnapshotDate";
import { mapEntities, mapRegions } from "../src/lib/db/mapEntity";

type Snapshot = {
  generatedAt: string;
  entities: Database["public"]["Views"]["entities_full"]["Row"][];
  regions: Database["public"]["Tables"]["regions"]["Row"][];
};

const snapshot = snapshotFile as unknown as Snapshot;
const STUB_BATTLE_SUMMARY =
  "Imported from a key battle reference; details pending.";

describe("bundled offline snapshot", () => {
  it("maps all rows without errors and has the expected minimum data", () => {
    const mappedEntities = mapEntities(snapshot.entities);
    const mappedRegions = mapRegions(snapshot.regions);

    expect(snapshot.entities.length).toBeGreaterThanOrEqual(100);
    expect(snapshot.regions).toHaveLength(6);
    expect(mappedEntities.errors).toEqual([]);
    expect(mappedRegions).toHaveLength(6);
  });

  it("maps stub battles without throwing or recording errors", () => {
    const stubBattles = snapshot.entities.filter(
      (entity) =>
        entity.type === "battle" && entity.summary === STUB_BATTLE_SUMMARY,
    );

    expect(stubBattles.length).toBeGreaterThan(0);
    expect(() => mapEntities(stubBattles)).not.toThrow();
    expect(mapEntities(stubBattles).errors).toEqual([]);
  });
});

describe("snapshot date formatting", () => {
  it("formats a valid ISO timestamp as a readable date", () => {
    const generatedAt = "2026-12-29T10:54:02.182Z";

    expect(formatSnapshotDate(generatedAt)).toBe("Dec 29, 2026");
  });

  it.each([undefined, "not-a-date"])(
    "returns an empty string for invalid input %s",
    (generatedAt) => {
      expect(formatSnapshotDate(generatedAt)).toBe("");
    },
  );
});
