import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { startRun, applyChoice, exit, endRun } from "../src/engine.ts";
import type {
  Drill,
  Node,
  Choice,
  InspectChoice,
  Ending,
  RunState,
  EngineError,
} from "../src/types.ts";

// Helper to build simple drills for testing
function buildDrill(options: {
  startNode?: boolean;
  nodes?: Record<string, Node>;
  endings?: Record<string, Ending>;
  secrets?: Record<string, string>;
  exit?: { label: string; endings: string; catches?: string[] };
}): Drill {
  const nodes = options.nodes || {
    start: {
      say: "Start",
      choices: [{ label: "Next", next: "end" }],
    },
  };

  const endings = options.endings || {
    end: {
      terminal: true as const,
      outcome: "safe" as const,
      debrief: "You were safe",
    },
  };

  return {
    id: "test-drill",
    title: "Test",
    audience: "all",
    channel: "call",
    sources: [{ label: "FTC", url: "https://ftc.gov" }],
    secrets: options.secrets || {},
    nodes,
    endings,
    exit: options.exit,
  };
}

describe("startRun", () => {
  it("should set status to active, haunting to 0 (R-16)", () => {
    const drill = buildDrill({});
    const state = startRun(drill);
    expect(state.status).toBe("active");
    expect(state.haunting).toBe(0);
  });

  it("should set currentNodeId to first node (R-16)", () => {
    const drill = buildDrill({
      nodes: {
        first: { choices: [{ label: "Go", next: "second" }] },
        second: { choices: [{ label: "End", next: "end" }] },
      },
    });
    const state = startRun(drill);
    expect(state.currentNodeId).toBe("first");
  });

  it("should have empty arrays (R-16)", () => {
    const drill = buildDrill({});
    const state = startRun(drill);
    expect(state.flagsCaught).toEqual([]);
    expect(state.flagsMissed).toEqual([]);
    expect(state.infoRevealed).toEqual([]);
    expect(state.appliedInspects).toEqual([]);
  });
});

describe("applyChoice with standard choices", () => {
  it("should navigate to next node (R-17)", () => {
    const drill = buildDrill({
      nodes: {
        start: { choices: [{ label: "Go", next: "next" }] },
        next: { choices: [{ label: "End", next: "end" }] },
      },
    });
    const state = startRun(drill);
    const result = applyChoice(state, drill, 0);
    expect(result).not.toHaveProperty("kind");
    const newState = result as RunState;
    expect(newState.currentNodeId).toBe("next");
  });

  it("should append catches and misses (R-17)", () => {
    const drill = buildDrill({
      nodes: {
        start: {
          choices: [
            {
              label: "Go",
              next: "end",
              catches: ["flag1"],
              misses: ["flag2"],
            },
          ],
        },
      },
    });
    const state = startRun(drill);
    const result = applyChoice(state, drill, 0);
    const newState = result as RunState;
    expect(newState.flagsCaught).toContain("flag1");
    expect(newState.flagsMissed).toContain("flag2");
  });

  it("should append reveals and update haunting (R-17)", () => {
    const drill = buildDrill({
      nodes: {
        start: {
          choices: [
            { label: "Go", next: "end", reveals: ["secret1", "secret2"] },
          ],
        },
      },
      secrets: { secret1: "Secret 1", secret2: "Secret 2" },
    });
    const state = startRun(drill);
    const result = applyChoice(state, drill, 0);
    const newState = result as RunState;
    expect(newState.infoRevealed).toEqual(["secret1", "secret2"]);
    expect(newState.haunting).toBe(1);
  });

  it("should not mutate input state (R-17)", () => {
    const drill = buildDrill({
      nodes: {
        start: { choices: [{ label: "Go", next: "next" }] },
        next: { choices: [{ label: "End", next: "end" }] },
      },
    });
    const state = startRun(drill);
    const stateBefore = JSON.stringify(state);
    applyChoice(state, drill, 0);
    const stateAfter = JSON.stringify(state);
    expect(stateBefore).toBe(stateAfter);
  });

  it("should detect out of range index (R-20)", () => {
    const drill = buildDrill({});
    const state = startRun(drill);
    const result = applyChoice(state, drill, 999);
    expect(result).toHaveProperty("kind", "engine-error");
  });

  it("should detect on ended state (R-21)", () => {
    const drill = buildDrill({});
    const state = startRun(drill);
    const afterChoice = applyChoice(state, drill, 0) as RunState;
    const endResult = endRun(afterChoice, drill) as never;
    const result = applyChoice(afterChoice, drill, 0);
    expect(result).toHaveProperty("kind", "engine-error");
  });

  it("should set status to ended when next is an ending (R-26)", () => {
    const drill = buildDrill({
      nodes: {
        start: { choices: [{ label: "End", next: "end" }] },
      },
    });
    const state = startRun(drill);
    const result = applyChoice(state, drill, 0);
    const newState = result as RunState;
    expect(newState.status).toBe("ended");
  });
});

