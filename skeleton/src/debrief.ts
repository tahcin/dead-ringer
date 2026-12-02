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
 * Never throws — wraps in try/catch for totality guarantee.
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
      summary: "Thank you for practicing. Keep learning about scams to stay safe.",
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
      return "Great work! You handled that safely. You recognized the red flags and didn't give away any information.";
    case "partial":
      return "Good effort. You caught some red flags, but there's always more to learn. Keep practicing.";
    case "scammed":
      return "It happens to everyone. This was practice, so now you know what to watch for next time. Here's what gave you away:";
    case "auto":
      // This should not happen since auto is computed by endRun
      return "Thank you for practicing. Keep learning about scams to stay safe.";
    default:
      return "Thank you for practicing. Keep learning about scams to stay safe.";
  }
}
