# How I used Kiro

I built Dead Ringer in about two and a half days with the Kiro CLI (3.8.1, the V3 agent), on the free plan. That plan gives 50 credits a month, and I joined the hackathon too late to request the 4,000 bonus credits, so every Kiro session had to count, which ended up shaping how I worked: the expensive model for thinking (steering and specs), cheaper models for typing, and hooks and property-based tests to catch the cheaper models when they slipped. The raw transcripts of every Kiro session are in [`docs/kiro-sessions/`](kiro-sessions/), so you can check anything below against what actually happened.

I also used Claude Code, a different AI coding assistant, for the two app renderers (the phone screen and the mail client), the landing page and the 3D hero. The skeleton (engine, validator, debrief, speech, progress), its specs, its tests and the `.kiro` setup came out of Kiro sessions. I'm saying that plainly because the judges should know which tool did what.

## Steering first

Before any code I wrote a one-page brief ([`docs/brief.md`](brief.md)) and asked Kiro to turn it into steering documents ([session 01](kiro-sessions/01-steering.txt)). It wrote four: `product.md`, `tech.md` and `structure.md`, which are always included, and `drills.md`, a style guide for drill content that only loads when a file under `drills/` is open (`inclusion: fileMatch`). That last one turned out to be the most useful, because it keeps the rules for content (grade 8 reading level, lines under 220 characters, fictional companies only, cite an official alert, never shame the person) out of the context when Kiro is working on engine code, and puts them right there when it's writing a drill.

I edited one thing by hand: Kiro's first `structure.md` put every app's drills inside the skeleton, which would have made the template know about phones and email. I moved them into each app's folder so the skeleton stays generic.

## Spec-driven, with a review round

Kiro wrote a feature spec for the skeleton ([session 02](kiro-sessions/02-spec-skeleton.txt)): requirements in EARS notation, a design with TypeScript types and algorithms, and a task list. It was good, but when I read it against the two apps I wanted to build, it had gaps that would have broken them: there was no way to inspect something without moving on (clicking a sender's address in an email), no always-available safe exit (the hang-up button), and audience and channel were hard-coded enums. I sent Kiro seven review comments and it revised all three files consistently ([session 03](kiro-sessions/03-spec-review.txt)). That review round was the best fifteen minutes of the build, because the alternative was discovering those gaps halfway through the UI.

Kiro then worked through the task list ([sessions 04](kiro-sessions/04-implement-groups-1-7.txt), [05](kiro-sessions/05-implement-continue.txt) and [06](kiro-sessions/06-bugfix-and-groups-8-10.txt)), writing each test next to its code and ticking tasks in `tasks.md` as it went.

Compared with how I usually vibe code, the difference was that the arguments happened in a markdown file, before any code existed, and were cheap to win.

## Hooks that actually changed what Kiro did

Five hooks live in `.kiro/hooks/`:

| Hook | Trigger | What it does |
|---|---|---|
| `validate-drill-on-save` | PostFileSave on `drills/*.json` | Runs the validator on the saved drill and sends any errors back so Kiro fixes them before moving on |
| `test-skeleton-on-save` | PostFileSave on `skeleton/src` and `skeleton/tests` | Runs the unit and property tests after every edit |
| `guard-sources` | PreToolUse on write tools | Blocks any write inside `sources/`, the verbatim official alerts every drill cites (exit code 2) |
| `drill-inventory-on-start` | SessionStart | Tells the agent which drills exist and which red flags each app doesn't teach yet |
| `quality-gate-on-stop` | Stop | Typechecks, tests and validates every drill; if anything fails it exits 1 so Kiro starts another turn instead of stopping |

Two moments where the hooks mattered:

- In session 03 I asked Kiro for spec changes only, no code. The Stop hook fired anyway, found that typecheck had no inputs, the test runner had no tests and the validator script pointed at a file that didn't exist, and Kiro kept going until it had created `types.ts`, a first test file and a CLI stub so all three passed. I hadn't planned that, but it meant the repo was never in a broken state from the first session on.
- During implementation on Claude Haiku 4.5 (which is 0.4x the credits of the default), the test hook caught Kiro using the fast-check API wrongly (`fc.number()` where it needed `fc.float()`, `fc.record()` with the wrong arguments), and the Stop hook then made it clear every strict-mode TypeScript error before it was allowed to finish. A cheaper model plus strict hooks gave me working code for a fraction of the credits.

## A real bug, found by real content, fixed with a bugfix spec

When I wrote the first drills by hand, the validator rejected them. One rejection was my own mistake (I'd typed `"terminal": "true"` as a string in the Social Security drill, and it caught it), but the other was a genuine design flaw: the readability rule ran the Flesch-Kincaid formula on every button label, and that formula is meaningless on one word, so "Decline" scored grade 20.2 and failed. I asked Kiro for a bugfix spec ([`.kiro/specs/readability-short-text/bugfix.md`](../.kiro/specs/readability-short-text/bugfix.md), with current, expected and unchanged behaviour and the root cause) and a fix with a regression test and a property test, and in the same session it fixed two CLI problems the hooks had exposed (the drill search walked into `node_modules`, and it ignored the file path the save hook passed it).

## Property-based testing

The skeleton's correctness properties are written down in the design doc and tested with fast-check, for example: any sequence of valid choices ends at an ending and never loops forever, the haunting score never goes down and always stays between 0 and 1, the safe exit works from every node, an inspect choice can't be used twice, and the debrief never throws for any possible run. (Kiro's built-in Correctness feature is IDE-only, so these are plain fast-check tests that run in Vitest and in the hooks.)

## Custom agent and MCP

TBC after the drill-writer and drill-lab sessions are recorded.

## Credits and models

TBC: final credit count and which model each session used.
