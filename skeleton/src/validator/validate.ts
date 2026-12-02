// One entry point for every validator rule, shared by the CLI, the Kiro hook and the drill-lab MCP server.
import { parseSchema, checkRefs, checkReachability, checkNoExitCycles, checkSafeEnding, checkTaxonomy, checkSecretRefs, checkLength, checkReadability, checkSources, checkExit } from "./rules.ts";
import { BASE_TAXONOMY } from "../taxonomy.ts";
import type { Drill, RedFlag, ValidationError } from "../types.ts";

export interface ValidateOptions {
  taxonomy?: readonly RedFlag[];
  maxGrade?: number;
}

/** Validate an already-parsed drill object. Returns every error found, or an empty array. */
export function validateRaw(raw: unknown, file: string, options: ValidateOptions = {}): { drill?: Drill; errors: ValidationError[] } {
  const schemaResult = parseSchema(raw);
  if (Array.isArray(schemaResult)) {
    return { errors: schemaResult.map((err) => ({ ...err, file })) };
  }
  const drill = schemaResult.drill;
  const taxonomy = options.taxonomy ?? BASE_TAXONOMY;
  const errors = [
    ...checkRefs(drill, file),
    ...checkReachability(drill, file),
    ...checkNoExitCycles(drill, file),
    ...checkSafeEnding(drill, file),
    ...checkTaxonomy(drill, taxonomy, file),
    ...checkSecretRefs(drill, file),
    ...checkLength(drill, file),
    ...checkReadability(drill, file, options.maxGrade ?? 8.0),
    ...checkSources(drill, file),
    ...checkExit(drill, file),
  ];
  return { drill, errors };
}