describe("applyChoice with inspect choices", () => {
  it("should not change currentNodeId (R-18)", () => {
    const drill = buildDrill({
      nodes: {
        start: {
          choices: [
            { label: "Inspect", inspect: true as const, catches: ["flag1"] },
            { label: "Go", next: "end" },
          ],
        },
      },
    });
    const state = startRun(drill);
    const result = applyChoice(state, drill, 0);
    const newState = result as RunState;
    expect(newState.currentNodeId).toBe("start");
  });

  it("should append catches (R-18)", () => {
    const drill = buildDrill({
      nodes: {
        start: {
          choices: [
            { label: "Inspect", inspect: true as const, catches: ["flag1"] },
            { label: "Go", next: "end" },
          ],
        },
      },
    });
    const state = startRun(drill);
    const result = applyChoice(state, drill, 0);
    const newState = result as RunState;
    expect(newState.flagsCaught).toContain("flag1");
  });

  it("should record inspect index in appliedInspects (R-18)", () => {
    const drill = buildDrill({
      nodes: {
        start: {
          choices: [
            { label: "Inspect", inspect: true as const },
            { label: "Go", next: "end" },
          ],
        },
      },
    });
    const state = startRun(drill);
    const result = applyChoice(state, drill, 0);
    const newState = result as RunState;
    expect(newState.appliedInspects).toContain(0);
  });

  it("should error on reused inspect choice (R-19)", () => {
    const drill = buildDrill({
      nodes: {
        start: {
          choices: [
            { label: "Inspect", inspect: true as const },
            { label: "Go", next: "end" },
          ],
        },
      },
    });
    const state = startRun(drill);
    const after1 = applyChoice(state, drill, 0) as RunState;
    const result = applyChoice(after1, drill, 0);
    expect(result).toHaveProperty("kind", "engine-error");
  });

  it("should reset appliedInspects when navigating (R-18)", () => {
    const drill = buildDrill({
      nodes: {
        start: {
          choices: [
            { label: "Inspect", inspect: true as const },
            { label: "Go", next: "next" },
          ],
        },
        next: {
          choices: [
            { label: "Inspect", inspect: true as const },
            { label: "End", next: "end" },
          ],
        },
      },
    });
    const state = startRun(drill);
    const after1 = applyChoice(state, drill, 0) as RunState;
    expect(after1.appliedInspects).toEqual([0]);
    const after2 = applyChoice(after1, drill, 1) as RunState;
    expect(after2.appliedInspects).toEqual([]); // Reset after navigate
  });
});

describe("exit", () => {
  it("should set status to ended and move to exit ending (R-22)", () => {
    const drill = buildDrill({
      exit: {
        label: "Hang up",
        endings: "end",
      },
    });
    const state = startRun(drill);
    const result = exit(state, drill);
    const newState = result as RunState;
    expect(newState.status).toBe("ended");
    expect(newState.currentNodeId).toBe("end");
  });

  it("should append exit catches (R-22)", () => {
    const drill = buildDrill({
      exit: {
        label: "Hang up",
        endings: "end",
        catches: ["flag1"],
      },
    });
    const state = startRun(drill);
    const result = exit(state, drill);
    const newState = result as RunState;
    expect(newState.flagsCaught).toContain("flag1");
  });

  it("should error when no exit configured (R-23)", () => {
    const drill = buildDrill({ exit: undefined });
    const state = startRun(drill);
    const result = exit(state, drill);
    expect(result).toHaveProperty("kind", "engine-error");
  });

  it("should error on ended state", () => {
    const drill = buildDrill({
      exit: { label: "Hang up", endings: "end" },
    });
    const state = startRun(drill);
    const afterChoice = applyChoice(state, drill, 0) as RunState;
    const result = exit(afterChoice, drill);
    expect(result).toHaveProperty("kind", "engine-error");
  });
});

