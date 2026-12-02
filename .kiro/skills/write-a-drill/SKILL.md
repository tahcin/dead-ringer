---
name: write-a-drill
description: Checklist for designing a fair, plain-language Dead Ringer drill from an official scam alert. Use when creating or reviewing any file in apps/*/drills/.
---

# Writing a fair drill

A drill is a rehearsal, not a trick. The person should leave knowing what to do next time.

## Shape

- Three to six decision points. Fewer feels like a quiz; more feels like a chore.
- Every decision point has two or three choices, never more.
- One choice at each point is the safe move, and it is not always the first button.
- The impostor escalates the way the alert says real ones do: friendly, then urgent, then secretive, then a payment or code request.
- The drill's `exit` (Hang up, Report) is always a safe ending and catches the flags that were already on the table.

## Red flags

- Use ids from the skeleton taxonomy, or ones the app has added.
- Each flag in the drill must be catchable on at least one path and missable on at least one path, so the debrief has something to say either way.
- Inspect choices (`inspect: true`) are for clues a careful person would check: the sender's real address, where a link really goes, a callback number.

## Words

- Write how people talk. Short words, no jargon, no legal terms.
- The impostor never uses slurs, threats of violence or anything graphic. Pressure comes from urgency and authority, as in the alerts.
- Endings are kind. "That was a hard one" beats "You got scammed".
- Name the official source in the ending's debrief line when it helps ("The FTC says real banks never ask for that code").
