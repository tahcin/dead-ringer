import type {
  Drill,
  RunState,
  RunStatus,
  RunResult,
  EngineError,
  EngineResult,
  Choice,
  InspectChoice,
  AnyChoice,
} from "./types.ts";

/**
 * Start a new drill run with the given drill.
 * Returns a RunState with status "active", at the start node, with zero haunting.
 */
export function startRun(drill: Drill): RunState {
  const startNodeId = Object.keys(drill.nodes)[0];
  if (!startNodeId) {
    return {
      kind: "engine-error",
      message: "Drill has no nodes",
    } as unknown as RunState; // This should never happen in practice
  }

  return {
    drillId: drill.id,
    currentNodeId: startNodeId,
    status: "active" as const,
    flagsCaught: [],
    flagsMissed: [],
    infoRevealed: [],
    appliedInspects: [],
    haunting: 0,
  };
}

/**
 * Check if a choice is an inspect choice.
 */
function isInspectChoice(choice: AnyChoice): choice is InspectChoice {
  return "inspect" in choice && choice.inspect === true;
}

/**
 * Compute haunting: fraction of secrets revealed, clamped to [0, 1].
 */
function computeHaunting(infoRevealed: string[], drill: Drill): number {
  const totalSecrets = Object.keys(drill.secrets).length;
  if (totalSecrets === 0) return 0;
  const fraction = infoRevealed.length / totalSecrets;
  return Math.max(0, Math.min(1, fraction));
}

/**
 * Apply a choice to the current state.
 * - Inspect choice: records the catch flags, marks the choice as used, returns same node.
 * - Standard choice: navigates to the next node, records catches/misses/reveals, updates haunting.
 * Returns a new state (old state unchanged) or an EngineError.
 */
export function applyChoice(
  state: RunState,
  drill: Drill,
  choiceIndex: number
): EngineResult<RunState> {
  // Check if run is already ended
  if (state.status === "ended") {
    return {
      kind: "engine-error" as const,
      message: "Run has already ended",
    };
  }

  // Look up current node
  const node = drill.nodes[state.currentNodeId];
  if (!node) {
    return {
      kind: "engine-error" as const,
      message: `Current node '${state.currentNodeId}' not found in drill`,
    };
  }

  // Validate choice index
  if (choiceIndex < 0 || choiceIndex >= node.choices.length) {
    return {
      kind: "engine-error" as const,
      message: `Choice index ${choiceIndex} is out of range (0–${node.choices.length - 1})`,
    };
  }

  const choice = node.choices[choiceIndex];
  if (!choice) {
    return {
      kind: "engine-error" as const,
      message: `Choice at index ${choiceIndex} is undefined`,
    };
  }

  // Inspect branch
  if (isInspectChoice(choice)) {
    // Check if already used
    if (state.appliedInspects.includes(choiceIndex)) {
      return {
        kind: "engine-error" as const,
        message: `Inspect choice ${choiceIndex} has already been used in this node`,
      };
    }

    // Build new state: append catches, record inspect index
    return {
      drillId: state.drillId,
      currentNodeId: state.currentNodeId,
      status: state.status,
      flagsCaught: [...state.flagsCaught, ...(choice.catches ?? [])],
      flagsMissed: [...state.flagsMissed],
      infoRevealed: [...state.infoRevealed],
      appliedInspects: [...state.appliedInspects, choiceIndex],
      haunting: state.haunting,
    };
  }

  // Standard choice branch
  const standardChoice = choice as Choice;

  // Build new accumulated arrays
  const newFlagsCaught = [
    ...state.flagsCaught,
    ...(standardChoice.catches ?? []),
  ];
  const newFlagsMissed = [
    ...state.flagsMissed,
    ...(standardChoice.misses ?? []),
  ];
  const newInfoRevealed = [
    ...state.infoRevealed,
    ...(standardChoice.reveals ?? []),
  ];

  // Compute new haunting
  const newHaunting = computeHaunting(newInfoRevealed, drill);

  // Determine new status
  const isEnding = standardChoice.next in drill.endings;
  const newStatus: RunStatus = isEnding ? "ended" : "active";

  return {
    drillId: state.drillId,
    currentNodeId: standardChoice.next,
    status: newStatus,
    flagsCaught: newFlagsCaught,
    flagsMissed: newFlagsMissed,
    infoRevealed: newInfoRevealed,
    appliedInspects: [], // Reset when navigating to new node
    haunting: newHaunting,
  };
}

/**
 * Exit the drill via the configured exit button.
 * Sets status to "ended", moves to the exit ending, and appends exit catches.
 * Returns an error if no exit is configured or run is already ended.
 */
export function exit(state: RunState, drill: Drill): EngineResult<RunState> {
  // Check if run is already ended
  if (state.status === "ended") {
    return {
      kind: "engine-error" as const,
      message: "Run has already ended",
    };
  }

  // Check if exit is configured
  if (!drill.exit) {
    return {
      kind: "engine-error" as const,
      message: "No exit is configured for this drill",
    };
  }

  return {
    drillId: state.drillId,
    currentNodeId: drill.exit.endings,
    status: "ended" as const,
    flagsCaught: [...state.flagsCaught, ...(drill.exit.catches ?? [])],
    flagsMissed: [...state.flagsMissed],
    infoRevealed: [...state.infoRevealed],
    appliedInspects: [],
    haunting: state.haunting,
  };
}

/**
 * End the run at a terminal node.
 * Returns a RunResult with the outcome from the ending or computed if "auto".
 * Returns an error if the state is not at a terminal node or if status is not "ended".
 */
export function endRun(
  state: RunState,
  drill: Drill
): EngineResult<RunResult> {
  // Check if status is ended
  if (state.status !== "ended") {
    return {
      kind: "engine-error" as const,
      message: "Cannot end a run that is not at a terminal node",
    };
  }

  // Look up ending
  const ending = drill.endings[state.currentNodeId];
  if (!ending) {
    return {
      kind: "engine-error" as const,
      message: `Ending '${state.currentNodeId}' not found in drill`,
    };
  }

  // Compute outcome if "auto"
  let outcome = ending.outcome;
  if (outcome === "auto") {
    if (state.infoRevealed.length > 0) {
      outcome = "scammed";
    } else if (state.flagsMissed.length > 0) {
      outcome = "partial";
    } else {
      outcome = "safe";
    }
  }

  return {
    drillId: state.drillId,
    endingId: state.currentNodeId,
    outcome,
    flagsCaught: state.flagsCaught,
    flagsMissed: state.flagsMissed,
    infoRevealed: state.infoRevealed,
    haunting: state.haunting,
  };
}

/**
 * Type guard to check if a value is an EngineError.
 */
export function isEngineError(x: unknown): x is EngineError {
  return (
    typeof x === "object" &&
    x !== null &&
    "kind" in x &&
    x.kind === "engine-error" &&
    "message" in x &&
    typeof x.message === "string"
  );
}
