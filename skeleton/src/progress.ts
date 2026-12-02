import type { Outcome, ProgressEntry, ProgressMap } from "./types.ts";

const STORAGE_KEY = "dead-ringer-progress";

/**
 * Progress adapter for localStorage.
 * Wraps all localStorage calls in try/catch.
 */
export function recordCompletion(drillId: string, outcome: Outcome): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return;
    }
    
    const existing = getProgress();
    const entry: ProgressEntry = {
      outcome,
      completedAt: new Date().toISOString(),
    };
    
    // Rule: safe overrides scammed, scammed does not override safe
    const current = existing[drillId];
    if (current) {
      if (current.outcome === "safe" && outcome === "scammed") {
        return; // Keep safe, don't downgrade to scammed
      }
      if (current.outcome === "scammed" && outcome === "safe") {
        // Upgrade from scammed to safe
        existing[drillId] = entry;
      } else {
        // For other cases (partial, auto, or same outcome), update
        existing[drillId] = entry;
      }
    } else {
      existing[drillId] = entry;
    }
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
  } catch {
    // Silently fail if localStorage is unavailable or throws
  }
}

export function getProgress(): ProgressMap {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return {};
    }
    
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    
    const parsed = JSON.parse(raw);
    // Validate shape (best effort)
    if (typeof parsed !== "object" || parsed === null) {
      return {};
    }
    
    const result: ProgressMap = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof key !== "string") continue;
      if (typeof value !== "object" || value === null) continue;
      
      const entry = value as Record<string, unknown>;
      if (
        typeof entry.outcome === "string" &&
        ["safe", "partial", "scammed", "auto"].includes(entry.outcome) &&
        typeof entry.completedAt === "string"
      ) {
        result[key] = {
          outcome: entry.outcome as Outcome,
          completedAt: entry.completedAt,
        };
      }
    }
    
    return result;
  } catch {
    return {};
  }
}

export function clearProgress(): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return;
    }
    
    // Remove only our key, leave other keys intact
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Silently fail
  }
}