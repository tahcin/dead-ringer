# Design: drill-skeleton

Scope: `skeleton/src/` and `skeleton/tests/`. No app code.

---

## 1. TypeScript types (`skeleton/src/types.ts`)

```ts
// ── Drill schema ──────────────────────────────────────────────────────────

// 'audience' and 'channel' are free strings; apps declare their own allowed
// values. The skeleton does not define enums for them.

export type Outcome = "safe" | "partial" | "scammed";

export interface DrillSource {
  label: string;
  url:   string;         // must begin with "https://"
}

// Secrets map: id → plain label (e.g. { code: "the code we texted you" })
export type SecretsMap = Record<string, string>;

export interface Choice {
  label:    string;      // ≤ 60 chars; also checked for FK readability
  next:     string;      // node ID or ending ID - present only on standard choices
  reveals?: string[];    // secret IDs; each must exist in drill.secrets
  catches?: string[];    // red-flag IDs
  misses?:  string[];    // red-flag IDs; standard choices only
}

export interface InspectChoice {
  label:    string;      // ≤ 60 chars; also checked for FK readability
  inspect:  true;        // discriminant
  clue?:    string;      // optional hint text shown to the user
  catches?: string[];    // red-flag IDs caught by inspecting
  // no 'next' - inspect choices do not navigate
}

export type AnyChoice = Choice | InspectChoice;

export interface Node {
  content?: unknown;     // opaque app-defined object; not checked for length or readability
  say?:     string;      // optional spoken line; < 220 chars, FK grade ≤ max (default 8)
  choices:  AnyChoice[]; // must contain at least one non-inspect choice
}

export interface Ending {
  terminal: true;
  outcome:  Outcome | "auto";
  debrief:  string;      // ≤ 300 chars, plain language
}

export interface DrillExit {
  label:    string;      // button label for the app
  endings:  string;      // must reference an ending with outcome "safe"
  catches?: string[];    // red-flag IDs recorded when the user exits
}

export interface Drill {
  id:       string;        // kebab-case
  title:    string;        // ≤ 60 chars
  audience: string;        // free string; apps validate their own values
  channel:  string;        // free string; apps validate their own values
  sources:  DrillSource[]; // non-empty
  secrets:  SecretsMap;    // may be empty {}
  nodes:    Record<string, Node>;
  endings:  Record<string, Ending>;
  exit?:    DrillExit;     // optional always-available safe exit
}

// ── Engine state ──────────────────────────────────────────────────────────

export type RunStatus = "active" | "ended";

export interface RunState {
  drillId:        string;
  currentNodeId:  string;
  status:         RunStatus;
  flagsCaught:    string[];  // red-flag IDs accumulated so far
  flagsMissed:    string[];
  infoRevealed:   string[];  // secret IDs accumulated so far
  appliedInspects: number[]; // choice indices already used as inspect within current node
  haunting:       number;    // infoRevealed.length / totalSecrets, in [0, 1]
}

export interface RunResult {
  drillId:      string;
  endingId:     string;
  outcome:      Outcome;
  flagsCaught:  string[];
  flagsMissed:  string[];
  infoRevealed: string[];  // secret IDs revealed during the run
  haunting:     number;    // final fraction of secrets revealed, in [0, 1]
}

// ── Engine error ──────────────────────────────────────────────────────────

export interface EngineError {
  kind:    "engine-error";
  message: string;         // user-readable
}

export type EngineResult<T> = T | EngineError;

// ── Red-flag taxonomy ─────────────────────────────────────────────────────

export interface RedFlag {
  id:          string;
  name:        string;
  explanation: string;
  source:      string;   // https:// URL
}

// ── Debrief ───────────────────────────────────────────────────────────────

export interface DebriefCaughtItem {
  flagId:      string;
  name:        string;
  explanation: string;
  sourceUrl:   string;
}

export interface DebriefMissedItem {
  flagId:    string;
  name:      string;
  tip:       string;     // "Here's what to look for: …"
  sourceUrl: string;
}

export interface DebriefReport {
  summary:      string;
  outcome:      Outcome;
  haunting:     number;        // fraction of secrets revealed, from RunResult
  caughtItems:  DebriefCaughtItem[];
  missedItems:  DebriefMissedItem[];
  infoRevealed: { id: string; label: string }[]; // resolved from drill.secrets
  drillSources: DrillSource[];
}

// ── Progress ──────────────────────────────────────────────────────────────

export interface ProgressEntry {
  outcome:     Outcome;
  completedAt: string;   // ISO 8601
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
  rate?:      number;    // default 1.0
  voiceName?: string;    // default: first available
}

// ── Validator output ──────────────────────────────────────────────────────

export interface ValidationError {
  file:    string;
  field:   string;   // e.g. "nodes.start.choices[0].catches[1]"
  message: string;   // human-readable; never an error code
}

export interface ValidatorJsonOutput {
  valid: boolean;
  files: Array<{
    file:   string;
    errors: ValidationError[];
  }>;
}
```

