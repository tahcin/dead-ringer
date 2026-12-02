import type { RedFlag, EngineError } from "./types.ts";

/**
 * Base taxonomy of red flags across all scam types.
 * Each entry has an official source URL from FTC, FBI IC3, or CISA.
 */
export const BASE_TAXONOMY: readonly RedFlag[] = Object.freeze([
  {
    id: "urgency",
    name: "A rush that leaves no time to think",
    explanation:
      "They say it has to happen right now, in two minutes or by five o'clock, because a person who stops to check will spot the scam.",
    source: "https://consumer.ftc.gov/all-scams/family-emergency-scams",
  },
  {
    id: "secrecy",
    name: "Being told to keep it secret",
    explanation:
      "They ask you not to tell your family, the bank staff or the cashier, because one other person would see through it straight away.",
    source: "https://consumer.ftc.gov/all-scams/family-emergency-scams",
  },
  {
    id: "unusual-payment",
    name: "A strange way to pay",
    explanation:
      "They want gift cards, a wire transfer, crypto or a payment app, or a new bank account. Real banks, courts and agencies never ask you to pay in gift cards or crypto, or to move your money to a new account to keep it safe.",
    source: "https://consumer.ftc.gov/gift-card-scams",
  },
  {
    id: "emotional-manipulation",
    name: "Using fear or love to rush you",
    explanation:
      "A crying relative or a scary threat is meant to make you act before you think. A familiar voice can be faked, so it proves nothing on its own.",
    source: "https://consumer.ftc.gov/all-scams/family-emergency-scams",
  },
  {
    id: "one-time-code",
    name: "Asking for the code you were just sent",
    explanation:
      "That code is how your bank knows it's really you. No real bank, company or fraud team will ever ask you to read it out.",
    source: "https://consumer.ftc.gov/consumer-alerts/2024/06/got-call-about-fraud-activity-your-bank-account-it-could-be-scammer",
  },
  {
    id: "authority-claim",
    name: "Someone claiming to be official",
    explanation:
      "They say they're your bank's fraud team, a government officer or tech support. A title, a badge number or a confident voice is not proof.",
    source: "https://consumer.ftc.gov/consumer-alerts/2024/06/got-call-about-fraud-activity-your-bank-account-it-could-be-scammer",
  },
  {
    id: "spoofing",
    name: "A name or number that looks right",
    explanation:
      "Caller ID and email display names are easy to fake. Check the real number or address, and call back on one you already trust.",
    source: "https://consumer.ftc.gov/phone-scams",
  },
  {
    id: "channel-switch",
    name: "Keeping you off the usual channel",
    explanation:
      "They want it done their way: by email only, through an app they send you, or on a number they give you, so you can't check with the real person.",
    source: "https://consumer.ftc.gov/phone-scams",
  },
  {
    id: "mismatched-link",
    name: "A link that goes somewhere else",
    explanation:
      "The button says one thing and the real address says another. Hover over it, or press and hold on a phone, before you click.",
    source: "https://www.cisa.gov/secure-our-world/recognize-and-report-phishing",
  },
  {
    id: "unexpected-attachment",
    name: "An attachment you weren't expecting",
    explanation:
      "A file from a stranger, or a zip pretending to be a PDF, can carry malware. Ask the sender another way before you open it.",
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
