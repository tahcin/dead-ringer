---
inclusion: fileMatch
fileMatchPattern: "**/drills/**/*.json"
---

# Dead Ringer – Drill content style guide

## File location and naming
- Call drills: `skeleton/drills/call/<id>.json`
- Email drills: `skeleton/drills/email/<id>.json`
- Use kebab-case IDs that describe the scam type, e.g. `grandparent-bail.json`, `gift-card-irs.json`.

## Language rules
- Plain language: grade 8 reading level or lower (short sentences, common words).
- Every spoken line and every on-screen string must be under 220 characters.
- Write as a scenario, not a lecture. The user learns by choosing, not by reading warnings.
- Never shame the user. Debrief copy explains missed flags with "Here's what to look for" framing, not "You fell for it."

## Companies and identities
- All banks, retailers, and businesses must be fictional (e.g. "Maplewood Savings Bank", "BrightMart").
- Government agencies (IRS, Social Security Administration, Medicare) may appear only as what an impostor *claims* to be — consistent with how official FTC/FBI/CISA alerts describe those impersonation scams.
- No real people, real phone numbers, or real email domains.

## Sources
- Every drill must include at least one `sources` entry with a `label` and a live `url` pointing to an official page:
  - FTC: `https://consumer.ftc.gov/`
  - FBI IC3: `https://www.ic3.gov/`
  - CISA: `https://www.cisa.gov/`
- Every red flag referenced in `catches` or `misses` must map to an ID in the shared taxonomy (`skeleton/src/taxonomy.ts`).

## Schema quick-reference
```jsonc
{
  "id": "string",           // kebab-case, unique across all drills
  "title": "string",        // ≤ 60 chars, plain language
  "audience": "older-adults | office-staff",
  "channel": "call | email",
  "sources": [{ "label": "string", "url": "https://..." }],
  "nodes": {
    "<nodeId>": {
      "content": "string",  // spoken line or email body; < 220 chars per line
      "terminal": false,    // omit or false for non-terminal nodes
      "choices": [
        {
          "label": "string",          // button text; ≤ 60 chars
          "next": "<nodeId>",
          "reveals": ["name"|"bank"|"code"|"address"],  // optional
          "catches": ["<flagId>"],    // optional; must be in taxonomy
          "misses":  ["<flagId>"]     // optional; must be in taxonomy
        }
      ]
    }
  },
  "endings": {
    "<nodeId>": {
      "terminal": true,
      "outcome": "safe | partial | scammed",
      "debrief": "string"   // kind, plain explanation; ≤ 300 chars
    }
  }
}
```

## Checklist before committing a drill
- [ ] `npm run validate` passes with no errors
- [ ] All lines under 220 characters
- [ ] At least one `safe` ending exists
- [ ] Every node is reachable from the start node
- [ ] No company name matches a real business
- [ ] At least one official source URL is cited
