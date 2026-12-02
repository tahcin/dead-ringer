// drill-lab: an MCP server that lets Kiro (or any MCP client) check a drill before a person plays it.
// Run with: node skeleton/src/mcp/server.ts   (configured in .kiro/settings/mcp.json)
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { validateRaw } from "../validator/validate.ts";
import { walkPaths } from "./walk.ts";
import { BASE_TAXONOMY } from "../taxonomy.ts";

const root = process.cwd();
const text = (value: unknown) => ({ content: [{ type: "text" as const, text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }] });

function load(path: string): unknown {
  return JSON.parse(readFileSync(resolve(root, path), "utf8"));
}

const server = new McpServer({ name: "drill-lab", version: "1.0.0" });

server.registerTool(
  "validate_drill",
  {
    title: "Validate a drill",
    description: "Run every Dead Ringer validator rule on one drill file and return the errors (an empty list means it passes).",
    inputSchema: { path: z.string().describe("Path to the drill JSON, relative to the repo root") },
  },
  async ({ path }) => {
    try {
      const { errors } = validateRaw(load(path), path);
      return text({ path, valid: errors.length === 0, errors });
    } catch (e) {
      return text({ path, valid: false, errors: [{ file: path, field: "", message: `Could not read JSON: ${(e as Error).message}` }] });
    }
  },
);

server.registerTool(
  "walk_paths",
  {
    title: "Walk every path through a drill",
    description:
      "Play every possible path through a drill with the real engine and report each path's choices, outcome, flags caught and missed, and secrets revealed, plus flags that can never be caught or never be missed and whether the safe exit always works.",
    inputSchema: {
      path: z.string().describe("Path to the drill JSON, relative to the repo root"),
      limit: z.number().int().min(1).max(5000).optional().describe("Maximum number of paths to return (default 2000)"),
    },
  },
  async ({ path, limit }) => {
    const { drill, errors } = validateRaw(load(path), path);
    if (!drill) {
      return text({ path, error: "Drill does not parse; run validate_drill first.", errors });
    }
    return text(walkPaths(drill, limit ?? 2000));
  },
);

server.registerTool(
  "list_red_flags",
  {
    title: "List red flags",
    description: "List the base red-flag taxonomy: id, plain name, explanation and the official source each one is tied to.",
    inputSchema: {},
  },
  async () => text(BASE_TAXONOMY),
);

server.registerTool(
  "list_drills",
  {
    title: "List drills",
    description: "List every drill in apps/*/drills with its id, title, audience and the flags it teaches.",
    inputSchema: {},
  },
  async () => {
    const out: Array<{ app: string; file: string; id?: string; title?: string; audience?: string; flags?: string[] }> = [];
    const apps = existsSync(join(root, "apps")) ? readdirSync(join(root, "apps")) : [];
    for (const app of apps) {
      const dir = join(root, "apps", app, "drills");
      if (!existsSync(dir)) continue;
      for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
        try {
          const d = JSON.parse(readFileSync(join(dir, f), "utf8"));
          const flags = new Set<string>();
          for (const n of Object.values(d.nodes ?? {}) as Array<{ choices?: Array<{ catches?: string[]; misses?: string[] }> }>) {
            for (const c of n.choices ?? []) [...(c.catches ?? []), ...(c.misses ?? [])].forEach((x) => flags.add(x));
          }
          out.push({ app, file: join("apps", app, "drills", f), id: d.id, title: d.title, audience: d.audience, flags: [...flags] });
        } catch {
          out.push({ app, file: join("apps", app, "drills", f) });
        }
      }
    }
    return text(out);
  },
);

await server.connect(new StdioServerTransport());
