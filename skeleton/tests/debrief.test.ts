import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { debrief } from "../src/debrief.ts";
import { BASE_TAXONOMY } from "../src/taxonomy.ts";
import type { RunResult, Drill, Outcome } from "../src/types.ts";

function buildDrill(): Drill {
  return {
    id: "test",
    title: "Test",
    audience: "all",
    channel: "call",
    sources: [
      { label: "FTC", url: "https://ftc.gov" },
      { label: "FBI", url: "https://fbi.gov" },
    ],
    secrets: {
      code: "the code we sent you",
      pin: "your PIN",
    },
    nodes: {
      start: {
        choices: [{ label: "Go", next: "end" }],
      },
    },
    endings: {
      end: { terminal: true, outcome: "safe", debrief: "Safe" },
    },
  };
}

function buildRunResult(options?: {
  outcome?: Outcome | "auto";
  flagsCaught?: string[];
  flagsMissed?: string[];
  infoRevealed?: string[];
  haunting?: number;
}): RunResult {
  return {
    drillId: "test",
    endingId: "end",
    outcome: (options?.outcome ?? "safe") as Outcome,
    flagsCaught: options?.flagsCaught ?? [],
    flagsMissed: options?.flagsMissed ?? [],
    infoRevealed: options?.infoRevealed ?? [],
    haunting: options?.haunting ?? 0,
  };
}

