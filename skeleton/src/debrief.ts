import type {
  RunResult,
  Drill,
  RedFlag,
  DebriefReport,
  DebriefCaughtItem,
  DebriefMissedItem,
} from "./types.ts";

/**
 * Produce a plain-language debrief report for a completed run.
 * Never throws: wraps in try/catch for the totality guarantee.
 */
export function debrief(
  result: RunResult,
  drill: Drill,
  taxonomy: readonly RedFlag[]
): DebriefReport {
  try {
    // Build flag lookup map
    const flagMap = new Map(taxonomy.map((f) => [f.id, f]));

    // Generate summary based on outcome
    const summary = generateSummary(result.outcome);

    // Build caught items
    const caughtItems: DebriefCaughtItem[] = result.flagsCaught.map((flagId) => {
      const flag = flagMap.get(flagId);
      return {
        flagId,
        name: flag?.name ?? `Unknown flag: ${flagId}`,
        explanation: flag?.explanation ?? "No explanation available",
        sourceUrl: flag?.source ?? "https://example.com",
      };
    });

    // Build missed items
    const missedItems: DebriefMissedItem[] = result.flagsMissed.map((flagId) => {
      const flag = flagMap.get(flagId);
      const explanation = flag?.explanation ?? "No explanation available";
      return {
        flagId,
        name: flag?.name ?? `Unknown flag: ${flagId}`,
        tip: `Here's what to look for: ${explanation}`,
        sourceUrl: flag?.source ?? "https://example.com",
      };
    });

    // Resolve secrets to labels
    const infoRevealed = result.infoRevealed.map((secretId) => ({
      id: secretId,
      label: drill.secrets[secretId] ?? secretId,
    }));

    return {
      summary,
      outcome: result.outcome,
      haunting: result.haunting,
      caughtItems,
      missedItems,
      infoRevealed,
      drillSources: drill.sources,
    };
  } catch {
    // Fallback debrief on any unexpected error
    return {
      summary: "Thanks for practising. The red flags below are the ones to remember.",
      outcome: result.outcome,
      haunting: result.haunting,
      caughtItems: [],
      missedItems: [],
      infoRevealed: [],
      drillSources: drill.sources,
    };
  }
}

/**
 * Generate a kind, plain-language summary based on outcome.
 */
function generateSummary(outcome: string): string {
  switch (outcome) {
    case "safe":
      return "You got through that one safely, and the caller got nothing from you.";
    case "partial":
      return "You stopped it in time, but a few red flags slipped past you along the way. They are listed below.";
    case "scammed":
      return "This one got through, which is exactly why we practise. Here is what to watch for next time.";
    case "auto":
      // This should not happen since auto is computed by endRun
      return "Thanks for practising. The red flags below are the ones to remember.";
    default:
      return "Thanks for practising. The red flags below are the ones to remember.";
  }
}
