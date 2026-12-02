// Re-export all public API from @dead-ringer/skeleton

// Types
export type {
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
  RunStatus,
  RunResult,
  EngineError,
  EngineResult,
  RedFlag,
  DebriefReport,
  DebriefCaughtItem,
  DebriefMissedItem,
  ProgressEntry,
  ProgressMap,
  CaptionEvent,
  CaptionListener,
  SpeakOptions,
  ValidationError,
  ValidatorJsonOutput,
} from "./types.ts";

// Engine
export { startRun, applyChoice, endRun, exit as exitRun, isEngineError } from "./engine.ts";

// Taxonomy
export { BASE_TAXONOMY, mergeTaxonomy } from "./taxonomy.ts";

// Debrief
export { debrief } from "./debrief.ts";

// Progress
export { recordCompletion, getProgress, clearProgress } from "./progress.ts";

// Speech
export { createSpeaker } from "./speech.ts";

// UI helpers
export { h, mount, icon, pref, announcer } from "./ui/dom.ts";

// Validator rules (for advanced use)
export {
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
} from "./validator/rules.ts";