import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { parseSchema, checkRefs, checkReachability, checkNoExitCycles, checkSafeEnding, checkTaxonomy, checkSecretRefs, checkLength, checkReadability, checkSources, checkExit } from "./rules.ts";
import { BASE_TAXONOMY } from "../taxonomy.ts";
import type { ValidationError, ValidatorJsonOutput, Drill } from "../types.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Recursively find all drill files matching drills glob
 */
function findDrillFiles(startPath: string): string[] {
  const files: string[] = [];

  function walk(dir: string): void {
    try {
      const entries = readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = resolve(dir, entry.name);
        
        // Skip node_modules, dist, and .git directories
        if (entry.isDirectory()) {
          const name = entry.name.toLowerCase();
          if (name === "node_modules" || name === "dist" || name === ".git") {
            continue;
          }
          walk(fullPath);
        } else if (entry.isFile() && entry.name.endsWith(".json")) {
          // Check if path contains /drills/
          if (fullPath.includes("/drills/") || fullPath.includes("\\drills\\")) {
            files.push(fullPath);
          }
        }
      }
    } catch {
      // Skip inaccessible directories
    }
  }

  walk(startPath);
  return files;
}

/**
 * Validate a single drill file.
 * Returns all validation errors found.
 */
function validateDrill(filePath: string): ValidationError[] {
  const errors: ValidationError[] = [];
  let raw: unknown;

  try {
    const content = readFileSync(filePath, "utf-8");
    raw = JSON.parse(content);
  } catch (e) {
    errors.push({
      file: filePath,
      field: "",
      message: `Failed to parse JSON: ${e instanceof Error ? e.message : "Unknown error"}`,
    });
    return errors;
  }

  // Run all validator rules
  const schemaResult = parseSchema(raw);
  if (Array.isArray(schemaResult)) {
    // Schema errors; set file path
    for (const err of schemaResult) {
      err.file = filePath;
      errors.push(err);
    }
    return errors; // Skip further validation if schema is invalid
  }

  const drill = schemaResult.drill;

  // Run all rules in order
  const rules = [
    () => checkRefs(drill, filePath),
    () => checkReachability(drill, filePath),
    () => checkNoExitCycles(drill, filePath),
    () => checkSafeEnding(drill, filePath),
    () => checkTaxonomy(drill, BASE_TAXONOMY, filePath),
    () => checkSecretRefs(drill, filePath),
    () => checkLength(drill, filePath),
    () => checkReadability(drill, filePath, 8.0),
    () => checkSources(drill, filePath),
    () => checkExit(drill, filePath),
  ];

  for (const rule of rules) {
    errors.push(...rule());
  }

  return errors;
}

/**
 * Main CLI entry point.
 */
async function main() {
  const args = process.argv.slice(2);
  const jsonFlag = args.includes("--json");

  // Determine search paths
  let searchPaths: string[] = [];
  let explicitFiles: string[] = [];
  const filteredArgs = args.filter((arg) => arg && !arg.startsWith("--"));
  
  if (filteredArgs.length > 0) {
    for (const arg of filteredArgs) {
      const fullPath = resolve(process.cwd(), arg);
      
      // Check if it's a directory
      try {
        const stat = statSync(fullPath);
        if (stat.isDirectory()) {
          searchPaths.push(fullPath);
        } else {
          // It's a file (or doesn't exist)
          explicitFiles.push(fullPath);
        }
      } catch {
        // If stat fails, assume it's a file path
        explicitFiles.push(fullPath);
      }
    }
  } else {
    // Default to current working directory
    searchPaths = [process.cwd()];
  }

  // Find all drill files
  const allFiles: string[] = [];
  
  if (explicitFiles.length > 0) {
    // If explicit files are provided, ONLY validate those files
    allFiles.push(...explicitFiles);
  } else {
    // Otherwise, search for files in the given directories
    for (const basePath of searchPaths) {
      allFiles.push(...findDrillFiles(basePath));
    }
  }

  // Deduplicate files
  const uniqueFiles = [...new Set(allFiles)];

  if (uniqueFiles.length === 0) {
    if (jsonFlag) {
      console.log(
        JSON.stringify({
          valid: true,
          files: [],
        } as ValidatorJsonOutput)
      );
    } else {
      console.log("No drill files found");
    }
    process.exit(0);
  }

  // Validate each file
  const fileResults: Array<{ file: string; errors: ValidationError[] }> = [];
  let totalErrors = 0;

  for (const file of uniqueFiles) {
    const errors = validateDrill(file);
    fileResults.push({ file, errors });
    totalErrors += errors.length;
  }

  // Output results
  if (jsonFlag) {
    const output: ValidatorJsonOutput = {
      valid: totalErrors === 0,
      files: fileResults,
    };
    console.log(JSON.stringify(output, null, 2));
  } else {
    if (totalErrors === 0) {
      console.log(`✓ ${uniqueFiles.length} file(s) valid`);
    } else {
      for (const result of fileResults) {
        if (!result) continue;
        for (const err of result.errors) {
          const field = err.field ? ` [${err.field}]` : "";
          console.log(`${result.file}${field}: ${err.message}`);
        }
      }
    }
  }

  // Exit with appropriate code
  process.exit(totalErrors === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("Validator error:", e);
  process.exit(1);
});