**Design notes**

- `audience` and `channel` are plain `string` fields. The skeleton places no enum constraint on them; each app validates its own allowed values in its own build or config layer.
- `Choice` and `InspectChoice` are discriminated by `inspect: true`. Use `AnyChoice` where either is acceptable; narrow with `"inspect" in choice` to distinguish them.
- `secrets` replaces the old typed `RevealedInfo` enum. `infoRevealed` on `RunState` and `RunResult` is now `string[]` of secret IDs; `DebriefReport.infoRevealed` resolves each ID to its plain label via `drill.secrets`.
- `haunting` is derived on every `applyChoice` call: `infoRevealed.length / Object.keys(drill.secrets).length`, clamped to `[0, 1]`. When `secrets` is empty the value is always `0`.
- `appliedInspects` tracks which choice indices have been used as inspect choices within the current node visit. It is reset to `[]` whenever `currentNodeId` changes.
- All fields are plain data - no classes, no methods. The engine, debrief, and progress modules are pure functions that accept and return these types.
- `EngineResult<T>` is a discriminated union: callers check `result.kind === "engine-error"` to handle errors without exceptions.
- `Node` and `Ending` are intentionally separate records (not a union) so the validator and engine can look them up independently.

---

## 2. Module boundaries

```
skeleton/src/
├── types.ts          read-only types; no logic
├── taxonomy.ts       exports BASE_TAXONOMY: readonly RedFlag[] and mergeTaxonomy()
├── engine.ts         imports types, taxonomy; no DOM, no I/O
├── debrief.ts        imports types, taxonomy; pure function
├── validator/
│   ├── rules.ts      imports types, taxonomy; pure functions
│   └── index.ts      CLI entry; imports rules; calls process.exit
├── speech.ts         wraps window.speechSynthesis; no imports from engine/debrief/validator
└── progress.ts       wraps localStorage; no imports from engine/debrief/validator
```

**Dependency rules (enforced by convention, verifiable by grep)**

- `types.ts` has zero imports from this package.
- `taxonomy.ts` imports only from `types.ts`.
- `engine.ts` imports from `types.ts` and `taxonomy.ts`; never from DOM APIs.
- `debrief.ts` imports from `types.ts` and `taxonomy.ts`; never from `engine.ts`.
- `validator/rules.ts` imports from `types.ts` and `taxonomy.ts`.
- `validator/index.ts` imports from `validator/rules.ts`; uses `fs` (Node) and `process`.
- `speech.ts` imports from `types.ts` only; never from `engine`, `debrief`, or `validator`.
- `progress.ts` imports from `types.ts` only; never from `engine`, `debrief`, or `validator`.

---

## 3. Engine algorithm (`engine.ts`)

### `startRun(drill: Drill): RunState`

1. Take the first key of `drill.nodes` as the start node ID.
2. Compute `totalSecrets = Object.keys(drill.secrets).length`.
3. Return `{ drillId: drill.id, currentNodeId: startId, status: "active", flagsCaught: [], flagsMissed: [], infoRevealed: [], appliedInspects: [], haunting: 0 }`.

### `applyChoice(state: RunState, drill: Drill, choiceIndex: number): EngineResult<RunState>`

1. If `state.status === "ended"` → return `EngineError("Run has already ended")`.
2. Look up `node = drill.nodes[state.currentNodeId]`. If absent → return `EngineError`.
3. If `choiceIndex < 0 || choiceIndex >= node.choices.length` → return `EngineError("Choice index N is out of range")`.
4. `choice = node.choices[choiceIndex]`.
5. **Inspect branch** (`"inspect" in choice && choice.inspect === true`):
   a. If `state.appliedInspects` contains `choiceIndex` → return `EngineError("Inspect choice N has already been used")`.
   b. Build new state: spread existing arrays, append `choice.catches` to `flagsCaught`, add `choiceIndex` to `appliedInspects`. `currentNodeId` and `haunting` are unchanged.
   c. Return new `RunState` (old state untouched).
