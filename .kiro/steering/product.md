---
inclusion: always
---

# Dead Ringer – Product

## Purpose
Dead Ringer is a fire-drill simulator for impostor scams. Users rehearse dangerous moments safely, get scored on red flags caught and missed, and see the official source describing that exact scam. It is built for the Kiroween hackathon as a skeleton template plus two reference apps.

## Users
- **Last Call**: older adults, set up by a family member. Needs large type (≥ 20 px body), high contrast, big tap targets (≥ 56 px), ≤ 3 choices, no punishment timers.
- **Haunted Inbox**: staff at small offices with no security team.

## Product principles
1. **Rehearsal over information.** Reading warning signs doesn't prepare anyone for hearing them live; practising does.
2. **Never shame the user.** Missed flags are explained kindly, not scored punitively.
3. **Plain language.** Every word must be understandable at grade 8 or lower.
4. **Source every claim.** Each drill and each red flag cites an official FTC, FBI, or CISA page.
5. **No real companies.** Banks and businesses in drills are always fictional. Government agencies appear only as the thing an impostor claims to be (consistent with what official alerts describe).
6. **Private by design.** Progress is localStorage only - no accounts, no server, no tracking.
7. **Static site.** No backend; deploys to Cloudflare Pages.

## Quality bar
- Accessible: keyboard-operable, screen-reader labels, respects `prefers-reduced-motion`.
- Halloween theme aids the lesson (call screen darkens as the caller learns more; phishing tells glow on inspect). Tasteful, never gory, readability first.
- The validator must pass clean before any drill ships.
- FTC reported $3.5 B in impostor-scam losses in 2025; FBI IC3 put losses for people 60+ at $7.7 B. The stakes are real.
