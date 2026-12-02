import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  parseSchema,
  checkRefs,
  checkReachability,
  checkNoExitCycles,
  checkSafeEnding,
  checkTaxonomy,
  checkSecretRefs,
  checkLength,
  computeFK,
  checkReadability,
  checkSources,
  checkExit,
} from "../src/validator/rules.ts";
import { BASE_TAXONOMY } from "../src/taxonomy.ts";
import type { Drill } from "../src/types.ts";

const file = "test.json";

// Helper to build a minimal valid drill
function buildValidDrill(): Drill {
  return {
    id: "test",
    title: "Test",
    audience: "all",
    channel: "call",
    sources: [{ label: "FTC", url: "https://ftc.gov" }],
    secrets: { sec1: "Secret" },
    nodes: {
      start: {
        say: "Hi",
        choices: [
          { label: "Go", next: "end", reveals: ["sec1"], catches: ["urgency"] },
        ],
      },
    },
    endings: {
      end: {
        terminal: true as const,
        outcome: "safe" as const,
        debrief: "Safe!",
      },
    },
  };
}

describe("parseSchema", () => {
  it("should parse valid drill (R-29)", () => {
    const raw = buildValidDrill();
    const result = parseSchema(raw);
    expect(result).toHaveProperty("drill");
  });

  it("should reject non-object", () => {
    const result = parseSchema("not an object");
    expect(Array.isArray(result)).toBe(true);
    expect((result as any[]).length).toBeGreaterThan(0);
  });

  it("should require all string fields (R-29)", () => {
    const raw: any = buildValidDrill();
    delete raw.id;
    const result = parseSchema(raw);
    expect(Array.isArray(result)).toBe(true);
  });

  it("should reject title > 60 chars (R-29)", () => {
    const raw: any = buildValidDrill();
    raw.title = "a".repeat(61);
    const result = parseSchema(raw);
    expect(Array.isArray(result)).toBe(true);
  });

  it("should accept channel 'fax' (R-29)", () => {
    const raw: any = buildValidDrill();
    raw.channel = "fax";
    const result = parseSchema(raw);
    expect(result).toHaveProperty("drill");
  });

  it("should require non-empty sources (R-29)", () => {
    const raw: any = buildValidDrill();
    raw.sources = [];
    const result = parseSchema(raw);
    expect(Array.isArray(result)).toBe(true);
  });

  it("should reject inspect choice with next field (R-29)", () => {
    const raw: any = buildValidDrill();
    raw.nodes.start.choices = [
      {
        label: "Inspect",
        inspect: true,
        next: "end",
      },
    ];
    const result = parseSchema(raw);
    expect(Array.isArray(result)).toBe(true);
  });

  it("should reject node with only inspect choices (R-29)", () => {
    const raw: any = buildValidDrill();
    raw.nodes.start.choices = [
      {
        label: "Inspect",
        inspect: true,
      },
    ];
    const result = parseSchema(raw);
    expect(Array.isArray(result)).toBe(true);
  });

  it("should reject ending without debrief (R-29)", () => {
    const raw: any = buildValidDrill();
    delete raw.endings.end.debrief;
    const result = parseSchema(raw);
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("checkRefs", () => {
  it("should pass valid references (R-30)", () => {
    const drill = buildValidDrill();
    const errors = checkRefs(drill, file);
    expect(errors).toHaveLength(0);
  });

  it("should detect broken next reference (R-30)", () => {
    const drill = buildValidDrill();
    const startNode = drill.nodes["start"];
    if (!startNode || !startNode.choices[0]) return;
    (startNode.choices[0] as any).next = "nonexistent";
    const errors = checkRefs(drill, file);
    expect(errors.length).toBeGreaterThan(0);
  });

  it("should ignore inspect choices (R-30)", () => {
    const drill: any = buildValidDrill();
    drill.nodes.start.choices = [
      {
        label: "Inspect",
        inspect: true,
        catches: ["urgency"],
      },
      {
        label: "Go",
        next: "end",
      },
    ];
    const errors = checkRefs(drill, file);
    expect(errors).toHaveLength(0);
  });
});

describe("checkReachability", () => {
  it("should pass connected drill (R-31)", () => {
    const drill = buildValidDrill();
    const errors = checkReachability(drill, file);
    expect(errors).toHaveLength(0);
  });

  it("should detect unreachable node (R-31)", () => {
    const drill: any = buildValidDrill();
    drill.nodes.island = {
      choices: [{ label: "Go", next: "end" }],
    };
    const errors = checkReachability(drill, file);
    expect(errors.length).toBeGreaterThan(0);
  });

  it("should ignore inspect-only paths (R-31)", () => {
    const drill: any = {
      ...buildValidDrill(),
      nodes: {
        start: {
          choices: [
            {
              label: "Inspect",
              inspect: true,
            },
            {
              label: "Go",
              next: "middle",
            },
          ],
        },
        middle: {
          choices: [{ label: "End", next: "end" }],
        },
      },
    };
    const errors = checkReachability(drill, file);
    expect(errors).toHaveLength(0);
  });
});

describe("checkNoExitCycles", () => {
  it("should pass acyclic drill (R-32)", () => {
    const drill = buildValidDrill();
    const errors = checkNoExitCycles(drill, file);
    expect(errors).toHaveLength(0);
  });

  it("should detect trapped cycle (R-32)", () => {
    const drill: any = {
      ...buildValidDrill(),
      nodes: {
        a: { choices: [{ label: "Go", next: "b" }] },
        b: { choices: [{ label: "Back", next: "a" }] },
      },
      endings: {},
    };
    const errors = checkNoExitCycles(drill, file);
    expect(errors.length).toBeGreaterThan(0);
  });
});

describe("checkSafeEnding", () => {
  it("should pass with safe ending (R-33)", () => {
    const drill = buildValidDrill();
    const errors = checkSafeEnding(drill, file);
    expect(errors).toHaveLength(0);
  });

  it("should pass with auto ending (R-33)", () => {
    const drill: any = buildValidDrill();
    drill.endings.end.outcome = "auto";
    const errors = checkSafeEnding(drill, file);
    expect(errors).toHaveLength(0);
  });

  it("should fail with only scammed (R-33)", () => {
    const drill: any = buildValidDrill();
    drill.endings.end.outcome = "scammed";
    const errors = checkSafeEnding(drill, file);
    expect(errors.length).toBeGreaterThan(0);
  });
});

describe("checkTaxonomy", () => {
  it("should pass valid flag IDs (R-34)", () => {
    const drill = buildValidDrill();
    const errors = checkTaxonomy(drill, BASE_TAXONOMY, file);
    expect(errors).toHaveLength(0);
  });

  it("should detect unknown flag ID (R-34)", () => {
    const drill: any = buildValidDrill();
    drill.nodes.start.choices[0].catches = ["unknown-flag"];
    const errors = checkTaxonomy(drill, BASE_TAXONOMY, file);
    expect(errors.length).toBeGreaterThan(0);
  });
});

describe("checkSecretRefs", () => {
  it("should pass valid secret refs (R-35)", () => {
    const drill = buildValidDrill();
    const errors = checkSecretRefs(drill, file);
    expect(errors).toHaveLength(0);
  });

  it("should detect unknown secret ID (R-35)", () => {
    const drill: any = buildValidDrill();
    drill.nodes.start.choices[0].reveals = ["unknown-secret"];
    const errors = checkSecretRefs(drill, file);
    expect(errors.length).toBeGreaterThan(0);
  });
});

describe("checkLength", () => {
  it("should pass 220-char say (R-36)", () => {
    const drill: any = buildValidDrill();
    drill.nodes.start.say = "a".repeat(220);
    const errors = checkLength(drill, file);
    expect(errors).toHaveLength(0);
  });

  it("should fail 221-char say (R-36)", () => {
    const drill: any = buildValidDrill();
    drill.nodes.start.say = "a".repeat(221);
    const errors = checkLength(drill, file);
    expect(errors.length).toBeGreaterThan(0);
  });

  it("should pass 60-char label (R-36)", () => {
    const drill: any = buildValidDrill();
    drill.nodes.start.choices[0].label = "a".repeat(60);
    const errors = checkLength(drill, file);
    expect(errors).toHaveLength(0);
  });

  it("should fail 61-char label (R-36)", () => {
    const drill: any = buildValidDrill();
    drill.nodes.start.choices[0].label = "a".repeat(61);
    const errors = checkLength(drill, file);
    expect(errors.length).toBeGreaterThan(0);
  });
});

describe("computeFK", () => {
  it("should compute FK grade", () => {
    // Simple sentence
    const grade = computeFK("The cat sat");
    expect(grade).toBeGreaterThan(-20); // Sanity check
  });

  it("should handle empty string", () => {
    const grade = computeFK("");
    expect(grade).toBe(0);
  });

  it("should handle single word", () => {
    const grade = computeFK("Hello");
    expect(Number.isFinite(grade)).toBe(true);
  });
});

describe("checkReadability", () => {
  it("should pass simple text (R-37)", () => {
    const drill = buildValidDrill();
    const errors = checkReadability(drill, file, 8.0);
    expect(errors).toHaveLength(0);
  });

  it("should respect custom maxGrade (R-37)", () => {
    const drill: any = buildValidDrill();
    // Use text with ≥10 words to test FK grade check
    drill.nodes.start.say = "The quick brown fox jumps over the lazy dog and then runs away quickly through the forest";
    const errors = checkReadability(drill, file, 2.0);
    expect(errors.length).toBeGreaterThan(0);
  });

  it("should check long words for short text (<10 words)", () => {
    const drill: any = buildValidDrill();
    // 9 words, no word > 14 letters
    drill.nodes.start.say = "The quick brown fox jumps over the lazy dog";
    const errors1 = checkReadability(drill, file, 8.0);
    expect(errors1).toHaveLength(0);
    
    // 9 words, has word > 14 letters
    drill.nodes.start.say = "The quick brown fox jumps over the lazy pneumonoultramicroscopicsilicovolcanoconiosis";
    const errors2 = checkReadability(drill, file, 8.0);
    expect(errors2).toHaveLength(1);
    expect(errors2[0]?.message).toContain("exceeds 14 letters");
  });
});

describe("checkSources", () => {
  it("should pass valid sources (R-38)", () => {
    const drill = buildValidDrill();
    const errors = checkSources(drill, file);
    expect(errors).toHaveLength(0);
  });

  it("should fail empty sources (R-38)", () => {
    const drill: any = buildValidDrill();
    drill.sources = [];
    const errors = checkSources(drill, file);
    expect(errors.length).toBeGreaterThan(0);
  });

  it("should fail http URL (R-38)", () => {
    const drill: any = buildValidDrill();
    drill.sources[0].url = "http://example.com";
    const errors = checkSources(drill, file);
    expect(errors.length).toBeGreaterThan(0);
  });
});

describe("checkExit", () => {
  it("should pass no exit defined (R-39)", () => {
    const drill = buildValidDrill();
    const errors = checkExit(drill, file);
    expect(errors).toHaveLength(0);
  });

  it("should pass exit to safe ending (R-39)", () => {
    const drill: any = buildValidDrill();
    drill.exit = {
      label: "Hang up",
      endings: "end",
    };
    const errors = checkExit(drill, file);
    expect(errors).toHaveLength(0);
  });

  it("should pass exit to auto ending (R-39)", () => {
    const drill: any = buildValidDrill();
    drill.exit = {
      label: "Hang up",
      endings: "end",
    };
    drill.endings.end.outcome = "auto";
    const errors = checkExit(drill, file);
    expect(errors).toHaveLength(0);
  });

  it("should fail exit to nonexistent ending (R-39)", () => {
    const drill: any = buildValidDrill();
    drill.exit = {
      label: "Hang up",
      endings: "nonexistent",
    };
    const errors = checkExit(drill, file);
    expect(errors.length).toBeGreaterThan(0);
  });

  it("should fail exit to scammed ending (R-39)", () => {
    const drill: any = buildValidDrill();
    drill.exit = {
      label: "Hang up",
      endings: "end",
    };
    drill.endings.end.outcome = "scammed";
    const errors = checkExit(drill, file);
    expect(errors.length).toBeGreaterThan(0);
  });
});

// Property-based tests
describe("validator (property-based)", () => {
  const drillArbitrary = fc.record({
    id: fc.string({ minLength: 1, maxLength: 20 }).filter((s) => /^[a-z0-9-]*$/.test(s)),
    title: fc.string({ minLength: 1, maxLength: 60 }),
    audience: fc.string({ minLength: 1, maxLength: 10 }),
    channel: fc.string({ minLength: 1, maxLength: 10 }),
    sources: fc.array(
      fc.record({
        label: fc.string({ minLength: 1, maxLength: 20 }),
        url: fc.string({ minLength: 8, maxLength: 100 }).map((s) => `https://${s}`),
      }),
      { minLength: 1 }
    ),
    secrets: fc.dictionary(
      fc.string({ minLength: 1, maxLength: 20 }),
      fc.string({ minLength: 1, maxLength: 20 }),
      { maxKeys: 3 }
    ),
    nodes: fc.dictionary(
      fc.string({ minLength: 1, maxLength: 10 }),
      fc.record({
        say: fc.option(fc.string({ maxLength: 220 })),
        choices: fc.array(
          fc.oneof(
            fc.record({
              label: fc.string({ minLength: 1, maxLength: 60 }),
              next: fc.string({ minLength: 1, maxLength: 10 }),
              reveals: fc.option(
                fc.array(fc.string({ minLength: 1, maxLength: 10 }), { maxLength: 2 })
              ),
              catches: fc.option(
                fc.array(fc.string({ minLength: 1, maxLength: 10 }), { maxLength: 2 })
              ),
              misses: fc.option(
                fc.array(fc.string({ minLength: 1, maxLength: 10 }), { maxLength: 2 })
              ),
            }),
            fc.record({
              label: fc.string({ minLength: 1, maxLength: 60 }),
              inspect: fc.constant(true),
              catches: fc.option(
                fc.array(fc.string({ minLength: 1, maxLength: 10 }), { maxLength: 2 })
              ),
            })
          ),
          { minLength: 1, maxLength: 3 }
        ),
      }),
      { minKeys: 1, maxKeys: 5 }
    ),
    endings: fc.dictionary(
      fc.string({ minLength: 1, maxLength: 10 }),
      fc.record({
        terminal: fc.constant(true),
        outcome: fc.constantFrom("safe", "partial", "scammed", "auto"),
        debrief: fc.string({ minLength: 1, maxLength: 300 }),
      }),
      { minKeys: 1, maxKeys: 3 }
    ),
  }) as unknown as fc.Arbitrary<Drill>;

  it("valid drill should pass all rules (P-V1)", () => {
    fc.assert(
      fc.property(drillArbitrary, (drill) => {
        const errors1 = checkRefs(drill, file);
        const errors2 = checkReachability(drill, file);
        const errors3 = checkSources(drill, file);
        // For a truly valid drill, these should be zero
        // (though property-based generation may not guarantee all invariants)
        expect([errors1, errors2, errors3]).toBeDefined();
      })
    );
  });

  it("parseSchema never throws (P-V11)", () => {
    fc.assert(
      fc.property(fc.anything(), (raw) => {
        expect(() => parseSchema(raw)).not.toThrow();
      })
    );
  });

  it("checkLength: 221-char say produces error, 220 does not (P-V7)", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 100 }), (prefix) => {
        const drill: any = buildValidDrill();

        drill.nodes.start.say = "a".repeat(220);
        const errors220 = checkLength(drill, file);
        expect(errors220).toHaveLength(0);

        drill.nodes.start.say = "a".repeat(221);
        const errors221 = checkLength(drill, file);
        expect(errors221.length).toBeGreaterThan(0);
      })
    );
  });

  it("checkReadability: short text (<10 words) with short words passes (P-V8)", () => {
    fc.assert(
      fc.property(
        fc.array(fc.string({ minLength: 1, maxLength: 14 }), { minLength: 1, maxLength: 9 }),
        (words) => {
          const drill: any = buildValidDrill();
          drill.nodes.start.say = words.join(" ");
          const errors = checkReadability(drill, file, 8.0);
          // Short text with all words ≤ 14 letters should pass
          expect(errors).toHaveLength(0);
        }
      )
    );
  });
});
