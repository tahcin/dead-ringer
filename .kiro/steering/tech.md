---
inclusion: always
---

# Dead Ringer – Tech

## Stack
- **Language**: TypeScript (strict mode)
- **Build**: Vite (each app has its own `vite.config.ts`)
- **Testing**: Vitest + fast-check (property-based tests)
- **Package management**: npm workspaces
- **Deployment**: static assets on Cloudflare Workers (one Worker serves the landing page and both apps)
- **No UI framework**: small DOM helpers only, written in the skeleton

## Key commands
```
npm install              # install all workspaces
npm -w skeleton test     # unit + property tests for the core
npm -w apps/last-call dev
npm -w apps/haunted-inbox dev
npm run validate         # run the drill validator across all drill JSON files
npm run build            # build all apps
```

## Conventions
- `src/` holds all source; no barrel re-exports unless the package is a public API.
- Prefer pure functions; side effects (DOM, localStorage, speechSynthesis) live in clearly named adapters.
- No `any`; use `unknown` and narrow explicitly.
- Error messages are user-readable strings, not codes.
- Never hardcode a path that could be a workspace-relative import.

## Testing approach
- **Unit tests**: every exported function in `skeleton/` has at least one test.
- **Property-based tests (fast-check)**: use for the state-machine engine and the validator logic. Key properties to verify:
  - Applying any valid choice to any valid state always produces a valid state.
  - Every run either reaches a terminal node or the engine returns an error - it never loops forever.
  - The debrief function is total: it returns a result for every possible run outcome without throwing.
  - The validator rejects any drill that violates the schema, has unreachable nodes, or has a cycle with no exit.
- **Drill content**: the validator itself is the acceptance test for all drill JSON files.
- Tests run in CI before any build step.