describe("debrief", () => {
  it("should return DebriefReport for any input (R-44)", () => {
    const drill = buildDrill();
    const result = buildRunResult();
    const report = debrief(result, drill, BASE_TAXONOMY);
    expect(report).toHaveProperty("summary");
    expect(report).toHaveProperty("outcome");
  });

  it("should not throw on any input (totality)", () => {
    const drill = buildDrill();
    expect(() => debrief(buildRunResult(), drill, BASE_TAXONOMY)).not.toThrow();
  });

  it("safe outcome should have positive summary (R-45)", () => {
    const drill = buildDrill();
    const result = buildRunResult({ outcome: "safe" });
    const report = debrief(result, drill, BASE_TAXONOMY);
    expect(report.summary).toContain("Great");
  });

  it("scammed outcome should not start with 'You fell for' (R-45)", () => {
    const drill = buildDrill();
    const result = buildRunResult({ outcome: "scammed" });
    const report = debrief(result, drill, BASE_TAXONOMY);
    expect(report.summary).not.toMatch(/^You fell for/i);
  });

  it("should have correct number of caught items (R-46)", () => {
    const drill = buildDrill();
    const result = buildRunResult({
      flagsCaught: ["urgency", "secrecy"],
    });
    const report = debrief(result, drill, BASE_TAXONOMY);
    expect(report.caughtItems).toHaveLength(2);
  });

  it("should have correct number of missed items (R-47)", () => {
    const drill = buildDrill();
    const result = buildRunResult({
      flagsMissed: ["urgency", "secrecy", "unusual-payment"],
    });
    const report = debrief(result, drill, BASE_TAXONOMY);
    expect(report.missedItems).toHaveLength(3);
  });

  it("each missed item tip should start with 'Here's what to look for' (R-47)", () => {
    const drill = buildDrill();
    const result = buildRunResult({
      flagsMissed: ["urgency", "secrecy"],
    });
    const report = debrief(result, drill, BASE_TAXONOMY);
    for (const item of report.missedItems) {
      expect(item.tip).toMatch(/^Here's what to look for/i);
    }
  });

  it("should resolve secret IDs to labels (R-48)", () => {
    const drill = buildDrill();
    const result = buildRunResult({
      infoRevealed: ["code", "pin"],
    });
    const report = debrief(result, drill, BASE_TAXONOMY);
    expect(report.infoRevealed).toHaveLength(2);
    const labels = report.infoRevealed.map((i) => i.label);
    expect(labels).toContain("the code we sent you");
    expect(labels).toContain("your PIN");
  });

  it("should copy haunting from result (R-49)", () => {
    const drill = buildDrill();
    const result = buildRunResult({ haunting: 0.5 });
    const report = debrief(result, drill, BASE_TAXONOMY);
    expect(report.haunting).toBe(0.5);
  });

  it("should include drill sources (R-50)", () => {
    const drill = buildDrill();
    const result = buildRunResult();
    const report = debrief(result, drill, BASE_TAXONOMY);
    expect(report.drillSources).toEqual(drill.sources);
  });

  it("should handle empty flags and secrets (R-51)", () => {
    const drill = buildDrill();
    const result = buildRunResult({
      flagsCaught: [],
      flagsMissed: [],
      infoRevealed: [],
    });
    const report = debrief(result, drill, BASE_TAXONOMY);
    expect(report.caughtItems).toHaveLength(0);
    expect(report.missedItems).toHaveLength(0);
    expect(report.infoRevealed).toHaveLength(0);
  });

  it("should handle unknown flag IDs gracefully", () => {
    const drill = buildDrill();
    const result = buildRunResult({
      flagsCaught: ["unknown-flag"],
    });
    const report = debrief(result, drill, BASE_TAXONOMY);
    expect(report.caughtItems).toHaveLength(1);
    const item = report.caughtItems[0];
    if (item) {
      expect(item.name).toContain("Unknown");
    }
  });

  it("should handle unknown secret IDs gracefully", () => {
    const drill = buildDrill();
    const result = buildRunResult({
      infoRevealed: ["unknown-secret"],
    });
    const report = debrief(result, drill, BASE_TAXONOMY);
    expect(report.infoRevealed).toHaveLength(1);
    // Should use id as label if not found
    const entry = report.infoRevealed[0];
    if (entry) {
      expect(entry.label).toBe("unknown-secret");
    }
  });

  it("partial outcome should mention catching some flags (R-45)", () => {
    const drill = buildDrill();
    const result = buildRunResult({ outcome: "partial" });
    const report = debrief(result, drill, BASE_TAXONOMY);
    expect(report.summary).toMatch(/caught some|good effort/i);
  });
});

// Property-based tests
describe("debrief (property-based)", () => {
  const runResultArbitrary = fc.record({
    drillId: fc.string({ minLength: 1, maxLength: 10 }),
    endingId: fc.string({ minLength: 1, maxLength: 10 }),
    outcome: fc.constantFrom("safe", "partial", "scammed") as unknown as fc.Arbitrary<Outcome>,
    flagsCaught: fc.array(fc.string({ minLength: 1, maxLength: 10 }), {
      maxLength: 5,
    }),
    flagsMissed: fc.array(fc.string({ minLength: 1, maxLength: 10 }), {
      maxLength: 5,
    }),
    infoRevealed: fc.array(fc.string({ minLength: 1, maxLength: 10 }), {
      maxLength: 5,
    }),
    haunting: fc.float({ min: 0, max: 1 }),
  }) as unknown as fc.Arbitrary<RunResult>;

  const drillArbitrary = fc.constant(buildDrill());

  it("debrief never throws (P-D1)", () => {
    fc.assert(
      fc.property(runResultArbitrary, drillArbitrary, (result, drill) => {
        expect(() => debrief(result, drill, BASE_TAXONOMY)).not.toThrow();
      })
    );
  });

  it("array lengths match input lengths (P-D2)", () => {
    fc.assert(
      fc.property(runResultArbitrary, drillArbitrary, (result, drill) => {
        const report = debrief(result, drill, BASE_TAXONOMY);
        expect(report.caughtItems.length).toBe(result.flagsCaught.length);
        expect(report.missedItems.length).toBe(result.flagsMissed.length);
        expect(report.infoRevealed.length).toBe(result.infoRevealed.length);
      })
    );
  });

  it("no tip starts with 'You fell for' (P-D3)", () => {
    fc.assert(
      fc.property(runResultArbitrary, drillArbitrary, (result, drill) => {
        const report = debrief(result, drill, BASE_TAXONOMY);
        for (const item of report.missedItems) {
          expect(item.tip).not.toMatch(/^You fell for/i);
        }
      })
    );
  });

  it("empty flags yields empty arrays (P-D4)", () => {
    fc.assert(
      fc.property(drillArbitrary, (drill) => {
        const result = buildRunResult({
          flagsCaught: [],
          flagsMissed: [],
          infoRevealed: [],
        });
        const report = debrief(result, drill, BASE_TAXONOMY);
        expect(report.caughtItems).toHaveLength(0);
        expect(report.missedItems).toHaveLength(0);
        expect(report.infoRevealed).toHaveLength(0);
      })
    );
  });

  it("haunting copied from result (P-D5)", () => {
    fc.assert(
      fc.property(runResultArbitrary, drillArbitrary, (result, drill) => {
        const report = debrief(result, drill, BASE_TAXONOMY);
        expect(report.haunting).toBe(result.haunting);
      })
    );
  });

  it("infoRevealed has matching length with ids and labels (P-D6)", () => {
    fc.assert(
      fc.property(runResultArbitrary, drillArbitrary, (result, drill) => {
        const report = debrief(result, drill, BASE_TAXONOMY);
        expect(report.infoRevealed.length).toBe(result.infoRevealed.length);
        for (const entry of report.infoRevealed) {
          expect(entry).toHaveProperty("id");
          expect(entry).toHaveProperty("label");
        }
      })
    );
  });
});
