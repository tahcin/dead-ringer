// Shared types for @dead-ringer/skeleton.
// All logic lives in separate modules; this file is pure data declarations.

// ── Drill schema ──────────────────────────────────────────────────────────

// 'audience' and 'channel' are free strings; apps declare their own allowed
// values. The skeleton does not define enums for them.

export type Outcome = "safe" | "partial" | "scammed" | "auto";

export interface DrillSource {
  label: string;
  url: string; // must begin with "https://"
}

/** Secrets map: id → plain label (e.g. { code: "the code we texted you" }) */
export type SecretsMap = Record<string, string>;

/** A standard navigating choice, which always has `next`. */
export interface Choice {
  label: string; // ≤ 60 chars
  next: string; // node ID or ending ID
  reveals?: string[]; // secret IDs; each must exist in drill.secrets
  catches?: string[]; // red-flag IDs
  misses?: string[]; // red-flag IDs
}

/** An inspect choice: does NOT navigate, may reveal a clue and catch flags. */
export interface InspectChoice {
  label: string; // ≤ 60 chars
  inspect: true; // discriminant
  clue?: string; // optional hint text shown to the user
  catches?: string[]; // red-flag IDs caught by inspecting
  // no 'next'
}

export type AnyChoice = Choice | InspectChoice;

export interface Node {
  /** Opaque app-defined object; not checked for length or readability. */
  content?: unknown;
  /** Optional spoken/displayed line; < 220 chars, FK grade ≤ max (default 8). */
  say?: string;
  /** Must contain at least one non-inspect choice. */
  choices: AnyChoice[];
}

export interface Ending {
  terminal: true;
  outcome: Outcome;
  debrief: string; // ≤ 300 chars, plain language
}

export interface DrillExit {
  label: string; // button label for the app
  endings: string; // must reference an ending with outcome "safe"
  catches?: string[]; // red-flag IDs recorded when the user exits
}

export interface Drill {
  id: string; // kebab-case
  title: string; // ≤ 60 chars
  audience: string; // free string; apps validate their own values
  channel: string; // free string; apps validate their own values
  sources: DrillSource[]; // non-empty
  secrets: SecretsMap; // may be empty {}
  nodes: Record<string, Node>;
  endings: Record<string, Ending>;
  exit?: DrillExit; // optional always-available safe exit
}

// ── Engine state ──────────────────────────────────────────────────────────

export type RunStatus = "active" | "ended";

export interface RunState {
  drillId: string;
  currentNodeId: string;
  status: RunStatus;
  flagsCaught: string[]; // red-flag IDs accumulated so far
  flagsMissed: string[];
  infoRevealed: string[]; // secret IDs accumulated so far
  /** Choice indices already used as inspect within the current node visit. */
  appliedInspects: number[];
  /** infoRevealed.length / totalSecrets, clamped to [0, 1]. */
  haunting: number;
}

export interface RunResult {
  drillId: string;
  endingId: string;
  outcome: Outcome;
  flagsCaught: string[];
  flagsMissed: string[];
  infoRevealed: string[]; // secret IDs revealed during the run
  haunting: number; // final fraction of secrets revealed, in [0, 1]
}

// ── Engine error ──────────────────────────────────────────────────────────

export interface EngineError {
  kind: "engine-error";
  message: string; // user-readable
}

export type EngineResult<T> = T | EngineError;

// ── Red-flag taxonomy ─────────────────────────────────────────────────────

export interface RedFlag {
  id: string;
  name: string;
  explanation: string;
  source: string; // https:// URL
}

// ── Debrief ───────────────────────────────────────────────────────────────

export interface DebriefCaughtItem {
  flagId: string;
  name: string;
  explanation: string;
  sourceUrl: string;
}

export interface DebriefMissedItem {
  flagId: string;
  name: string;
  tip: string; // "Here's what to look for: …"
  sourceUrl: string;
}

export interface DebriefReport {
  summary: string;
  outcome: Outcome;
  haunting: number; // fraction of secrets revealed, from RunResult
  caughtItems: DebriefCaughtItem[];
  missedItems: DebriefMissedItem[];
  infoRevealed: { id: string; label: string }[]; // resolved from drill.secrets
  drillSources: DrillSource[];
}

// ── Progress ──────────────────────────────────────────────────────────────

export interface ProgressEntry {
  outcome: Outcome;
  completedAt: string; // ISO 8601
}

export type ProgressMap = Record<string, ProgressEntry>;

// ── Speech helper ─────────────────────────────────────────────────────────

export type CaptionEventType = "start" | "end";

export interface CaptionEvent {
  type: CaptionEventType;
  text: string;
}

export type CaptionListener = (event: CaptionEvent) => void;

export interface SpeakOptions {
  rate?: number; // default 1.0
  voiceHint?: "female" | "male"; // prefer a voice that matches this hint
  mood?: "calm" | "warm" | "urgent" | "stern" | "crying"; // nudges rate and pitch
  voiceName?: string; // explicit voice name; overrides voiceHint
}

// ── Validator output ──────────────────────────────────────────────────────

export interface ValidationError {
  file: string;
  field: string; // e.g. "nodes.start.choices[0].catches[1]"
  message: string; // human-readable; never an error code
}

export interface ValidatorJsonOutput {
  valid: boolean;
  files: Array<{
    file: string;
    errors: ValidationError[];
  }>;
}
