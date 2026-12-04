# Dead Ringer

![Dead Ringer: fire drills for scams](docs/media/cover.png)

Dead Ringer is a skeleton template for scam fire drills, and two apps I built on top of it. **Last Call** is a pretend scam phone call for older adults, where a caller talks to you out loud and you decide what to say back. **Haunted Inbox** is a Monday morning inbox at a small office, where three of the five emails are trying to take a password, gift cards or a supplier payment.

- Live: **https://deadringer.tahcin.tech** (Last Call at [/last-call/](https://deadringer.tahcin.tech/last-call/), Haunted Inbox at [/haunted-inbox/](https://deadringer.tahcin.tech/haunted-inbox/))
- Demo video: https://youtu.be/X49eGRRd2Vk
- Built for Kiroween 2026, Skeleton Crew category, with Kiro CLI (how I used it is in [docs/kiro.md](docs/kiro.md))

## Why I built it

The FTC says people in the US reported losing $3.5 billion to impostor scams in 2025, nearly three times the 2020 figure, and nearly one in three fraud reports were about someone pretending to be a bank, a business, an agency or a relative ([FTC, June 2026](https://www.ftc.gov/news-events/news/press-releases/2026/06/ftc-data-show-people-reported-losing-3-point-5-billion-imposter-scams-2025)). People aged 60 and over filed 201,266 complaints with the FBI that year and reported $7.7 billion in losses ([IC3 2025 report](https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf)).

The thing that stuck with me reading those alerts is that the rule they keep repeating is one most people already know. Your bank will never ask for the code it just texted you, and every leaflet says so. But the FTC describes how the costliest of these scams start with a fake security alert from "the bank", and people end up moving their savings to "protect" them, because a calm voice is telling them the money is being drained right now and there is no time to think. Knowing a rule and following it under pressure are different skills, and the second one mostly comes from practice, which is the whole reason fire drills exist. So I wanted something you could practise on, somewhere a mistake costs nothing.

## What's in the repo

```
skeleton/              the template: engine, validator, debrief, speech, progress, UI helpers
apps/last-call/        app 1: a scam phone call, for older adults and their families
apps/haunted-inbox/    app 2: a phishing inbox shift, for small offices
site/                  the landing page that links the two
sources/               verbatim copies of the FTC, CISA and SSA alerts the drills are based on
.kiro/                 steering, specs, hooks, the drill-writer agent and the drill-lab MCP config
```

The skeleton doesn't know anything about phones or email. A drill is a JSON file with moments, the choices you can make at each one, the secrets you could give away, and the official alert it's based on. The engine plays it as a pure state machine (with "inspect" moves that reveal a clue without moving on, and an exit like "Hang up" that is always safe), works out a haunting score from 0 to 1 as you give things away, and the debrief turns the run into plain sentences with a link to the page behind each red flag. Each app only decides what a moment looks like. In Last Call it's a ringing phone and a voice, in Haunted Inbox it's an email with a sender you can click and a button you can hover.

I tried to make the two apps as unlike each other as I could on the same core. Last Call is one conversation that branches in real time, for older adults at home, and Haunted Inbox is a queue of emails a small office works through at its own pace, with a completely different screen.

## Run it

You need Node 22 or newer.

```bash
npm install
npm test                         # unit and property-based tests for the skeleton
npm run validate                 # checks every drill in every app
npm -w apps/last-call run dev    # http://localhost:5173/last-call/
npm -w apps/haunted-inbox run dev
npm run build                    # builds both apps and the landing page into dist/
```

## Add a drill

Drop a JSON file into `apps/<app>/drills/` and run `npm run validate`. The validator checks that every path ends, nothing is unreachable, there is at least one safe ending, every red flag is in the taxonomy, every secret is declared, every spoken line is under 220 characters and plain enough to read out loud (Flesch-Kincaid grade 8 or lower on anything long enough to measure), and that the drill cites at least one official source.

Or let Kiro write it. With the Kiro CLI installed:

```bash
kiro-cli chat --agent drill-writer "Write a last-call drill from sources/ftc-grandkid-scams-2026-11.md"
```

The `drill-writer` agent is set up to read the alert, write the drill, check it with the `drill-lab` MCP tools (`validate_drill` and `walk_paths`, which plays every path through the drill with the real engine), and the hooks in `.kiro/hooks/` validate it every time it saves and won't let it finish while anything fails. I ran out of Kiro credits before I could run this agent end to end myself, so treat it as ready but not yet battle-tested. The `drill-lab` server itself runs on its own too: `node skeleton/src/mcp/server.ts` speaks MCP over stdio.

## The honest small print

- The drills are scripted, not generated. There is no AI talking to you at runtime, which means it costs nothing to run and nothing you type leaves the page, but it also means the caller can't react to something you make up.
- The voice is your browser's own speech synthesis, so it sounds different on every device, and on some (and in some headless browsers) there is no voice at all. The words are always on screen either way.
- I'm not a fraud expert. Every drill is built from a public FTC, FBI, CISA or SSA alert, which is linked in the drill and copied in `sources/`. Banks, companies and people in the drills are made up.
- The alerts are US ones, so the agencies and some details are American.
- Nothing you do is sent anywhere. Progress is saved in your browser's local storage and nowhere else.
- I built the skeleton, its specs, tests and `.kiro` setup with Kiro CLI on the free plan, and used Claude Code, another AI coding assistant, for the two app screens, the landing page, the 3D phone and, after my Kiro credits ran out, the drill-lab MCP server. Which tool did what is written down in [docs/kiro.md](docs/kiro.md).

## Credits

Geist and Geist Mono fonts (SIL Open Font License), three.js (MIT), Vite (MIT), Vitest (MIT), fast-check (MIT), the Model Context Protocol TypeScript SDK (MIT). Scam guidance from the FTC, FBI IC3, CISA and the SSA Office of the Inspector General, which are US government works.

## Licence

MIT, see [LICENSE](LICENSE).
