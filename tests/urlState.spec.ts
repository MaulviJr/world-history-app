import { describe, expect, it } from "vitest";
import { MAX_YEAR, MIN_YEAR } from "../src/config/timeline";
import { parseEntitySlug, parseYear } from "../src/lib/urlState";

describe("URL state parsing", () => {
  it("parses integer years and clamps them to the timeline bounds", () => {
    expect(parseYear("1258", MIN_YEAR, MAX_YEAR)).toBe(1258);
    expect(parseYear("99999", MIN_YEAR, MAX_YEAR)).toBe(MAX_YEAR);
    expect(parseYear("-5", MIN_YEAR, MAX_YEAR)).toBe(MIN_YEAR);
  });

  it.each(["abc", "", null, "12.5", "12abc", " "])(
    "returns null for invalid year %s",
    (raw) => {
      expect(parseYear(raw, MIN_YEAR, MAX_YEAR)).toBeNull();
    },
  );

  it("accepts valid entity slugs", () => {
    expect(parseEntitySlug("abbasid")).toBe("abbasid");
  });

  it.each(["../x", "A B", ""])("rejects invalid entity slug %s", (raw) => {
    expect(parseEntitySlug(raw)).toBeNull();
  });
});
