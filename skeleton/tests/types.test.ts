/**
 * Compile-time shape tests for types.ts.
 *
 * These tests import every exported type and perform lightweight structural
 * assertions so that:
 *   1. TypeScript confirms the types compile correctly (typecheck gate).
 *   2. Vitest finds at least one test file (test gate).
 *
 * Full behavioural tests are added alongside each module in tasks 3–9.
 */

import { describe, it, expect } from "vitest";
import type {
  Drill,
  Node,
  Choice,
  InspectChoice,
  AnyChoice,
  Ending,
  DrillExit,
  DrillSource,
  SecretsMap,
  Outcome,
  RunState,
  RunResult,
  EngineError,
  EngineResult,
  RedFlag,
  DebriefReport,
  ProgressEntry,
  ProgressMap,
  ValidationError,
  ValidatorJsonOutput,
} from "../src/types.ts";

// ── Helper: assert a value satisfies a type at compile time ───────────────

function typed<T>(value: T): T {
  return value;
}

// ── Outcome ───────────────────────────────────────────────────────────────

describe("Outcome", () => {
  it("accepts the three valid outcome literals", () => {
    const outcomes: Outcome[] = ["safe", "partial", "scammed"];
    expect(outcomes).toHaveLength(3);
  });
});

// ── Choice discriminated union ────────────────────────────────────────────

describe("AnyChoice discriminated union", () => {
  it("narrows correctly with the inspect discriminant", () => {
    const standard: Choice = typed<Choice>({
      label: "Hang up",
      next: "node-b",
    });
    const inspect: InspectChoice = typed<InspectChoice>({
      label: "Check caller ID",
      inspect: true,
      clue: "The number is spoofed.",
    });

    const choices: AnyChoice[] = [standard, inspect];

    let standardCount = 0;
    let inspectCount = 0;
    for (const c of choices) {
      if ("inspect" in c) {
        inspectCount++;
        // TypeScript should know c is InspectChoice here — no 'next'.
        expect(c.inspect).toBe(true);
      } else {
        standardCount++;
        expect(typeof c.next).toBe("string");
      }
    }
    expect(standardCount).toBe(1);
    expect(inspectCount).toBe(1);
  });
});

// ── DrillExit ─────────────────────────────────────────────────────────────

describe("DrillExit", () => {
  it("accepts a minimal exit object", () => {
    const ex: DrillExit = typed<DrillExit>({
      label: "Hang up",
      endings: "safe-end",
    });
    expect(ex.label).toBe("Hang up");
  });
});

// ── Drill ─────────────────────────────────────────────────────────────────

describe("Drill", () => {
  it("constructs a minimal valid drill object", () => {
    const secrets: SecretsMap = { code: "the code we texted you" };
    const source: DrillSource = {
      label: "FTC Impostor Scams",
      url: "https://consumer.ftc.gov/articles/impostor-scams",
    };
    const node: Node = {
      say: "Press 1 to speak with an agent.",
      choices: [
        typed<Choice>({ label: "Press 1", next: "node-b" }),
        typed<InspectChoice>({
          label: "Check caller ID",
          inspect: true,
          catches: ["spoofing"],
        }),
      ],
    };
    const ending: Ending = {
      terminal: true,
      outcome: "safe",
      debrief: "You hung up. Good call.",
    };
    const drill: Drill = typed<Drill>({
      id: "test-drill",
      title: "Test Drill",
      audience: "older-adults",
      channel: "call",
      sources: [source],
      secrets,
      nodes: { start: node },
      endings: { "safe-end": ending },
    });

    expect(drill.id).toBe("test-drill");
    expect(drill.audience).toBe("older-adults"); // free string — no enum
    expect(drill.channel).toBe("call"); // free string — no enum
    expect(drill.secrets["code"]).toBe("the code we texted you");
  });
});

// ── RunState ──────────────────────────────────────────────────────────────

describe("RunState", () => {
  it("constructs a minimal run state", () => {
    const state: RunState = {
      drillId: "test-drill",
      currentNodeId: "start",
      status: "active",
      flagsCaught: [],
      flagsMissed: [],
      infoRevealed: [],
      appliedInspects: [],
      haunting: 0,
    };
    expect(state.haunting).toBe(0);
    expect(state.appliedInspects).toHaveLength(0);
  });
});

// ── RunResult ─────────────────────────────────────────────────────────────

describe("RunResult", () => {
  it("constructs a minimal run result", () => {
    const result: RunResult = {
      drillId: "test-drill",
      endingId: "safe-end",
      outcome: "safe",
      flagsCaught: ["urgency"],
      flagsMissed: [],
      infoRevealed: [],
      haunting: 0,
    };
    expect(result.haunting).toBeGreaterThanOrEqual(0);
    expect(result.haunting).toBeLessThanOrEqual(1);
  });
});

// ── EngineError and EngineResult ──────────────────────────────────────────

describe("EngineResult discriminated union", () => {
  it("narrows to EngineError via kind discriminant", () => {
    const err: EngineError = { kind: "engine-error", message: "oops" };
    const result: EngineResult<RunResult> = err;

    if ("kind" in result && result.kind === "engine-error") {
      expect(result.message).toBe("oops");
    } else {
      throw new Error("Expected EngineError");
    }
  });
});

// ── RedFlag ───────────────────────────────────────────────────────────────

describe("RedFlag", () => {
  it("constructs a flag with required fields", () => {
    const flag: RedFlag = {
      id: "urgency",
      name: "Urgency",
      explanation: "Scammers create a false sense of urgency.",
      source: "https://consumer.ftc.gov/articles/impostor-scams",
    };
    expect(flag.source.startsWith("https://")).toBe(true);
  });
});

// ── DebriefReport ─────────────────────────────────────────────────────────

describe("DebriefReport", () => {
  it("contains haunting and infoRevealed with id/label pairs", () => {
    const report: DebriefReport = {
      summary: "You handled that well.",
      outcome: "safe",
      haunting: 0,
      caughtItems: [],
      missedItems: [],
      infoRevealed: [{ id: "code", label: "the code we texted you" }],
      drillSources: [],
    };
    expect(report.infoRevealed[0]?.id).toBe("code");
    expect(report.infoRevealed[0]?.label).toBe("the code we texted you");
  });
});

// ── ProgressEntry / ProgressMap ───────────────────────────────────────────

describe("ProgressMap", () => {
  it("maps drill IDs to progress entries", () => {
    const map: ProgressMap = {
      "test-drill": typed<ProgressEntry>({
        outcome: "safe",
        completedAt: new Date().toISOString(),
      }),
    };
    expect(map["test-drill"]?.outcome).toBe("safe");
  });
});

// ── ValidatorJsonOutput ───────────────────────────────────────────────────

describe("ValidatorJsonOutput", () => {
  it("constructs a clean output object", () => {
    const err: ValidationError = {
      file: "drills/example.json",
      field: "nodes.start.say",
      message: "say string exceeds 220 characters",
    };
    const out: ValidatorJsonOutput = {
      valid: false,
      files: [{ file: "drills/example.json", errors: [err] }],
    };
    expect(out.valid).toBe(false);
    expect(out.files[0]?.errors[0]?.field).toBe("nodes.start.say");
  });
});
