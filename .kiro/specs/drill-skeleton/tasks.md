# Tasks: drill-skeleton

Each task is small enough to implement and review in one sitting. Tests are written alongside the code they cover, not after. Tasks within a group that share no dependency can be done in parallel.

Requirements are referenced as **R-N** (from `requirements.md`) and properties as **P-XN** (from `design.md §7`).

---

## Group 1 — Project scaffolding

- [x] **1.1** Initialise `skeleton/package.json` with name `@dead-ringer/skeleton`, `"type": "module"`, `exports` pointing at `src/`, and dev-dependencies: `typescript`, `vitest`, `fast-check`. Add `"test"` script: `vitest --run`. *(no requirement link — enabler)*
- [x] **1.2** Add `skeleton/tsconfig.json` extending `tsconfig.base.json` with `strict: true`, `moduleResolution: "bundler"`, `noUncheckedIndexedAccess: true`. *(no requirement link — enabler)*
- [x] **1.3** Confirm `npm -w skeleton test` runs (zero tests, zero failures) before any source is written. *(enabler)*

---

## Group 2 — Types (`types.ts`)

- [x] **2.1** Create `skeleton/src/types.ts` with all types from `design.md §1`: `Drill`, `Node`, `Choice`, `InspectChoice`, `AnyChoice`, `Ending`, `DrillExit`, `DrillSource`, `SecretsMap`, `Outcome`, `RunState`, `RunStatus`, `RunResult`, `EngineError`, `EngineResult<T>`, `RedFlag`, `DebriefReport`, `DebriefCaughtItem`, `DebriefMissedItem`, `ProgressEntry`, `ProgressMap`, `CaptionEventType`, `CaptionEvent`, `CaptionListener`, `SpeakOptions`, `ValidationError`, `ValidatorJsonOutput`. Do **not** define enum types for `audience` or `channel`; use `string`. **R-1–R-11, R-16, R-24, R-44**
- [x] **2.2** Verify TypeScript compiles `types.ts` with zero errors (`tsc --noEmit`). *(compiler gate)*

---

## Group 3 — Red-flag taxonomy (`taxonomy.ts`) + tests

- [x] **3.1** Create `skeleton/src/taxonomy.ts` exporting:
  - `BASE_TAXONOMY: readonly RedFlag[]` with all ten entries: `urgency`, `secrecy`, `unusual-payment`, `one-time-code`, `authority-claim`, `spoofing`, `emotional-manipulation`, `mismatched-link`, `unexpected-attachment`, `channel-switch`. Each entry must have `id`, `name`, `explanation`, and an `https://` source URL pointing to FTC, FBI IC3, or CISA.
  - `mergeTaxonomy(base, appFlags)` as specified in `design.md §5`. **R-12, R-13, R-15**
- [x] **3.2** Write unit tests in `skeleton/tests/taxonomy.test.ts`:
  - Every entry in `BASE_TAXONOMY` has a unique `id`. **R-12**
  - Every `source` starts with `"https://"`. **R-12**
  - All ten required IDs are present. **R-13**
  - A helper `lookupFlag(id, taxonomy)` returns the entry when found and `undefined` when not. **R-14**
  - `mergeTaxonomy` with no ID conflicts returns an array of combined length. **R-15**
  - `mergeTaxonomy` with a duplicate ID returns an `EngineError`. **R-15**
  - Property **P-T1** and **P-T2**: fast-check arbitraries for flag arrays.

---

## Group 4 — Engine (`engine.ts`) + tests

- [x] **4.1** Create `skeleton/src/engine.ts` implementing `startRun(drill)`, `applyChoice(state, drill, choiceIndex)`, `exit(state, drill)`, and `endRun(state, drill)` following `design.md §3`. No mutation of input state. No randomness, timers, or DOM calls. Compute and clamp `haunting` on every standard `applyChoice` call. Reset `appliedInspects` when `currentNodeId` changes. **R-16–R-28**
- [x] **4.2** Write unit tests in `skeleton/tests/engine.test.ts` for deterministic cases:
  - `startRun` sets `currentNodeId` to the first node, `status` to `"active"`, and `haunting` to `0`. **R-16**
  - Standard `applyChoice` with index 0 on a simple two-node drill returns the correct next node. **R-17**
  - Standard `applyChoice` appends `catches`, `misses`, and `reveals` correctly, updates `haunting`, resets `appliedInspects`. **R-17**
  - Inspect `applyChoice` on an unused inspect choice returns the same `currentNodeId` and `haunting`, appends `catches`, records index in `appliedInspects`. **R-18**
  - Inspect `applyChoice` on an already-used inspect choice returns `EngineError`. **R-19**
  - `applyChoice` does not mutate the input state (reference equality check). **R-17, R-18**
  - `applyChoice` with out-of-range index returns `EngineError`. **R-20**
  - `applyChoice` on `status === "ended"` returns `EngineError`. **R-21**
  - `exit` on an active run with a drill that has an `exit` object returns `status === "ended"` and appends `exit.catches`. **R-22**
  - `exit` on a drill with no `exit` object returns `EngineError`. **R-23**
  - `endRun` on a valid terminal state returns a `RunResult` with correct `outcome` and `haunting`. **R-24**
  - `endRun` on `status !== "ended"` state returns `EngineError`. **R-25**
  - Standard `applyChoice` to an ending sets `status` to `"ended"`. **R-26**
  - `haunting` is always within `[0, 1]` including when `secrets` is empty. **R-28**