6. **Standard branch**:
   a. Build new accumulated arrays by spreading existing + choice additions (treat missing arrays as empty).
   b. Compute new `infoRevealed` by appending `choice.reveals ?? []`.
   c. Compute `totalSecrets = Object.keys(drill.secrets).length`; compute `haunting = totalSecrets > 0 ? newInfoRevealed.length / totalSecrets : 0`; clamp to `[0, 1]`.
   d. Reset `appliedInspects` to `[]` (node is changing).
   e. Determine `status`: if `choice.next` is a key in `drill.endings` → `"ended"`, else `"active"`.
   f. Return new `RunState` (old state untouched - no mutation).

### `exit(state: RunState, drill: Drill): EngineResult<RunState>`

1. If `state.status === "ended"` → return `EngineError("Run has already ended")`.
2. If `drill.exit` is undefined → return `EngineError("No exit is configured for this drill")`.
3. Append `drill.exit.catches ?? []` to `flagsCaught`.
4. Return new `RunState` with `status: "ended"`, `currentNodeId: drill.exit.endings`, updated `flagsCaught`, and unchanged `haunting`.

### `endRun(state: RunState, drill: Drill): EngineResult<RunResult>`

1. If `state.status !== "ended"` → return `EngineError("Cannot end a run that is not at a terminal node")`.
2. Look up `ending = drill.endings[state.currentNodeId]`. If absent → return `EngineError`.
3. Return `RunResult` with `outcome`, accumulated arrays, `endingId`, and `haunting`.

**Invariants** (each maps to a property-based test - see §6):

- `startRun` always produces a valid `RunState` for any structurally valid `Drill`.
- `applyChoice` on a valid state with a valid non-inspect choice always produces a valid `RunState` (never throws, never mutates input).
- `applyChoice` on a valid inspect choice that has not yet been used in this visit always produces a valid `RunState` without changing `currentNodeId`.
- `flagsCaught` and `flagsMissed` only grow; they never shrink across a chain of `applyChoice` calls.
- `haunting` is monotonically non-decreasing and always within `[0, 1]`.
- A run either reaches `status === "ended"` or returns an `EngineError`; it cannot loop forever because each standard-choice call advances `currentNodeId` to a new node (the validator guarantees the drill graph has no exitless cycles).

---

## 4. Validator algorithm (`validator/rules.ts` + `validator/index.ts`)

### Rule execution order

Each rule is a pure function `(drill: Drill, raw: unknown) => ValidationError[]`. The index runs them in order and collects all errors before exiting, so authors see every problem at once.

```
 1. parseSchema        – JSON → Drill or list of schema errors;
                         accepts any string for 'audience' and 'channel'
 2. checkRefs          – every standard choice.next exists in nodes ∪ endings;
                         inspect choices skipped (no 'next')
 3. checkReachability  – BFS from start node using standard choice edges only;
                         inspect choices excluded from traversal
 4. checkNoExitCycles  – reverse BFS from endings (standard edges only)
 5. checkSafeEnding    – at least one ending with outcome "safe"
 6. checkTaxonomy      – every catches/misses ID in taxonomy
 7. checkSecretRefs    – every reveals ID exists in drill.secrets
 8. checkLength        – say strings < 220 chars (all channels); choice labels ≤ 60 chars
 9. checkReadability   – FK grade ≤ configurable max (default 8.0) for say strings
                         and choice labels; opaque content not checked
10. checkSources       – sources non-empty, all URLs https://
11. checkExit          – if exit defined: exit.endings exists and has outcome "safe"
```

### Reachability - BFS (rule 3, requirement R-31)

```
visited = new Set<string>
queue   = [startNodeId]
while queue not empty:
  id = queue.shift()
  visited.add(id)
  node = drill.nodes[id]
  if node is undefined: skip (rule 2 already caught this)
  for each choice in node.choices:
    if "inspect" in choice: skip   // inspect choices excluded
    if choice.next not in visited: queue.push(choice.next)
unreachable = Object.keys(drill.nodes).filter(id => !visited.has(id))
```

Report each unreachable node as a separate `ValidationError`.

### Cycle-with-no-exit detection - reverse BFS (rule 4, requirement R-32)

Preferred approach: perform a reverse-reachability pass from all ending nodes, traversing standard choice edges in reverse. Any non-terminal node not reached by that reverse pass cannot reach an ending → error. Inspect-choice edges are excluded.

### Flesch-Kincaid grade level formula (requirements R-36, R-37)

```
FK = 0.39 × (words / sentences) + 11.8 × (syllables / words) − 15.59
```