describe("endRun", () => {
  it("should return RunResult with correct outcome (R-24)", () => {
    const drill = buildDrill({
      nodes: {
        start: { choices: [{ label: "End", next: "end" }] },
      },
      endings: {
        end: {
          terminal: true as const,
          outcome: "safe" as const,
          debrief: "Safe!",
        },
      },
    });
    const state = startRun(drill);
    const afterChoice = applyChoice(state, drill, 0) as RunState;
    const result = endRun(afterChoice, drill);
    if ("kind" in result) {
      throw new Error("Expected RunResult");
    }
    expect(result.outcome).toBe("safe");
  });

  it("should error on non-ended state (R-25)", () => {
    const drill = buildDrill({});
    const state = startRun(drill);
    const result = endRun(state, drill);
    expect(result).toHaveProperty("kind", "engine-error");
  });

  it("should handle auto outcome: scammed if reveals (R-24)", () => {
    const drill = buildDrill({
      nodes: {
        start: { choices: [{ label: "End", next: "end", reveals: ["sec1"] }] },
      },
      endings: {
        end: {
          terminal: true as const,
          outcome: "auto" as const,
          debrief: "Auto outcome",
        },
      },
      secrets: { sec1: "Secret" },
    });
    const state = startRun(drill);
    const afterChoice = applyChoice(state, drill, 0) as RunState;
    const result = endRun(afterChoice, drill);
    if ("kind" in result) {
      throw new Error("Expected RunResult");
    }
    expect(result.outcome).toBe("scammed");
  });

  it("should handle auto outcome: partial if misses (R-24)", () => {
    const drill = buildDrill({
      nodes: {
        start: { choices: [{ label: "End", next: "end", misses: ["flag1"] }] },
      },
      endings: {
        end: {
          terminal: true as const,
          outcome: "auto" as const,
          debrief: "Auto outcome",
        },
      },
    });
    const state = startRun(drill);
    const afterChoice = applyChoice(state, drill, 0) as RunState;
    const result = endRun(afterChoice, drill);
    if ("kind" in result) {
      throw new Error("Expected RunResult");
    }
    expect(result.outcome).toBe("partial");
  });

  it("should handle auto outcome: safe if neither (R-24)", () => {
    const drill = buildDrill({
      nodes: {
        start: { choices: [{ label: "End", next: "end" }] },
      },
      endings: {
        end: {
          terminal: true as const,
          outcome: "auto" as const,
          debrief: "Auto outcome",
        },
      },
    });
    const state = startRun(drill);
    const afterChoice = applyChoice(state, drill, 0) as RunState;
    const result = endRun(afterChoice, drill);
    if ("kind" in result) {
      throw new Error("Expected RunResult");
    }
    expect(result.outcome).toBe("safe");
  });

  it("should include haunting in RunResult (R-24)", () => {
    const drill = buildDrill({
      nodes: {
        start: {
          choices: [{ label: "End", next: "end", reveals: ["sec1"] }],
        },
      },
      endings: {
        end: {
          terminal: true as const,
          outcome: "safe" as const,
          debrief: "Safe",
        },
      },
      secrets: { sec1: "Secret", sec2: "Secret2" },
    });
    const state = startRun(drill);
    const afterChoice = applyChoice(state, drill, 0) as RunState;
    const result = endRun(afterChoice, drill);
    if ("kind" in result) {
      throw new Error("Expected RunResult");
    }
    expect(result.haunting).toBe(0.5);
  });
});

