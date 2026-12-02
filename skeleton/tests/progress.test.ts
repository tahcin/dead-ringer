import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { recordCompletion, getProgress, clearProgress } from "../src/progress.ts";
import type { Outcome } from "../src/types.ts";

// Mock localStorage
const mockLocalStorage = {
  store: new Map<string, string>(),
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  },
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  },
  removeItem(key: string): void {
    this.store.delete(key);
  },
  clear(): void {
    this.store.clear();
  },
};

describe("progress.ts", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockLocalStorage.clear();
    
    // Setup global mocks
    if (typeof window === "undefined") {
      (global as any).window = {};
    }
    
    // Set both window.localStorage and global.localStorage
    // (browsers have localStorage as a global alias for window.localStorage)
    (global.window as any).localStorage = mockLocalStorage;
    (global as any).localStorage = mockLocalStorage;
    vi.useFakeTimers();
  });
  
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    if ((global.window as any)?.localStorage === mockLocalStorage) {
      delete (global.window as any).localStorage;
    }
  });
  
  it("recording a new drill stores the entry (R-58)", () => {
    const drillId = "test-drill";
    const outcome: Outcome = "safe";
    const now = new Date("2026-01-01T12:00:00Z");
    vi.setSystemTime(now);
    
    recordCompletion(drillId, outcome);
    
    const progress = getProgress();
    expect(progress[drillId]).toEqual({
      outcome: "safe",
      completedAt: now.toISOString(),
    });
  });
  
  it("recording safe over an existing scammed entry updates to safe (R-59)", () => {
    const drillId = "test-drill";
    
    // First record scammed
    const time1 = new Date("2026-01-01T12:00:00Z");
    vi.setSystemTime(time1);
    recordCompletion(drillId, "scammed");
    
    // Then record safe (should update)
    const time2 = new Date("2026-01-01T12:01:00Z");
    vi.setSystemTime(time2);
    recordCompletion(drillId, "safe");
    
    const progress = getProgress();
    expect(progress[drillId]).toEqual({
      outcome: "safe",
      completedAt: time2.toISOString(),
    });
  });
  
  it("recording scammed over an existing safe entry leaves safe intact (R-60)", () => {
    const drillId = "test-drill";
    
    // First record safe
    const time1 = new Date("2026-01-01T12:00:00Z");
    vi.setSystemTime(time1);
    recordCompletion(drillId, "safe");
    
    // Then try to record scammed (should NOT update)
    const time2 = new Date("2026-01-01T12:01:00Z");
    vi.setSystemTime(time2);
    recordCompletion(drillId, "scammed");
    
    const progress = getProgress();
    expect(progress[drillId]).toEqual({
      outcome: "safe", // Still safe, not scammed
      completedAt: time1.toISOString(), // Original time
    });
  });
  
  it("getProgress returns all recorded entries (R-61)", () => {
    const time1 = new Date("2026-01-01T12:00:00Z");
    vi.setSystemTime(time1);
    recordCompletion("drill-1", "safe");
    
    const time2 = new Date("2026-01-01T12:01:00Z");
    vi.setSystemTime(time2);
    recordCompletion("drill-2", "partial");
    
    const time3 = new Date("2026-01-01T12:02:00Z");
    vi.setSystemTime(time3);
    recordCompletion("drill-3", "scammed");
    
    const progress = getProgress();
    expect(Object.keys(progress)).toHaveLength(3);
    expect(progress["drill-1"]).toEqual({ outcome: "safe", completedAt: time1.toISOString() });
    expect(progress["drill-2"]).toEqual({ outcome: "partial", completedAt: time2.toISOString() });
    expect(progress["drill-3"]).toEqual({ outcome: "scammed", completedAt: time3.toISOString() });
  });
  
  it("clearProgress removes all Dead Ringer keys and no others (R-62)", () => {
    // Set up some data
    mockLocalStorage.setItem("dead-ringer-progress", JSON.stringify({
      "drill-1": { outcome: "safe", completedAt: "2026-01-01T12:00:00Z" },
    }));
    mockLocalStorage.setItem("other-key", "other-value");
    
    // Actually call clearProgress
    clearProgress();
    
    expect(mockLocalStorage.getItem("dead-ringer-progress")).toBeNull();
    expect(mockLocalStorage.getItem("other-key")).toBe("other-value");
  });
  
  it("when localStorage.setItem throws, recordCompletion does not throw (R-63)", () => {
    vi.spyOn(mockLocalStorage, "setItem").mockImplementation(() => {
      throw new Error("Storage quota exceeded");
    });
    
    // Should not throw
    expect(() => recordCompletion("test", "safe")).not.toThrow();
    
    // Should have tried to set item
    expect(mockLocalStorage.setItem).toHaveBeenCalled();
  });
  
  it("when localStorage.getItem throws, getProgress returns {} and does not throw (R-63)", () => {
    vi.spyOn(mockLocalStorage, "getItem").mockImplementation(() => {
      throw new Error("Storage inaccessible");
    });
    
    // Should not throw
    expect(() => getProgress()).not.toThrow();
    
    // Should return empty object
    expect(getProgress()).toEqual({});
  });
  
  it("when localStorage is undefined, functions work without throwing", () => {
    delete (global as any).window.localStorage;
    
    // Should not throw
    expect(() => recordCompletion("test", "safe")).not.toThrow();
    expect(() => getProgress()).not.toThrow();
    expect(() => clearProgress()).not.toThrow();
    
    // getProgress should return empty object
    expect(getProgress()).toEqual({});
  });
  
  it("handles corrupted localStorage data gracefully", () => {
    // Set invalid JSON
    mockLocalStorage.setItem("dead-ringer-progress", "not-json");
    
    // Should return empty object
    expect(getProgress()).toEqual({});
    
    // Set invalid shape
    mockLocalStorage.setItem("dead-ringer-progress", JSON.stringify({
      "drill-1": { outcome: "invalid", completedAt: 123 }, // wrong types
    }));
    
    // Should filter out invalid entries
    const progress = getProgress();
    expect(progress).toEqual({});
  });
  
  it("updates partial or auto outcomes normally", () => {
    const drillId = "test-drill";
    
    // Record partial
    recordCompletion(drillId, "partial");
    
    // Update to auto
    recordCompletion(drillId, "auto");
    
    // Should have auto (last recorded)
    const progress = getProgress();
    expect(progress[drillId]?.outcome).toBe("auto");
  });
});