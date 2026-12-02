import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { walkPaths } from "../src/mcp/walk.ts";
import type { Drill } from "../src/types.ts";

const root = join(import.meta.dirname, "..", "..");
const drills: Array<[string, Drill]> = readdirSync(join(root, "apps")).flatMap((app) =>
  readdirSync(join(root, "apps", app, "drills"))
    .filter((f) => f.endsWith(".json"))
    .map((f) => [`${app}/${f}`, JSON.parse(readFileSync(join(root, "apps", app, "drills", f), "utf8")) as Drill] as [string, Drill]),
);

describe("walkPaths over every shipped drill", () => {
  it.each(drills)("%s: every path ends, at least one is safe, every flag can be caught and missed", (_name, drill) => {
    const report = walkPaths(drill);
    expect(report.truncated).toBe(false);
    expect(report.paths.length).toBeGreaterThan(0);
    expect(report.outcomes.safe ?? 0).toBeGreaterThan(0);
    expect(report.neverCatchable).toEqual([]);
    expect(report.neverMissable).toEqual([]);
    if (drill.exit) expect(report.exitAlwaysSafe).toBe(true);
    for (const p of report.paths) expect(["safe", "partial", "scammed"]).toContain(p.outcome);
  });
});
