import type { RedFlag, EngineError } from "./types.ts";

/**
 * Base taxonomy of red flags across all scam types.
 * Each entry has an official source URL from FTC, FBI IC3, or CISA.
 */
export const BASE_TAXONOMY: readonly RedFlag[] = Object.freeze([
  {
    id: "urgency",
    name: "Artificial urgency",
    explanation:
      "The scammer pressures you to act immediately without thinking or verifying.",
    source: "https://consumer.ftc.gov/all-scams/family-emergency-scams",
  },
  {
    id: "secrecy",
    name: "Demand for secrecy",
    explanation: "They ask you not to tell anyone, especially family or friends.",
    source: "https://consumer.ftc.gov/all-scams/family-emergency-scams",
  },
  {
    id: "unusual-payment",
    name: "Unusual payment method",
    explanation:
      "They ask you to pay via gift cards, wire transfer, or cryptocurrency instead of normal methods.",
    source: "https://consumer.ftc.gov/all-scams/family-emergency-scams",
  },
  {
    id: "emotional-manipulation",
    name: "Emotional manipulation",
    explanation:
      "They appeal to your emotions—fear, love, or guilt—to override your judgment.",
    source: "https://consumer.ftc.gov/all-scams/family-emergency-scams",
  },
  {
    id: "one-time-code",
    name: "Request for a one-time code",
    explanation:
      "They ask for verification codes, security codes, or authentication tokens you receive via text or email.",
    source: "https://consumer.ftc.gov/government-business-impersonators",
  },
  {
    id: "authority-claim",
    name: "False authority claim",
    explanation:
      "They claim to represent a government agency, your bank, or another trusted organization.",
    source: "https://consumer.ftc.gov/government-business-impersonators",
  },
  {
    id: "spoofing",
    name: "Caller/sender spoofing",
    explanation:
      "They disguise their phone number, email address, or sender ID to look like it's from someone trusted.",
    source: "https://consumer.ftc.gov/government-business-impersonators",
  },
  {
    id: "channel-switch",
    name: "Switching communication channels",
    explanation:
      "They move the conversation to a different platform (text, email, messaging app) to stay hidden.",
    source: "https://consumer.ftc.gov/government-business-impersonators",
  },
  {
    id: "mismatched-link",
    name: "Mismatched or shortened link",
    explanation:
      "The link in the email does not match the sender's claimed organization, or uses a URL shortener to hide the true destination.",
    source: "https://www.cisa.gov/secure-our-world/recognize-and-report-phishing",
  },
  {
    id: "unexpected-attachment",
    name: "Unexpected attachment",
    explanation:
      "An email from an unexpected sender contains a file, especially .exe, .zip, or macro-enabled documents.",
    source: "https://www.cisa.gov/secure-our-world/recognize-and-report-phishing",
  },
]);

/**
 * Merge a base taxonomy with app-specific flags.
 * Returns an error if any flag in appFlags shares an id with base.
 */
export function mergeTaxonomy(
  base: readonly RedFlag[],
  appFlags: readonly RedFlag[]
): readonly RedFlag[] | EngineError {
  const baseIds = new Set(base.map((f) => f.id));
  for (const flag of appFlags) {
    if (baseIds.has(flag.id)) {
      return {
        kind: "engine-error" as const,
        message: `Duplicate flag id '${flag.id}': app taxonomy may not redefine a base flag`,
      };
    }
  }
  return Object.freeze([...base, ...appFlags]);
}

/**
 * Look up a flag by id in the taxonomy.
 * Returns the flag if found, undefined otherwise.
 */
export function lookupFlag(
  id: string,
  taxonomy: readonly RedFlag[]
): RedFlag | undefined {
  return taxonomy.find((f) => f.id === id);
}
