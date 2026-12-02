# Dead Ringer: product brief

This is the brief I wrote before any code, and the input I gave Kiro to generate the steering docs and specs.

## The problem

Impostor scams work because of pressure, not ignorance. Most people know "never give your bank code to a caller", but when a calm voice from "the fraud department" says their account is being drained right now, or a crying voice says "Grandma, it's me, please don't tell Mom", that knowledge disappears. The FTC says people reported losing $3.5 billion to impostor scams in 2025, nearly one in three fraud reports, and the FBI's 2025 IC3 report puts internet-crime losses for people 60 and over at about $7.7 billion. Both agencies publish the warning signs: urgency, secrecy, a request for gift cards, crypto or wire transfers, a request for a one-time code, a caller who claims authority. Reading those signs on a leaflet does not prepare anyone for hearing them live.

Fire drills exist because people do the right thing under pressure only if they have rehearsed it. Dead Ringer is a fire drill for scams.

## What we are building

A **skeleton template** for "rehearsal drills": short branching scenarios where a person practises a dangerous moment safely, gets scored on the red flags they caught and missed, and sees the official source that describes that exact scam. Two different applications prove the template is general:

1. **Last Call** (`apps/last-call`). Audience: older adults, set up by a family member who sends them the link. A phone rings on screen; when answered, an impostor speaks with the browser's built-in speech synthesis (no API, works offline once loaded) and large captions. The person picks what to say from two or three big buttons. A red **Hang up** button is always on screen and always ends the call safely. A gauge shows what the caller has learned about them so far (name, bank, code, address). The debrief names each red flag caught or missed, in plain words, with a link to the FTC or FBI page about that scam.
2. **Haunted Inbox** (`apps/haunted-inbox`). Audience: staff at a small office with no security team. A realistic mail client shows a short inbox shift. Some messages are genuine, some are phishing or business email compromise. The person can inspect the sender address, hover or long-press links to see the real destination, open attachments, reply, or report. Each decision is scored against the same red-flag taxonomy, and the debrief explains every message.

## The skeleton (shared core)

- **Scenario model.** A drill is a JSON file: metadata (id, title, audience, channel, sources with URLs), a set of nodes, and endings. A node has content (rendered by the app; for a call it is a spoken line, for email it is a message) and choices. A choice has a label, a next node, and effects: `reveals` (a piece of personal information the user gives away), `catches` (a red flag the user correctly acts on), `misses` (a red flag the user falls for). Some choices are "inspect" actions that reveal a clue without moving on.
- **Red-flag taxonomy.** One shared list with plain-language names and explanations, each tied to an official source: urgency, secrecy, unusual payment (gift cards, crypto, wire, payment apps), one-time code request, authority claim, caller ID or sender spoofing, emotional manipulation, mismatched link or domain, unexpected attachment, request to move off a channel.
- **Engine.** A pure, deterministic state machine: start a run, apply a choice, end on a terminal node or on hang-up, compute the result (outcome safe / partial / scammed, flags caught, flags missed, information revealed). No randomness inside the engine.
- **Validator.** A command-line checker for drill files that a template user runs on every change: schema is valid; every node is reachable; every non-terminal node has at least one choice; every path reaches an ending (no cycles without an exit); at least one safe ending exists; every red flag used is in the taxonomy; every drill cites at least one official source; every spoken line is short enough for speech (under 220 characters) and plain (Flesch-Kincaid grade 8 or lower).
- **Debrief.** Turns a run result into plain sentences with source links.
- **Speech helper.** Wraps `speechSynthesis` with voice choice, rate control and captions; degrades to captions only.
- **Progress.** Local only (localStorage): which drills were done and the best outcome. No accounts, no server, no tracking.

## Quality bar

- Plain language everywhere. Older users must be able to use Last Call without help: large type (at least 20px body), high contrast, big tap targets (at least 56px), never more than three choices, never a timer that punishes.
- Never shame the user. A missed flag is explained kindly.
- Accessible: keyboard operable, screen-reader labels, respects reduced motion.
- No real company is impersonated: banks and businesses in drills are fictional. Government agencies appear only as the thing an impostor claims to be, which is what the official alerts describe.
- Every drill cites the public alert it is based on.
- Halloween theme: the apps are "haunted" in a way that helps the lesson (the call screen gets colder and darker as the caller learns more about you; in the inbox, a phishing message's hidden tells glow when inspected). Tasteful, never gory, readable first.
- Static site, no backend, deployed on Cloudflare.

## Tech

TypeScript, Vite, no UI framework (small DOM helpers in the skeleton), Vitest and fast-check for property-based tests. npm workspaces: `skeleton`, `apps/last-call`, `apps/haunted-inbox`.
