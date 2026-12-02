// Walk every path through a drill using the real engine, so a drill author (or Kiro)
// can see every way a person could play it before anyone does.
import { startRun, applyChoice, exit, endRun, isEngineError } from "../engine.ts";
import type { Drill, RunState, AnyChoice } from "../types.ts";

export interface WalkedPath {
  steps: string[];            // choice labels in order, "[exit] Hang up" for the safe exit
  endingId: string;
  outcome: string;
  flagsCaught: string[];
  flagsMissed: string[];
  revealed: string[];
}

export interface WalkReport {
  drillId: string;
  paths: WalkedPath[];
  truncated: boolean;
  outcomes: Record<string, number>;
  /** Flags that appear in the drill but can never be caught on any path. */
  neverCatchable: string[];
  /** Flags that appear in the drill but can never be missed on any path (the debrief can't teach them). */
  neverMissable: string[];
  /** True when every node offers the exit and the exit always ends safely. */
  exitAlwaysSafe: boolean | null;
}

const isInspect = (c: AnyChoice): boolean => "inspect" in c && c.inspect === true;

export function walkPaths(drill: Drill, limit = 2000): WalkReport {
  const paths: WalkedPath[] = [];
  let truncated = false;
  let exitAlwaysSafe: boolean | null = drill.exit ? true : null;

  const finish = (state: RunState, steps: string[]) => {
    const result = endRun(state, drill);
    if (isEngineError(result)) return;
    paths.push({
      steps,
      endingId: result.endingId,
      outcome: result.outcome,
      flagsCaught: [...new Set(result.flagsCaught)],
      flagsMissed: [...new Set(result.flagsMissed)],
      revealed: [...new Set(result.infoRevealed)],
    });
  };

  const visit = (state: RunState, steps: string[], depth: number) => {
    if (paths.length >= limit || depth > 64) {
      truncated = true;
      return;
    }
    const node = drill.nodes[state.currentNodeId];
    if (!node) return;

    // Inspect moves first: apply every inspect choice once, as a careful person would.
    let s = state;
    const looked: string[] = [];
    node.choices.forEach((c, i) => {
      if (!isInspect(c)) return;
      const next = applyChoice(s, drill, i);
      if (!isEngineError(next)) {
        s = next;
        looked.push(`[inspect] ${c.label}`);
      }
    });

    if (drill.exit) {
      const out = exit(state, drill);
      if (isEngineError(out)) exitAlwaysSafe = false;
      else {
        const r = endRun(out, drill);
        if (isEngineError(r) || r.outcome !== "safe") exitAlwaysSafe = false;
      }
    }

    node.choices.forEach((c, i) => {
      if (isInspect(c)) return;
      // Two variants: with and without the inspect moves, so both "careful" and "rushed" paths show up.
      for (const [base, prefix] of looked.length ? [[state, []], [s, looked]] as const : [[state, []]] as const) {
        const next = applyChoice(base, drill, i);
        if (isEngineError(next)) continue;
        const nextSteps = [...steps, ...prefix, c.label];
        if (next.status === "ended") finish(next, nextSteps);
        else visit(next, nextSteps, depth + 1);
      }
    });
  };

  visit(startRun(drill), [], 0);

  const used = new Set<string>();
  for (const n of Object.values(drill.nodes)) {
    for (const c of n.choices) {
      for (const f of c.catches ?? []) used.add(f);
      if (!isInspect(c)) for (const f of (c as { misses?: string[] }).misses ?? []) used.add(f);
    }
  }
  const caught = new Set(paths.flatMap((p) => p.flagsCaught));
  const missed = new Set(paths.flatMap((p) => p.flagsMissed));
  const outcomes: Record<string, number> = {};
  for (const p of paths) outcomes[p.outcome] = (outcomes[p.outcome] ?? 0) + 1;

  return {
    drillId: drill.id,
    paths,
    truncated,
    outcomes,
    neverCatchable: [...used].filter((f) => !caught.has(f)),
    neverMissable: [...used].filter((f) => !missed.has(f)),
    exitAlwaysSafe,
  };
}
