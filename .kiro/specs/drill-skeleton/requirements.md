# Requirements: drill-skeleton

Scope: `skeleton/` package only. The two apps (`apps/last-call`, `apps/haunted-inbox`) are out of scope.

---

## 1. Scenario model (types and drill JSON schema)

**US-1** As a drill author I want a documented JSON schema for a drill so that I can write, validate, and version drill files without relying on runtime errors.

1. WHEN a drill file is loaded, THE SYSTEM SHALL accept a JSON object with a string `id` in kebab-case, a string `title` of at most 60 characters, an `audience` free string, a `channel` free string, and a non-empty `sources` array where every entry has a `label` string and a `url` string beginning with `https://`. Apps declare their own allowed `audience` and `channel` values; the skeleton does not restrict them.
2. WHEN a drill file is loaded, THE SYSTEM SHALL accept a `nodes` record mapping string node IDs to `Node` objects, an `endings` record mapping string ending IDs to `Ending` objects, and a `secrets` record mapping string secret IDs to plain-label strings (e.g. `{ "code": "the code we texted you" }`); at least one entry MUST exist in `nodes`.
3. WHEN a drill is loaded, THE SYSTEM SHALL treat a node as terminal if and only if the same ID appears as a key in `endings`; a node MUST NOT appear in both `nodes` and `endings` simultaneously.
4. WHEN a node is non-terminal, THE SYSTEM SHALL require its `choices` array to contain at least one non-inspect `Choice` object.
5. WHEN a standard (non-inspect) `Choice` is defined, THE SYSTEM SHALL require a `label` string of at most 60 characters and a `next` string referencing a valid node or ending ID, and SHALL allow optional arrays `reveals`, `catches`, and `misses`.
6. WHEN a `Choice` carries a `reveals` array, THE SYSTEM SHALL require every entry to be a string ID that exists as a key in the drill-level `secrets` record.
7. WHEN an inspect `Choice` is defined (i.e. `inspect: true`), THE SYSTEM SHALL require a `label` string of at most 60 characters and SHALL allow optional `clue` text and optional `catches` array; an inspect choice SHALL NOT carry a `next` field and SHALL NOT move the run to another node.
8. WHEN an `Ending` is defined, THE SYSTEM SHALL require `terminal: true`, an `outcome` field equal to `"safe"`, `"partial"`, `"scammed"`, or `"auto"`, and a `debrief` string of at most 300 characters. When `outcome` is `"auto"`, `endRun` SHALL compute the final outcome: `"scammed"` if any secret was revealed, else `"partial"` if any flag was missed, else `"safe"`.
9. WHEN a drill is loaded, THE SYSTEM SHALL require exactly one node to serve as the start node, identified as the first key in the `nodes` record.
10. WHEN a drill is loaded, THE SYSTEM SHALL accept an optional top-level `exit` object containing a `label` string, an `endings` ID string, and an optional `catches` array of flag IDs.
11. WHEN a node's `content` field is defined, THE SYSTEM SHALL accept it as an opaque app-defined object; each node MAY also carry an optional `say` string. The 220-character limit and the Flesch-Kincaid readability limit apply to `say` strings and to choice `label` strings, not to the opaque `content` object.

---

## 2. Red-flag taxonomy

**US-2** As a drill author I want a canonical list of red flags with IDs, plain-language names, explanations, and official source URLs so that I can reference them consistently across all drills.

12. WHEN the taxonomy module is imported, THE SYSTEM SHALL export a read-only array `BASE_TAXONOMY` of `RedFlag` objects, each with a unique string `id`, a `name` string, an `explanation` string, and a `source` string beginning with `https://`.
13. WHEN the taxonomy is first shipped, THE SYSTEM SHALL include entries for each of the following IDs: `urgency`, `secrecy`, `unusual-payment`, `one-time-code`, `authority-claim`, `spoofing`, `emotional-manipulation`, `mismatched-link`, `unexpected-attachment`, `channel-switch`.
14. WHEN a drill references a flag ID in a `catches` or `misses` array, THE SYSTEM SHALL be able to look up that ID in the active taxonomy and return the corresponding `RedFlag`; IF the ID is not found, THE SYSTEM SHALL report an error.
15. WHEN `mergeTaxonomy(base, appFlags)` is called, THE SYSTEM SHALL return a new read-only array combining both lists; IF any entry in `appFlags` shares an `id` with an entry already in `base`, THE SYSTEM SHALL return an error rather than silently overwriting the existing entry.

---

## 3. Engine - pure state machine

**US-3** As an app developer I want a pure, deterministic state-machine API so that I can drive a drill session without any framework coupling or hidden side effects.