- Count sentences: split on `.`, `?`, `!`; ignore empty segments.
- Count words: split on whitespace; ignore empty tokens.
- Count syllables per word: count vowel groups (`[aeiouy]+`, case-insensitive); minimum 1 per word.
- Clamp: if `sentences === 0` or `words === 0`, treat grade as 0 (no error).
- Error if `FK > configuredMax` (default `8.0`).
- Apply to: `node.say` strings and all choice `label` strings. Do **not** apply to `node.content`.

The readability limit is configurable via an optional `config` parameter on the validator entry point (or a config file), defaulting to `{ maxGrade: 8.0 }`.

### Validation error shape

```ts
interface ValidationError {
  file:    string;
  field:   string;   // e.g. "nodes.start.choices[0].catches[1]"
  message: string;   // human-readable; never an error code
}
```

### CLI entry (`validator/index.ts`)

```
1. Parse argv: check for --json flag.
2. Glob all **/drills/**/*.json from process.argv (non-flag args) or CWD.
3. For each file: read + JSON.parse, run all rules, collect errors.
4. If --json:
   a. Build ValidatorJsonOutput: { valid, files: [{ file, errors }] }.
   b. Write JSON.stringify(output) to stdout.
5. If not --json (human mode):
   a. If total errors === 0: print "✓ N file(s) valid".
   b. If errors > 0: print each error as "<file> [<field>] <message>".
6. Exit 0 if valid, 1 if any errors.
```

---

## 5. Taxonomy module (`taxonomy.ts`)

### `BASE_TAXONOMY: readonly RedFlag[]`

Exported as a frozen array of the ten required entries (R-13). Each entry has `id`, `name`, `explanation`, `source`.

### `mergeTaxonomy(base: readonly RedFlag[], appFlags: readonly RedFlag[]): readonly RedFlag[] | EngineError`

1. Build a `Set` of IDs from `base`.
2. For each entry in `appFlags`: if its `id` is already in the set → return `EngineError("Duplicate flag id '<id>': app taxonomy may not redefine a base flag")`.
3. Return a new frozen array `[...base, ...appFlags]`.

---

## 6. Debrief algorithm (`debrief.ts`)

### `debrief(result: RunResult, drill: Drill, taxonomy: readonly RedFlag[]): DebriefReport`

1. Build a lookup map `flagMap: Map<string, RedFlag>` from taxonomy.
2. Produce `summary` based on `result.outcome`:
   - `"safe"` → positive, affirming sentence.
   - `"partial"` → neutral, encouraging sentence noting some flags were caught.
   - `"scammed"` → kind sentence noting it is practice and explaining what to watch for next time.
3. For each ID in `result.flagsCaught`: look up in `flagMap`; build `DebriefCaughtItem`. If ID not found, use a placeholder (do not throw - R-44).
4. For each ID in `result.flagsMissed`: look up in `flagMap`; build `DebriefMissedItem` with `tip = "Here's what to look for: " + flag.explanation`. If ID not found, use a placeholder.
5. Resolve `infoRevealed`: for each secret ID in `result.infoRevealed`, look up its label in `drill.secrets`; produce `{ id, label }` pairs (use the ID as label if not found).
6. Copy `haunting` from `result.haunting`.
7. Return `DebriefReport` with `drillSources` copied from `drill.sources`.

**Totality guarantee**: the function is wrapped so that any unexpected error (e.g. malformed taxonomy entry) is caught and a fallback `DebriefReport` is returned - never a thrown exception.

---

## 7. Correctness properties (property-based tests with fast-check)

Each property is linked to the requirements it covers. Tests live in `skeleton/tests/`.

### `engine.test.ts`

| # | Property | Linked requirements |
|---|----------|---------------------|
| P-E1 | For any structurally valid `Drill`, `startRun(drill).status === "active"` and `startRun(drill).currentNodeId === firstNodeId` and `startRun(drill).haunting === 0`. | R-16 |
| P-E2 | For any valid `RunState` with `status === "active"` and any valid standard (non-inspect) choice index, `applyChoice` returns a `RunState` (not an `EngineError`), and the returned state is structurally valid. | R-17 |
| P-E3 | For any valid `RunState` and any valid inspect choice index not yet in `appliedInspects`, `applyChoice` returns a `RunState` with the same `currentNodeId` and `haunting`. | R-18 |
| P-E4 | For any valid `RunState` and any inspect choice index already in `appliedInspects`, `applyChoice` returns an `EngineError`. | R-19 |
| P-E5 | For any valid `RunState`, `applyChoice` never mutates the input state (deep equality before and after). | R-17, R-18 |
| P-E6 | `flagsCaught.length` and `flagsMissed.length` on the returned state are ≥ those on the input state. | R-17, R-18 |
| P-E7 | `haunting` on the returned state is ≥ `haunting` on the input state, and always within `[0, 1]`. | R-28 |
| P-E8 | `applyChoice` with an out-of-range index always returns an `EngineError` (never throws). | R-20 |
| P-E9 | `applyChoice` on a state with `status === "ended"` always returns an `EngineError`. | R-21 |
| P-E10 | `exit` on an active run with a drill that defines an `exit` object returns a `RunState` with `status === "ended"`. | R-22 |
| P-E11 | `exit` on a drill with no `exit` object returns an `EngineError`. | R-23 |
| P-E12 | `endRun` on a state with `status === "ended"` and a valid `endingId` returns a `RunResult` with the correct `outcome` and a `haunting` within `[0, 1]`. | R-24 |
| P-E13 | `endRun` on a state with `status !== "ended"` always returns an `EngineError`. | R-25 |
| P-E14 | A full run (start → one or more `applyChoice` → `endRun`) always terminates and either yields a `RunResult` or an `EngineError`; it never loops forever. | R-17, R-24, R-26 |

