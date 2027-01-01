import { describe, expect, it } from "vitest";
import { entitySchema, validateEntity } from "../src/lib/validation/entitySchema";

const validEntity = {
  slug: "example-kingdom",
  name: "Example Kingdom",
  type: "power" as const,
  status: "draft" as const,
  start_year: 700,
  end_year: 900,
  pinnacle_start: 750,
  pinnacle_end: 850,
  summary: "The kingdom ruled the region for two centuries.",
  regions: ["Arab Heartland"],
};

describe("entity validation schema", () => {
  it("accepts valid canonical entity data", () => {
    expect(entitySchema.safeParse(validEntity).success).toBe(true);
    expect(validateEntity(validEntity)).toEqual({ errors: [], warnings: [] });
  });

  it.each([
    "Example-Kingdom",
    "example_kingdom",
    "example--kingdom",
    "-kingdom",
    " example-kingdom",
  ])(
    "rejects an invalid slug: %s",
    (slug) => {
      expect(validateEntity({ ...validEntity, slug }).errors.length).toBeGreaterThan(0);
    },
  );

  it("requires a non-empty name and summary", () => {
    const result = validateEntity({
      ...validEntity,
      name: "  ",
      summary: " ",
    });

    expect(result.errors).toContain("name: Name is required.");
    expect(result.errors).toContain(
      "summary: A one-sentence summary is required.",
    );
  });

  it("rejects summaries containing more than one sentence", () => {
    const result = validateEntity({
      ...validEntity,
      summary: "The kingdom expanded. It later declined.",
    });

    expect(result.errors).toContain("summary: Summary must be one sentence.");
  });

  it("blocks a start year after the end year", () => {
    const result = validateEntity({
      ...validEntity,
      start_year: 901,
      end_year: 900,
    });

    expect(result.errors).toContain(
      "start_year: Start year must not be after end year.",
    );
  });

  it("requires peak years together", () => {
    const result = validateEntity({
      ...validEntity,
      pinnacle_end: null,
    });

    expect(result.errors).toContain(
      "pinnacle_start: Peak years must be set together or not at all.",
    );
  });

  it("requires published powers to have both peak years", () => {
    const result = validateEntity({
      ...validEntity,
      status: "published",
      pinnacle_start: null,
      pinnacle_end: null,
    });

    expect(result.errors).toContain(
      "pinnacle_start: Published powers require both peak years.",
    );
  });

  it("requires peak years to be ordered within the entity lifespan", () => {
    const result = validateEntity({
      ...validEntity,
      pinnacle_start: 875,
      pinnacle_end: 950,
    });

    expect(result.errors).toContain(
      "pinnacle_start: Peak years must satisfy start_year <= pinnacle_start <= pinnacle_end <= end_year.",
    );
  });

  it("warns when a reign falls outside the entity lifespan", () => {
    const result = validateEntity({
      ...validEntity,
      reigns: [{
        name: "Outlying reign",
        start_year: 690,
        end_year: 710,
        phase: "Rise",
      }],
    });

    expect(result.errors).toEqual([]);
    expect(result.warnings).toContain(
      "Outlying reign falls outside the entity lifespan.",
    );
  });

  it("warns when reigns overlap by more than one year", () => {
    const result = validateEntity({
      ...validEntity,
      reigns: [
        { name: "First reign", start_year: 700, end_year: 750 },
        { name: "Second reign", start_year: 749, end_year: 800 },
      ],
    });

    expect(result.warnings).toContain(
      "First reign and Second reign overlap by more than one year.",
    );
  });

  it("does not warn for a one-year reign overlap", () => {
    const result = validateEntity({
      ...validEntity,
      reigns: [
        { name: "First reign", start_year: 700, end_year: 750 },
        { name: "Second reign", start_year: 750, end_year: 800 },
      ],
    });

    expect(result.warnings).not.toContain(
      "First reign and Second reign overlap by more than one year.",
    );
  });

  it("warns when a successor began more than 20 years before its predecessor ended", () => {
    const result = validateEntity(
      {
        ...validEntity,
        end_year: 900,
        relations: [{
          type: "succeeded_by",
          to_id: "successor-id",
        }],
      },
      [{
        id: "successor-id",
        name: "Successor Kingdom",
        start_year: 879,
        end_year: 950,
      }],
    );

    expect(result.warnings).toContain(
      "Successor Successor Kingdom started more than 20 years before this entity ended.",
    );
  });

  it("does not warn when the succession gap is exactly 20 years", () => {
    const result = validateEntity(
      {
        ...validEntity,
        relations: [{
          type: "succeeded_by",
          to_id: "successor-id",
        }],
      },
      [{
        id: "successor-id",
        name: "Successor Kingdom",
        start_year: 880,
        end_year: 950,
      }],
    );

    expect(result.warnings).not.toContain(
      "Successor Successor Kingdom started more than 20 years before this entity ended.",
    );
  });

  it("warns when a published entity has no region", () => {
    const result = validateEntity({
      ...validEntity,
      status: "published",
      regions: [],
    });

    expect(result.warnings).toContain(
      "Published entities should have at least one region.",
    );
  });

  it("blocks incomplete child rows before attempting a save", () => {
    const result = validateEntity({
      ...validEntity,
      reigns: [{ name: "Incomplete ruler" }],
      relations: [{ type: "allied_with" }],
      key_battles: [{ impact: "Important outcome" }],
    });

    expect(result.errors).toContain(
      "reigns.0: Reign start and end years are required.",
    );
    expect(result.errors).toContain(
      "relations.0: Choose an existing target or enter a target label.",
    );
    expect(result.errors).toContain(
      "key_battles.0: Choose an existing battle entity.",
    );
  });
});
