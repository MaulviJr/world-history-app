import { describe, expect, it } from "vitest";
import { DEFAULT_YEAR } from "../src/config/timeline";
import {
  buildCloseParams,
  decideClose,
  resolveEntityFromSlug,
} from "../src/hooks/useSelectedEntity";
import type { Battle, Personality, Power } from "../src/types/history";

const power: Power = {
  id: "power-id",
  name: "Test power",
  type: "power",
  region: "Test region",
  subArea: "Test area",
  start: 600,
  end: 700,
  desc: "Test description",
};

const personality: Personality = {
  id: "personality-id",
  name: "Test personality",
  type: "ruler",
  region: "Test region",
  subArea: "Test area",
  start: 600,
  end: 700,
  desc: "Test description",
};

const battle: Battle = {
  id: "battle-id",
  name: "Test battle",
  type: "battle",
  year: 650,
  region: "Test region",
  context: "Test context",
  belligerents: "Test belligerents",
  leaders: "Test leaders",
  outcome: "Test outcome",
  significance: "Test significance",
};

const collections = {
  powers: [power],
  personalities: [personality],
  battles: [battle],
};

describe("decideClose", () => {
  it("goes back when the opening year matches the current year", () => {
    expect(
      decideClose({ openedFromApp: true, yearAtOpen: "1258" }, 1258),
    ).toBe("back");
  });

  it("replaces when the current year differs from the opening year", () => {
    expect(
      decideClose({ openedFromApp: true, yearAtOpen: "1258" }, 1260),
    ).toBe("replace");
  });

  it("uses the default year when the opening year is null", () => {
    expect(
      decideClose({ openedFromApp: true, yearAtOpen: null }, DEFAULT_YEAR),
    ).toBe("back");
  });

  it("replaces when a null opening year has a non-default current year", () => {
    expect(
      decideClose(
        { openedFromApp: true, yearAtOpen: null },
        DEFAULT_YEAR + 1,
      ),
    ).toBe("replace");
  });

  it("replaces when the navigation state is missing", () => {
    expect(decideClose(null, DEFAULT_YEAR)).toBe("replace");
  });

  it.each([Number.NaN, undefined as unknown as number])(
    "replaces for a non-finite current year (%s)",
    (currentYear) => {
      expect(
        decideClose(
          { openedFromApp: true, yearAtOpen: String(DEFAULT_YEAR) },
          currentYear,
        ),
      ).toBe("replace");
    },
  );
});

describe("buildCloseParams", () => {
  it("removes entity, sets the current year, and preserves other parameters", () => {
    const params = new URLSearchParams(
      "year=1258&entity=abbasid&filter=power",
    );

    const result = buildCloseParams(params, 1260, "replace");

    expect(result.get("entity")).toBeNull();
    expect(result.get("year")).toBe("1260");
    expect(result.get("filter")).toBe("power");
  });

  it("leaves the year unchanged for a non-finite current year", () => {
    const params = new URLSearchParams("year=1258&entity=abbasid&filter=power");

    const result = buildCloseParams(params, Number.NaN, "replace");

    expect(result.get("entity")).toBeNull();
    expect(result.get("year")).toBe("1258");
    expect(result.get("filter")).toBe("power");
  });
});

describe("resolveEntityFromSlug", () => {
  it.each([
    ["power-id", power],
    ["personality-id", personality],
    ["battle-id", battle],
  ])("finds the entity with id %s", (slug, entity) => {
    expect(resolveEntityFromSlug(slug, collections)).toBe(entity);
  });

  it("returns null for unknown and null slugs", () => {
    expect(resolveEntityFromSlug("unknown-id", collections)).toBeNull();
    expect(resolveEntityFromSlug(null, collections)).toBeNull();
  });
});