### `validator.test.ts`

| # | Property | Linked requirements |
|---|----------|---------------------|
| P-V1 | For any structurally valid `Drill` (generated by fast-check), all eleven validator rules return zero errors. | R-29–R-43 |
| P-V2 | Introducing an unreachable node into any valid drill always produces at least one reachability error. | R-31 |
| P-V3 | Introducing a cycle with no exit (standard edges only) into any valid drill always produces at least one cycle error. | R-32 |
| P-V4 | Removing the only `safe` ending from any valid drill always produces a safe-ending error. | R-33 |
| P-V5 | Injecting a `catches` reference to a nonexistent flag ID always produces a taxonomy error. | R-34 |
| P-V6 | Injecting a `reveals` reference to a nonexistent secret ID always produces a secret-ref error. | R-35 |
| P-V7 | Setting a `say` string to exactly 221 characters always produces a length error; setting it to 220 characters does not. | R-36 |
| P-V8 | A `say` string or choice label with FK grade ≤ configured max never produces a readability error; one exceeding the max always does. | R-37 |
| P-V9 | An inspect choice that shares an index with a standard choice in a node where no non-inspect choice exists always produces a schema error. | R-4 |
| P-V10 | A drill with an `exit` pointing at an ending with `outcome !== "safe"` always produces an exit-validation error. | R-39 |
| P-V11 | The validator always exits cleanly (no thrown exceptions) on any input, including malformed JSON. | R-29, R-41 |
| P-V12 | With `--json`, the validator always writes valid JSON to stdout. | R-42 |

### `debrief.test.ts`

| # | Property | Linked requirements |
|---|----------|---------------------|
| P-D1 | For any `RunResult` and any `Drill`, `debrief` returns a `DebriefReport` without throwing. | R-44 |
| P-D2 | `caughtItems.length === result.flagsCaught.length` and `missedItems.length === result.flagsMissed.length` for any input. | R-46, R-47 |
| P-D3 | No `missedItems[i].tip` starts with "You fell for"; every tip starts with "Here's what to look for". | R-47 |
| P-D4 | `debrief` with empty `flagsCaught` and `flagsMissed` returns empty arrays for both (no thrown error). | R-51 |
| P-D5 | `report.haunting === result.haunting` for any input. | R-49 |
| P-D6 | `report.infoRevealed.length === result.infoRevealed.length` and every entry has both `id` and `label` fields. | R-48 |

### `taxonomy.test.ts`

| # | Property | Linked requirements |
|---|----------|---------------------|
| P-T1 | `mergeTaxonomy(base, appFlags)` where all IDs are unique returns an array of length `base.length + appFlags.length`. | R-15 |
| P-T2 | `mergeTaxonomy(base, appFlags)` where any `appFlags` entry shares an ID with a `base` entry returns an `EngineError`. | R-15 |

---

## 8. Error handling policy

- **Engine**: returns `EngineResult<T>` (discriminated union). Never throws. Callers check `result.kind === "engine-error"`.
- **Validator**: collects all `ValidationError[]` per file; never throws mid-run. CLI catches top-level exceptions and exits with code 1.
- **Debrief**: wraps the main logic in a try/catch; returns a fallback `DebriefReport` on unexpected error. Never throws.
- **Progress**: wraps every `localStorage` call in try/catch; silently no-ops on failure. Returns empty map on read failure.
- **Speech**: wraps `speechSynthesis` calls in try/catch; falls back to caption-only mode. Never throws to the caller.
- **No error codes**: all `message` fields are plain English sentences readable by a developer or a user.
