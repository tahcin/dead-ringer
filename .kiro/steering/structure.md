---
inclusion: always
---

# Dead Ringer – Structure

## npm workspaces layout

```
app/
├── package.json                  # workspace root; defines workspaces: ["skeleton", "apps/*"]
├── skeleton/                     # shared core package (@dead-ringer/skeleton)
│   ├── src/
│   │   ├── engine.ts             # pure state-machine: startRun, applyChoice, endRun
│   │   ├── debrief.ts            # turns a RunResult into plain sentences with source links
│   │   ├── taxonomy.ts           # red-flag definitions; each entry has id, name, explanation, source URL
│   │   ├── types.ts              # Drill, Node, Choice, RunState, RunResult, RedFlag - all shared types
│   │   ├── speech.ts             # speechSynthesis adapter: voice choice, rate, captions, graceful fallback
│   │   ├── progress.ts           # localStorage adapter: record completed drills and best outcomes
│   │   └── validator/
│   │       ├── index.ts          # CLI entry point; exits non-zero on any violation
│   │       └── rules.ts          # individual validator rules (schema, reachability, cycle, sources, length)
│   ├── drills/example/           # one tiny example drill used by tests and the template docs
│   └── tests/
│       ├── engine.test.ts        # unit + property-based tests (fast-check) for the state machine
│       ├── validator.test.ts     # property-based tests for validator rules
│       └── debrief.test.ts       # totality tests for the debrief function
├── apps/
│   ├── last-call/                # phone-call rehearsal app
│   │   ├── drills/               # this app's drill JSON files (channel: "call")
│   │   ├── src/
│   │   │   ├── main.ts           # entry; mounts the call screen
│   │   │   ├── call-screen.ts    # DOM: ringing phone, big-button choices, hang-up button, info gauge
│   │   │   └── theme.ts          # Halloween visual: screen darkens as caller learns more
│   │   └── vite.config.ts
│   └── haunted-inbox/            # email rehearsal app
│       ├── drills/               # this app's drill JSON files (channel: "email")
│       ├── src/
│       │   ├── main.ts           # entry; mounts the inbox
│       │   ├── inbox.ts          # DOM: mail list, message view, inspect / hover / report actions
│       │   └── theme.ts          # Halloween visual: phishing tells glow on inspect
│       └── vite.config.ts
└── docs/
    └── brief.md
```

## Key conventions
- The skeleton knows nothing about phones or email. Each app owns its drills in `apps/<app>/drills/` and its renderer; apps import their drills at build time via a Vite glob import.
- The validator runs as `npm run validate` from the workspace root and checks every `drills/**/*.json` file in every workspace.
- Apps may not contain game logic; all scoring, state, and debrief live in `skeleton/src/`.
