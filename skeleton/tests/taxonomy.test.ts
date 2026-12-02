import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { BASE_TAXONOMY, mergeTaxonomy, lookupFlag } from "../src/taxonomy.ts";
import type { RedFlag, EngineError } from "../src/types.ts";

describe("BASE_TAXONOMY", () => {
  it("should have exactly 10 entries", () => {
    expect(BASE_TAXONOMY.length).toBe(10);
  });

  it("should have all required IDs", () => {
    const ids = new Set(BASE_TAXONOMY.map((f) => f.id));
    const required = new Set([
      "urgency",
      "secrecy",
      "unusual-payment",
      "one-time-code",
      "authority-claim",
      "spoofing",
      "emotional-manipulation",
      "mismatched-link",
      "unexpected-attachment",
      "channel-switch",
    ]);
    expect(ids).toEqual(required);
  });

  it("should have unique ids", () => {
    const ids = BASE_TAXONOMY.map((f) => f.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });

  it("should have all sources starting with https://", () => {
    for (const flag of BASE_TAXONOMY) {
      expect(flag.source).toMatch(/^https:\/\//);
    }
  });

  it("should be frozen (immutable)", () => {
    expect(Object.isFrozen(BASE_TAXONOMY)).toBe(true);
  });

  it("should have non-empty names and explanations", () => {
    for (const flag of BASE_TAXONOMY) {
      expect(flag.id.length).toBeGreaterThan(0);
      expect(flag.name.length).toBeGreaterThan(0);
      expect(flag.explanation.length).toBeGreaterThan(0);
    }
  });
});

describe("lookupFlag", () => {
  it("should find a flag by id", () => {
    const flag = lookupFlag("urgency", BASE_TAXONOMY);
    expect(flag).toBeDefined();
    expect(flag?.id).toBe("urgency");
  });

  it("should return undefined for unknown id", () => {
    const flag = lookupFlag("nonexistent", BASE_TAXONOMY);
    expect(flag).toBeUndefined();
  });

  it("should work with custom taxonomies", () => {
    const custom: RedFlag[] = [
      {
        id: "custom-flag",
        name: "Custom",
        explanation: "A custom flag",
        source: "https://example.com",
      },
    ];
    const flag = lookupFlag("custom-flag", custom);
    expect(flag?.id).toBe("custom-flag");
  });
});

describe("mergeTaxonomy", () => {
  it("should merge non-conflicting taxonomies", () => {
    const appFlags: RedFlag[] = [
      {
        id: "app-specific",
        name: "App Flag",
        explanation: "An app-specific flag",
        source: "https://example.com",
      },
    ];
    const result = mergeTaxonomy(BASE_TAXONOMY, appFlags);
    expect(result).not.toHaveProperty("kind");
    const merged = result as readonly RedFlag[];
    expect(merged.length).toBe(BASE_TAXONOMY.length + 1);
    expect(lookupFlag("app-specific", merged)).toBeDefined();
  });

  it("should return error on duplicate id", () => {
    const appFlags: RedFlag[] = [
      {
        id: "urgency",
        name: "Duplicate",
        explanation: "Should fail",
        source: "https://example.com",
      },
    ];
    const result = mergeTaxonomy(BASE_TAXONOMY, appFlags);
    expect(result).toHaveProperty("kind", "engine-error");
    const error = result as EngineError;
    expect(error.message).toContain("urgency");
    expect(error.message).toContain("Duplicate");
  });

  it("should return a frozen array", () => {
    const appFlags: RedFlag[] = [
      {
        id: "new-flag",
        name: "New",
        explanation: "New",
        source: "https://example.com",
      },
    ];
    const result = mergeTaxonomy(BASE_TAXONOMY, appFlags);
    expect(Object.isFrozen(result)).toBe(true);
  });

  it("should preserve order: base then app", () => {
    const appFlags: RedFlag[] = [
      {
        id: "app-flag-1",
        name: "App 1",
        explanation: "App 1",
        source: "https://example.com",
      },
      {
        id: "app-flag-2",
        name: "App 2",
        explanation: "App 2",
        source: "https://example.com",
      },
    ];
    const result = mergeTaxonomy(BASE_TAXONOMY, appFlags);
    const merged = result as readonly RedFlag[];
    const lastTwo = merged.slice(-2);
    const first = lastTwo[0];
    const second = lastTwo[1];
    if (first) expect(first.id).toBe("app-flag-1");
    if (second) expect(second.id).toBe("app-flag-2");
  });
});

// Property-based tests
describe("mergeTaxonomy (property-based)", () => {
  const flagArbitrary = fc.record({
    id: fc.string({ minLength: 1, maxLength: 20 }).filter((s) => /^[a-z0-9-]+$/.test(s)),
    name: fc.string({ minLength: 1, maxLength: 50 }),
    explanation: fc.string({ minLength: 1, maxLength: 200 }),
    source: fc.webUrl(),
  });

  it("should merge arrays with unique ids (P-T1)", () => {
    fc.assert(
      fc.property(
        fc.array(flagArbitrary, { minLength: 0, maxLength: 5 }),
        fc.array(flagArbitrary, { minLength: 0, maxLength: 5 }),
        (baseFlags, appFlags) => {
          // Ensure base has unique ids
          const baseIds = new Set(baseFlags.map((f) => f.id));
          if (baseIds.size !== baseFlags.length) return; // skip if duplicates in base

          // Ensure app has unique ids
          const appIds = new Set(appFlags.map((f) => f.id));
          if (appIds.size !== appFlags.length) return; // skip if duplicates in app

          // Ensure no overlap between base and app
          for (const id of appIds) {
            if (baseIds.has(id)) return; // skip if overlap
          }

          const result = mergeTaxonomy(baseFlags, appFlags);
          expect(result).not.toHaveProperty("kind");
          const merged = result as readonly RedFlag[];
          expect(merged.length).toBe(baseFlags.length + appFlags.length);
        }
      )
    );
  });

  it("should detect duplicate ids (P-T2)", () => {
    fc.assert(
      fc.property(
        fc.array(flagArbitrary, { minLength: 0, maxLength: 5 }),
        (baseFlags) => {
          const baseIds = new Set(baseFlags.map((f) => f.id));
          if (baseIds.size !== baseFlags.length) return; // skip if base has duplicates

          // Pick one id from base and try to add it again in appFlags
          const baseIdArray = Array.from(baseIds);
          const idToConflict = baseIdArray[0];
          if (!idToConflict) return;
          const conflictingFlag = {
            id: idToConflict,
            name: "Conflicting",
            explanation: "Conflict",
            source: "https://example.com",
          };

          const result = mergeTaxonomy(baseFlags, [conflictingFlag]);
          expect(result).toHaveProperty("kind", "engine-error");
        }
      )
    );
  });
});