- [x] **4.3** Write property-based tests in `skeleton/tests/engine.test.ts` using fast-check arbitraries for `Drill` and `RunState`: **P-E1 through P-E14**
  - P-E1: `startRun` on any valid `Drill` → `status === "active"`, correct start node, `haunting === 0`.
  - P-E2: standard `applyChoice` with valid index on active state → returns `RunState`, not `EngineError`.
  - P-E3: inspect `applyChoice` on unused choice → `currentNodeId` and `haunting` unchanged.
  - P-E4: inspect `applyChoice` on already-used choice → always `EngineError`.
  - P-E5: `applyChoice` never mutates the input state.
  - P-E6: accumulated flag arrays only grow.
  - P-E7: `haunting` is monotonically non-decreasing and within `[0, 1]`.
  - P-E8: out-of-range index → always `EngineError`, never throws.
  - P-E9: `applyChoice` on ended state → always `EngineError`.
  - P-E10: `exit` on active run with `exit` defined → `status === "ended"`.
  - P-E11: `exit` with no `exit` object → always `EngineError`.
  - P-E12: `endRun` on ended state with valid ending → `RunResult` with correct outcome and `haunting` in `[0, 1]`.
  - P-E13: `endRun` on non-ended state → always `EngineError`.
  - P-E14: a full simulated run always terminates.

---

## Group 5 — Validator rules (`validator/rules.ts`) + tests

*Each rule is a pure function; write its test immediately after implementing it.*