16. WHEN `startRun(drill)` is called, THE SYSTEM SHALL return a `RunState` with the start node as `currentNodeId`, empty `flagsCaught`, `flagsMissed`, `infoRevealed`, and `appliedInspects` arrays, `haunting` equal to `0`, and `status` equal to `"active"`.
17. WHEN `applyChoice(state, drill, choiceIndex)` is called with a valid index pointing at a standard (non-inspect) choice, THE SYSTEM SHALL return a new `RunState` with `currentNodeId` updated to `choice.next`, with any `catches` appended to `flagsCaught`, any `misses` appended to `flagsMissed`, any `reveals` appended to `infoRevealed`, and `haunting` updated to `infoRevealed.length / totalSecrets`; the previous state SHALL be unchanged.
18. WHEN `applyChoice` is called with a valid index pointing at an inspect choice, THE SYSTEM SHALL return a new `RunState` with the same `currentNodeId` (no navigation), any `catches` from the inspect choice appended to `flagsCaught`, and the inspect choice index recorded in `appliedInspects`; the previous state SHALL be unchanged.
19. WHEN `applyChoice` is called with a valid index pointing at an inspect choice that is already present in `state.appliedInspects`, THE SYSTEM SHALL return an error result indicating the inspect choice has already been used.
20. WHEN `applyChoice` is called with an out-of-range `choiceIndex`, THE SYSTEM SHALL return an error result describing the invalid index rather than throwing.
21. WHEN `applyChoice` is called on a state whose `status` is `"ended"`, THE SYSTEM SHALL return an error result describing that the run has already ended.
22. WHEN `exit(state, drill)` is called on an active run and the drill defines an `exit` object, THE SYSTEM SHALL return a new `RunState` with `status` set to `"ended"`, `currentNodeId` set to the exit ending ID, and any flag IDs in `exit.catches` appended to `flagsCaught`.
23. WHEN `exit` is called and the drill has no `exit` object defined, THE SYSTEM SHALL return an error result indicating no exit is configured.
24. WHEN `endRun(state, drill)` is called with a state whose `currentNodeId` is in `endings`, THE SYSTEM SHALL return a `RunResult` with `outcome` from the ending, the accumulated `flagsCaught`, `flagsMissed`, `infoRevealed`, the `endingId`, and the final `haunting` value.
25. WHEN `endRun` is called with a state whose `status` is not `"ended"`, THE SYSTEM SHALL return an error result indicating the run is not at a terminal node.
26. IF `applyChoice` is called and `choice.next` resolves to an `endings` entry, THE SYSTEM SHALL automatically set `status` to `"ended"` on the returned state so the app knows to call `endRun`.
27. THE SYSTEM SHALL contain no randomness, timers, I/O, or DOM access inside the engine module.
28. THE SYSTEM SHALL guarantee that `haunting` is monotonically non-decreasing across a run and always within the closed interval `[0, 1]`.

---

## 4. Validator - drill file checker

**US-4** As a drill author I want a command-line validator that catches every structural error before I commit so that broken drills never reach production.

29. WHEN the validator runs on a drill file, THE SYSTEM SHALL report an error if the top-level schema is invalid (missing required fields, wrong types, constraint violations) per requirements 1–11; it SHALL NOT reject `audience` or `channel` values solely because they are not in a built-in enum.
30. WHEN the validator runs, THE SYSTEM SHALL report an error if any node ID referenced in a standard choice's `next` field does not exist in `nodes` or `endings`; inspect choices have no `next` field and SHALL be excluded from this check.
31. WHEN the validator runs, THE SYSTEM SHALL report an error if any node in `nodes` is not reachable from the start node by a breadth-first search following all standard (non-inspect) choice `next` edges; inspect choices SHALL be excluded from the reachability traversal.
32. WHEN the validator runs, THE SYSTEM SHALL report an error if any non-terminal node belongs to a cycle (following standard choice edges only) from which no path leads to any `endings` entry.
33. WHEN the validator runs, THE SYSTEM SHALL report an error if the drill has no ending with `outcome: "safe"` or `outcome: "auto"`.
34. WHEN the validator runs, THE SYSTEM SHALL report an error if any `catches` or `misses` entry references a flag ID not present in the taxonomy (requirement 14).
35. WHEN the validator runs, THE SYSTEM SHALL report an error if any `reveals` entry references a secret ID not present in the drill-level `secrets` record.
36. WHEN the validator runs on a drill where any `say` string exceeds 220 characters, THE SYSTEM SHALL report an error; the opaque `content` object is not checked for length.
37. WHEN the validator runs, THE SYSTEM SHALL report an error if the Flesch-Kincaid grade level of any `say` string or any choice `label` exceeds the configured maximum (default 8.0).
38. WHEN the validator runs, THE SYSTEM SHALL report an error if `sources` is empty or any source `url` does not begin with `https://`.
39. WHEN the drill defines an `exit` object, THE SYSTEM SHALL report an error if the `exit.endings` ID does not exist in `endings` or if the referenced ending does not have `outcome: "safe"` or `outcome: "auto"`.
40. WHEN the validator finds no errors, THE SYSTEM SHALL exit with code 0 and print a single success line per file.
41. WHEN the validator finds one or more errors, THE SYSTEM SHALL exit with code 1 and print every error with the file path, the node or field involved, and a human-readable description.
42. WHEN the `--json` flag is passed, THE SYSTEM SHALL write a single JSON object to stdout instead of human-readable text; the object SHALL have a `valid` boolean, a `files` array where each entry has a `file` string and an `errors` array of `ValidationError` objects, and the exit code rules (40–41) SHALL still apply.
43. WHEN `npm run validate` is executed from the workspace root, THE SYSTEM SHALL run the validator against every file matching `**/drills/**/*.json` in every workspace.