describe("haunting (R-28)", () => {
  it("should be 0 when no secrets", () => {
    const drill = buildDrill({
      nodes: {
        start: { choices: [{ label: "End", next: "end", reveals: [] }] },
      },
      secrets: {},
    });
    const state = startRun(drill);
    const after = applyChoice(state, drill, 0) as RunState;
    expect(after.haunting).toBe(0);
  });

  it("should be monotonically non-decreasing", () => {
    const drill = buildDrill({
      nodes: {
        start: {
          choices: [{ label: "Go", next: "next", reveals: ["s1"] }],
        },
        next: {
          choices: [{ label: "End", next: "end", reveals: ["s2"] }],
        },
      },
      secrets: { s1: "1", s2: "2", s3: "3" },
    });
    const s1 = startRun(drill);
    expect(s1.haunting).toBe(0);
    const s2 = applyChoice(s1, drill, 0) as RunState;
    expect(s2.haunting).toBeGreaterThanOrEqual(s1.haunting);
    const s3 = applyChoice(s2, drill, 0) as RunState;
    expect(s3.haunting).toBeGreaterThanOrEqual(s2.haunting);
  });

  it("should be clamped to [0, 1]", () => {
    const drill = buildDrill({
      nodes: {
        start: { choices: [{ label: "End", next: "end", reveals: ["s1"] }] },
      },
      secrets: { s1: "1" },
    });
    const state = startRun(drill);
    const after = applyChoice(state, drill, 0) as RunState;
    expect(after.haunting).toBeGreaterThanOrEqual(0);
    expect(after.haunting).toBeLessThanOrEqual(1);
  });
});

// Property-based tests
describe("engine (property-based)", () => {
  const drillArbitrary = fc.record({
    id: fc.string({ minLength: 1, maxLength: 20 }),
    title: fc.string({ minLength: 1, maxLength: 20 }),
    audience: fc.string({ minLength: 1, maxLength: 10 }),
    channel: fc.string({ minLength: 1, maxLength: 10 }),
    sources: fc.array(
      fc.record({
        label: fc.string({ minLength: 1, maxLength: 20 }),
        url: fc.string({ minLength: 8, maxLength: 50 }).map((s) => `https://${s}`),
      }),
      { minLength: 1 }
    ),
    secrets: fc.dictionary(
      fc.string({ minLength: 1, maxLength: 20 }),
      fc.string({ minLength: 1, maxLength: 20 }),
      { maxKeys: 5 }
    ),
    nodes: fc.dictionary(
      fc.string({ minLength: 1, maxLength: 10 }),
      fc.record({
        say: fc.option(fc.string({ maxLength: 100 })),
        choices: fc.array(
          fc.oneof(
            fc.record({
              label: fc.string({ minLength: 1, maxLength: 20 }),
              next: fc.string({ minLength: 1, maxLength: 10 }),
              reveals: fc.option(
                fc.array(
                  fc.string({ minLength: 1, maxLength: 10 }),
                  { maxLength: 2 }
                )
              ),
              catches: fc.option(
                fc.array(
                  fc.string({ minLength: 1, maxLength: 10 }),
                  { maxLength: 2 }
                )
              ),
              misses: fc.option(
                fc.array(
                  fc.string({ minLength: 1, maxLength: 10 }),
                  { maxLength: 2 }
                )
              ),
            }),
            fc.record({
              label: fc.string({ minLength: 1, maxLength: 20 }),
              inspect: fc.constant(true),
              catches: fc.option(
                fc.array(
                  fc.string({ minLength: 1, maxLength: 10 }),
                  { maxLength: 2 }
                )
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
        debrief: fc.string({ minLength: 1, maxLength: 100 }),
      }),
      { minKeys: 1, maxKeys: 3 }
    ),
  }) as unknown as fc.Arbitrary<Drill>;

  it("should start run successfully on any drill (P-E1)", () => {
    fc.assert(
      fc.property(drillArbitrary, (drill) => {
        const state = startRun(drill);
        expect(state.status).toBe("active");
        expect(state.haunting).toBe(0);
      })
    );
  });

  it("should never throw on applyChoice (P-E8)", () => {
    fc.assert(
      fc.property(drillArbitrary, fc.integer({ min: -10, max: 100 }), (drill, idx) => {
        const state = startRun(drill);
        expect(() => applyChoice(state, drill, idx)).not.toThrow();
      })
    );
  });

  it("haunting should be monotonically non-decreasing (P-E7)", () => {
    fc.assert(
      fc.property(drillArbitrary, (drill) => {
        let state = startRun(drill);
        const prevHaunting = state.haunting;
        const result = applyChoice(state, drill, 0);
        if ("kind" in result && result.kind === "engine-error") {
          return; // skip on error
        }
        const newState = result as RunState;
        expect(newState.haunting).toBeGreaterThanOrEqual(prevHaunting);
        expect(newState.haunting).toBeGreaterThanOrEqual(0);
        expect(newState.haunting).toBeLessThanOrEqual(1);
      })
    );
  });
});