- [x] **5.1** Implement `parseSchema(raw: unknown): { drill: Drill } | ValidationError[]` using manual type-narrowing (no third-party schema library). Accept any string for `audience` and `channel`. Validate all required fields and constraints from R-1–R-11, including `inspect` choice shape (no `next` field), `secrets` record, and `exit` structure. **R-29**
- [x] **5.2** Write unit tests for `parseSchema`: valid drill passes; missing `id` fails; `channel: "fax"` passes (not an enum violation); `title` over 60 chars fails; ending with no `debrief` fails; inspect choice with a `next` field fails; node with only inspect choices (no non-inspect choice) fails. **R-29**
- [x] **5.3** Implement `checkRefs(drill: Drill): ValidationError[]` — every standard choice's `next` must exist in `nodes` or `endings`; inspect choices are skipped. **R-30**
- [x] **5.4** Write unit tests for `checkRefs`: valid drill → no errors; `next` pointing at nonexistent ID → one error per broken reference; inspect choice with no `next` → no error. **R-30**
- [x] **5.5** Implement `checkReachability(drill: Drill): ValidationError[]` using BFS from the start node following standard choice edges only; inspect-choice edges are excluded. **R-31**
- [x] **5.6** Write unit tests for `checkReachability`: connected drill → no errors; island node → error naming that node; a node reachable only via an inspect choice → error (inspect edges don't count). **R-31**
- [x] **5.7** Implement `checkNoExitCycles(drill: Drill): ValidationError[]` using reverse BFS from endings (standard edges only). **R-32**
- [x] **5.8** Write unit tests for `checkNoExitCycles`: acyclic drill → no errors; two nodes pointing only at each other with no exit → both flagged. **R-32**
- [x] **5.9** Implement `checkSafeEnding(drill: Drill): ValidationError[]` — at least one ending must have `outcome: "safe"` or `outcome: "auto"`. **R-33**
- [x] **5.10** Write unit tests for `checkSafeEnding`: drill with one `safe` ending → no errors; drill with only `scammed` endings → one error. **R-33**
- [x] **5.11** Implement `checkTaxonomy(drill: Drill, taxonomy: readonly RedFlag[]): ValidationError[]` — every ID in `catches` and `misses` across all choices must exist in taxonomy. **R-34**
- [x] **5.12** Write unit tests for `checkTaxonomy`: all valid flag IDs → no errors; unknown flag ID → error naming the node and field. **R-34**
- [x] **5.13** Implement `checkSecretRefs(drill: Drill): ValidationError[]` — every ID in `reveals` arrays across all choices must exist as a key in `drill.secrets`. **R-35**
- [x] **5.14** Write unit tests for `checkSecretRefs`: valid secret refs → no errors; unknown secret ID in `reveals` → error naming the node and field. **R-35**
- [x] **5.15** Implement `checkLength(drill: Drill): ValidationError[]` — any `say` string over 220 characters is an error (all channels); any choice `label` over 60 characters is an error; opaque `content` is not checked. **R-36**
- [x] **5.16** Write unit tests for `checkLength`: 220-char `say` → no error; 221-char `say` → one error; 60-char label → no error; 61-char label → one error; long `content` object → no error regardless of channel. **R-36**
- [x] **5.17** Implement `checkReadability(drill: Drill, config?: { maxGrade: number }): ValidationError[]` — compute FK grade for each `say` string and each choice `label` using the formula in `design.md §4`; error if grade > `config.maxGrade` (default `8.0`). Implement `computeFK(text: string): number` as a separate exported helper for testability. Opaque `content` is not checked. **R-37**
- [x] **5.18** Write unit tests for `computeFK` with known inputs (verify formula produces expected grade within ±0.1). Write unit tests for `checkReadability`: simple short text → no error; complex multi-syllable text designed to exceed grade 8 → error; a custom `maxGrade` of `6.0` is respected; `content` field is never flagged. **R-37**
- [x] **5.19** Implement `checkSources(drill: Drill): ValidationError[]` — `sources` must be non-empty; every `url` must start with `"https://"`. **R-38**
- [x] **5.20** Write unit tests for `checkSources`: valid sources → no errors; empty array → error; `http://` URL → error. **R-38**
- [x] **5.21** Implement `checkExit(drill: Drill): ValidationError[]` — if `drill.exit` is defined, verify `exit.endings` exists in `drill.endings` and that the referenced ending has `outcome: "safe"` or `outcome: "auto"`. **R-39**
- [x] **5.22** Write unit tests for `checkExit`: no exit defined → no errors; exit pointing at a `safe` ending → no errors; exit pointing at a nonexistent ending → error; exit pointing at a `scammed` ending → error. **R-39**
- [x] **5.23** Write property-based tests in `skeleton/tests/validator.test.ts`: **P-V1 through P-V12**
  - P-V1: any fast-check generated valid `Drill` → all eleven rules return zero errors.
  - P-V2: adding an unreachable node → at least one reachability error.
  - P-V3: adding a trapped cycle (standard edges) → at least one cycle error.
  - P-V4: removing the only safe ending → safe-ending error.
  - P-V5: injecting unknown flag ID in `catches` → taxonomy error.
  - P-V6: injecting unknown secret ID in `reveals` → secret-ref error.
  - P-V7: `say` string of 221 chars → length error; 220 chars → no error.
  - P-V8: FK ≤ max string → no readability error; FK > max string → readability error.
  - P-V9: node with no non-inspect choice → schema error.
  - P-V10: `exit` pointing at non-safe ending → exit error.
  - P-V11: malformed JSON input → no thrown exception.
  - P-V12: `--json` flag → output is valid JSON parseable as `ValidatorJsonOutput`.

---

## Group 6 — Validator CLI (`validator/index.ts`)

- [x] **6.1** Create `skeleton/src/validator/cli.ts` as a Node CLI entry point: parse `--json` flag; glob `**/drills/**/*.json`; run all eleven rules against each file; collect errors; output human-readable text or JSON as described in `design.md §4`; exit 0 (clean) or 1 (errors). **R-40, R-41, R-42, R-43**
- [x] **6.2** Add `"validate"` script to the workspace root `package.json`: `node --experimental-strip-types skeleton/src/validator/cli.ts` (or compiled equivalent). **R-43**
- [x] **6.3** Write an integration test (or manual smoke test) using the example drill in `skeleton/drills/example/`: `npm run validate` exits 0 on a known-good drill and exits 1 when that drill is intentionally broken. Verify `--json` output parses as valid `ValidatorJsonOutput`. **R-40, R-41, R-42**

---

## Group 7 — Debrief (`debrief.ts`) + tests

- [x] **7.1** Create `skeleton/src/debrief.ts` implementing `debrief(result, drill, taxonomy)` following `design.md §6`. Resolve `infoRevealed` IDs to labels via `drill.secrets`. Copy `haunting` from `result`. Wrap in try/catch for totality guarantee. **R-44–R-51**
- [x] **7.2** Write unit tests in `skeleton/tests/debrief.test.ts`:
  - `outcome: "safe"` → `summary` does not contain shaming language. **R-45**
  - `outcome: "scammed"` → `summary` is kind; does not start with "You fell for". **R-45**
  - Each `missedItems[i].tip` starts with `"Here's what to look for"`. **R-47**
  - `report.infoRevealed` has the same length as `result.infoRevealed`, and each entry has an `id` and `label`. **R-48**
  - `report.haunting === result.haunting`. **R-49**
  - `drillSources` matches `drill.sources`. **R-50**
  - Empty `flagsCaught`/`flagsMissed` → empty arrays returned, no throw. **R-51**
- [x] **7.3** Write property-based tests in `skeleton/tests/debrief.test.ts`: **P-D1 through P-D6**
  - P-D1: `debrief` on any `RunResult` never throws.
  - P-D2: array lengths match input lengths.
  - P-D3: no tip starts with "You fell for".
  - P-D4: empty flags → empty arrays.
  - P-D5: `report.haunting === result.haunting` for any input.
  - P-D6: `report.infoRevealed.length === result.infoRevealed.length` and all entries have `id` and `label`.

---

## Group 8 — Speech helper (`speech.ts`) + tests

- [x] **8.1** Create `skeleton/src/speech.ts` implementing `speak(text, options?)`, `listVoices()`, and `cancel()` following `design.md §2` and requirements R-52–R-57. Use `jsdom` or a manual stub for testing (do not call real browser APIs in tests). **R-52–R-57**
- [x] **8.2** Write unit tests in `skeleton/tests/speech.test.ts` using a stub for `window.speechSynthesis`:
  - `speak` calls `speechSynthesis.speak` when available. **R-52**
  - `speak` emits `start` and `end` caption events. **R-53**
  - When `speechSynthesis` is undefined, `speak` emits caption events only and does not throw. **R-54**
  - `listVoices` returns `[]` when speech is not available. **R-55**
  - `cancel` calls `speechSynthesis.cancel` and suppresses further caption events. **R-56**
  - `speech.ts` has zero imports from `engine`, `debrief`, or `validator` (verified by static grep in test setup). **R-57**

---

## Group 9 — Progress adapter (`progress.ts`) + tests

- [x] **9.1** Create `skeleton/src/progress.ts` implementing `recordCompletion(drillId, outcome)`, `getProgress()`, and `clearProgress()` following requirements R-58–R-63. Wrap all `localStorage` calls in try/catch. **R-58–R-63**
- [x] **9.2** Write unit tests in `skeleton/tests/progress.test.ts` using a `localStorage` stub:
  - Recording a new drill stores the entry. **R-58**
  - Recording `safe` over an existing `scammed` entry updates to `safe`. **R-59**
  - Recording `scammed` over an existing `safe` entry leaves `safe` intact. **R-60**
  - `getProgress` returns all recorded entries. **R-61**
  - `clearProgress` removes all Dead Ringer keys and no others. **R-62**
  - When `localStorage.setItem` throws, `recordCompletion` does not throw. **R-63**
  - When `localStorage.getItem` throws, `getProgress` returns `{}` and does not throw. **R-63**

---

## Group 10 — Example drill + final validation

- [x] **10.1** Create `skeleton/drills/example/example-drill.json` with a minimal valid drill (at least 3 nodes, at least 1 inspect choice, 1 non-inspect choice per node, 1 safe ending, 1 real taxonomy flag, at least 1 secret in `secrets`, 1 official source URL) that satisfies all validator rules. The drill may use any `audience` and `channel` strings; include a `say` string on at least one node. **R-1–R-11, R-29–R-43**
- [x] **10.2** Run `npm run validate` and confirm it exits 0 against the example drill. *(acceptance gate)*
- [x] **10.3** Run `npm run validate -- --json` and confirm the output parses as `ValidatorJsonOutput` with `valid: true`. *(JSON output gate)*
- [x] **10.4** Run `npm -w skeleton test` and confirm all unit and property-based tests pass. *(full test gate)*
- [x] **10.5** Run `tsc --noEmit` across the skeleton package and confirm zero TypeScript errors. *(type gate)*