---

## 5. Debrief

**US-5** As a user I want a plain-language debrief after every drill run so that I understand what I caught, what I missed, and where to learn more, without feeling shamed.

44. WHEN `debrief(result, drill, taxonomy)` is called with any valid `RunResult`, THE SYSTEM SHALL return a `DebriefReport` without throwing.
45. WHEN producing a debrief, THE SYSTEM SHALL include a human-readable `summary` string reflecting the `outcome` (`"safe"`, `"partial"`, or `"scammed"`), written kindly and at grade 8 or lower.
46. WHEN producing a debrief, THE SYSTEM SHALL include a `caughtItems` array: for each flag in `result.flagsCaught` the entry SHALL contain the flag `name`, a brief `explanation`, and a `sourceUrl`.
47. WHEN producing a debrief, THE SYSTEM SHALL include a `missedItems` array: for each flag in `result.flagsMissed` the entry SHALL contain the flag `name`, a `tip` phrased as "Here's what to look for: …" rather than "You fell for …", and a `sourceUrl`.
48. WHEN producing a debrief, THE SYSTEM SHALL include an `infoRevealed` array listing every secret ID the user gave away during the run, resolved to its plain label from `drill.secrets`.
49. WHEN producing a debrief, THE SYSTEM SHALL include a `haunting` number equal to `result.haunting`, representing the fraction of the drill's secrets that were revealed.
50. WHEN producing a debrief, THE SYSTEM SHALL include a `drillSources` array of all source objects from the drill's `sources` field.
51. WHEN `result.flagsCaught` is empty and `result.flagsMissed` is empty, THE SYSTEM SHALL return a valid `DebriefReport` with empty `caughtItems` and `missedItems` arrays.

---

## 6. Speech helper

**US-6** As an app developer I want a `speechSynthesis` adapter that handles voice selection, rate control, captions, and graceful degradation so that I can add spoken audio to Last Call without coupling the engine to browser APIs.

52. WHEN `speak(text, options)` is called in a browser that supports `window.speechSynthesis`, THE SYSTEM SHALL enqueue the utterance using `SpeechSynthesisUtterance` with the specified `rate` (defaulting to 1.0) and `voiceName` (defaulting to the first available voice).
53. WHEN `speak` is called, THE SYSTEM SHALL emit caption events (at minimum `start` and `end`) that an app can subscribe to in order to show on-screen captions.
54. IF `window.speechSynthesis` is not available, WHEN `speak` is called, THE SYSTEM SHALL emit caption events only and not throw.
55. WHEN `listVoices()` is called, THE SYSTEM SHALL return the array of `SpeechSynthesisVoice` objects available in the current browser, or an empty array if speech is not supported.
56. WHEN `cancel()` is called, THE SYSTEM SHALL stop any in-progress or queued speech immediately and emit no further caption events for the cancelled utterance.
57. WHILE the speech helper is operating, THE SYSTEM SHALL never import from the engine, the validator, or the debrief modules; it is a pure adapter over browser APIs.

---

## 7. Progress (localStorage adapter)

**US-7** As a user I want my drill completions and best outcomes saved locally so that I can see my progress without signing in and without any data leaving my device.

58. WHEN `recordCompletion(drillId, outcome)` is called, THE SYSTEM SHALL write an entry to localStorage under a fixed key containing the `drillId`, the `outcome`, and a timestamp (ISO 8601).
59. IF a previous entry for the same `drillId` already exists, WHEN `recordCompletion` is called with a better outcome (safe > partial > scammed), THE SYSTEM SHALL update the entry to the better outcome and update the timestamp.
60. IF a previous entry for the same `drillId` already exists, WHEN `recordCompletion` is called with an equal or worse outcome, THE SYSTEM SHALL leave the existing entry unchanged.
61. WHEN `getProgress()` is called, THE SYSTEM SHALL return a plain object mapping each recorded `drillId` to its best `outcome` and `completedAt` timestamp.
62. WHEN `clearProgress()` is called, THE SYSTEM SHALL remove all Dead Ringer entries from localStorage, leaving unrelated keys untouched.
63. IF localStorage is unavailable (e.g. private-browsing restrictions), WHEN any progress function is called, THE SYSTEM SHALL degrade gracefully (no-op writes, empty reads) and SHALL NOT throw.
