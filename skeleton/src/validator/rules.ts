import type {
  Drill,
  Node,
  Choice,
  Ending,
  ValidationError,
  RedFlag,
} from "../types.ts";

/**
 * Parse raw JSON into a Drill or return validation errors.
 * Uses manual type-narrowing. Accepts any string for audience and channel.
 */
export function parseSchema(raw: unknown): { drill: Drill } | ValidationError[] {
  const errors: ValidationError[] = [];
  const file = ""; // Will be set by caller

  // Top-level must be an object
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    errors.push({
      file,
      field: "",
      message: "Drill must be a JSON object",
    });
    return errors;
  }

  const obj = raw as Record<string, unknown>;

  // Required string fields
  for (const field of ["id", "title", "audience", "channel"]) {
    if (typeof obj[field] !== "string") {
      errors.push({
        file,
        field,
        message: `${field} must be a string`,
      });
    }
  }

  if (typeof obj.title === "string" && obj.title.length > 60) {
    errors.push({
      file,
      field: "title",
      message: "title must be ≤ 60 characters",
    });
  }

  // sources must be non-empty array
  if (!Array.isArray(obj.sources) || obj.sources.length === 0) {
    errors.push({
      file,
      field: "sources",
      message: "sources must be a non-empty array",
    });
  } else {
    for (let i = 0; i < obj.sources.length; i++) {
      const src = obj.sources[i];
      if (typeof src !== "object" || src === null) {
        errors.push({
          file,
          field: `sources[${i}]`,
          message: "each source must be an object",
        });
      } else {
        const srcObj = src as Record<string, unknown>;
        if (typeof srcObj.label !== "string") {
          errors.push({
            file,
            field: `sources[${i}].label`,
            message: "label must be a string",
          });
        }
        if (typeof srcObj.url !== "string") {
          errors.push({
            file,
            field: `sources[${i}].url`,
            message: "url must be a string",
          });
        } else if (!srcObj.url.startsWith("https://")) {
          errors.push({
            file,
            field: `sources[${i}].url`,
            message: "url must start with https://",
          });
        }
      }
    }
  }

  // secrets must be record of strings
  if (typeof obj.secrets !== "object" || obj.secrets === null || Array.isArray(obj.secrets)) {
    errors.push({
      file,
      field: "secrets",
      message: "secrets must be an object",
    });
  } else {
    const secrets = obj.secrets as Record<string, unknown>;
    for (const key in secrets) {
      if (typeof secrets[key] !== "string") {
        errors.push({
          file,
          field: `secrets.${key}`,
          message: "secret values must be strings",
        });
      }
    }
  }

  // nodes must be non-empty record
  if (typeof obj.nodes !== "object" || obj.nodes === null || Array.isArray(obj.nodes)) {
    errors.push({
      file,
      field: "nodes",
      message: "nodes must be an object",
    });
  } else {
    const nodes = obj.nodes as Record<string, unknown>;
    const nodeKeys = Object.keys(nodes);

    if (nodeKeys.length === 0) {
      errors.push({
        file,
        field: "nodes",
        message: "nodes must contain at least one entry",
      });
    }

    for (const nodeId in nodes) {
      const node = nodes[nodeId];
      if (typeof node !== "object" || node === null) {
        errors.push({
          file,
          field: `nodes.${nodeId}`,
          message: "node must be an object",
        });
        continue;
      }

      const nodeObj = node as Record<string, unknown>;

      // say must be string if present
      if ("say" in nodeObj && typeof nodeObj.say !== "string") {
        errors.push({
          file,
          field: `nodes.${nodeId}.say`,
          message: "say must be a string",
        });
      }

      // choices must be array
      if (!Array.isArray(nodeObj.choices)) {
        errors.push({
          file,
          field: `nodes.${nodeId}.choices`,
          message: "choices must be an array",
        });
        continue;
      }

      let hasNonInspect = false;

      for (let i = 0; i < nodeObj.choices.length; i++) {
        const choice = nodeObj.choices[i];
        if (typeof choice !== "object" || choice === null) {
          errors.push({
            file,
            field: `nodes.${nodeId}.choices[${i}]`,
            message: "choice must be an object",
          });
          continue;
        }

        const choiceObj = choice as Record<string, unknown>;

        // Check if inspect
        const isInspect = choiceObj.inspect === true;

        // label must be string
        if (typeof choiceObj.label !== "string") {
          errors.push({
            file,
            field: `nodes.${nodeId}.choices[${i}].label`,
            message: "label must be a string",
          });
        } else if (choiceObj.label.length > 60) {
          errors.push({
            file,
            field: `nodes.${nodeId}.choices[${i}].label`,
            message: "label must be ≤ 60 characters",
          });
        }

        if (isInspect) {
          // Inspect choice must not have next
          if ("next" in choiceObj) {
            errors.push({
              file,
              field: `nodes.${nodeId}.choices[${i}]`,
              message: "inspect choice must not have next field",
            });
          }
        } else {
          hasNonInspect = true;
          // Standard choice must have next
          if (typeof choiceObj.next !== "string") {
            errors.push({
              file,
              field: `nodes.${nodeId}.choices[${i}].next`,
              message: "next must be a string",
            });
          }
        }

        // reveals must be string array if present
        if ("reveals" in choiceObj) {
          if (!Array.isArray(choiceObj.reveals)) {
            errors.push({
              file,
              field: `nodes.${nodeId}.choices[${i}].reveals`,
              message: "reveals must be an array",
            });
          } else {
            for (let j = 0; j < choiceObj.reveals.length; j++) {
              if (typeof choiceObj.reveals[j] !== "string") {
                errors.push({
                  file,
                  field: `nodes.${nodeId}.choices[${i}].reveals[${j}]`,
                  message: "each reveal must be a string",
                });
              }
            }
          }
        }

        // catches must be string array if present
        if ("catches" in choiceObj) {
          if (!Array.isArray(choiceObj.catches)) {
            errors.push({
              file,
              field: `nodes.${nodeId}.choices[${i}].catches`,
              message: "catches must be an array",
            });
          } else {
            for (let j = 0; j < choiceObj.catches.length; j++) {
              if (typeof choiceObj.catches[j] !== "string") {
                errors.push({
                  file,
                  field: `nodes.${nodeId}.choices[${i}].catches[${j}]`,
                  message: "each catch must be a string",
                });
              }
            }
          }
        }

        // misses must be string array if present (standard choice only)
        if (!isInspect && "misses" in choiceObj) {
          if (!Array.isArray(choiceObj.misses)) {
            errors.push({
              file,
              field: `nodes.${nodeId}.choices[${i}].misses`,
              message: "misses must be an array",
            });
          } else {
            for (let j = 0; j < choiceObj.misses.length; j++) {
              if (typeof choiceObj.misses[j] !== "string") {
                errors.push({
                  file,
                  field: `nodes.${nodeId}.choices[${i}].misses[${j}]`,
                  message: "each miss must be a string",
                });
              }
            }
          }
        }
      }

      if (nodeObj.choices.length > 0 && !hasNonInspect) {
        errors.push({
          file,
          field: `nodes.${nodeId}`,
          message: "node must have at least one non-inspect choice",
        });
      }
    }
  }

  // endings must be non-empty record
  if (typeof obj.endings !== "object" || obj.endings === null || Array.isArray(obj.endings)) {
    errors.push({
      file,
      field: "endings",
      message: "endings must be an object",
    });
  } else {
    const endings = obj.endings as Record<string, unknown>;
    if (Object.keys(endings).length === 0) {
      errors.push({
        file,
        field: "endings",
        message: "endings must contain at least one entry",
      });
    }

    for (const endId in endings) {
      const ending = endings[endId];
      if (typeof ending !== "object" || ending === null) {
        errors.push({
          file,
          field: `endings.${endId}`,
          message: "ending must be an object",
        });
        continue;
      }

      const endObj = ending as Record<string, unknown>;

      if (endObj.terminal !== true) {
        errors.push({
          file,
          field: `endings.${endId}.terminal`,
          message: "terminal must be true",
        });
      }

      if (!["safe", "partial", "scammed", "auto"].includes(endObj.outcome as string)) {
        errors.push({
          file,
          field: `endings.${endId}.outcome`,
          message: 'outcome must be "safe", "partial", "scammed", or "auto"',
        });
      }

      if (typeof endObj.debrief !== "string") {
        errors.push({
          file,
          field: `endings.${endId}.debrief`,
          message: "debrief must be a string",
        });
      } else if (endObj.debrief.length > 300) {
        errors.push({
          file,
          field: `endings.${endId}.debrief`,
          message: "debrief must be ≤ 300 characters",
        });
      }
    }
  }

  // exit is optional but if present must be valid
  if ("exit" in obj && obj.exit !== null && obj.exit !== undefined) {
    if (typeof obj.exit !== "object" || Array.isArray(obj.exit)) {
      errors.push({
        file,
        field: "exit",
        message: "exit must be an object",
      });
    } else {
      const exitObj = obj.exit as Record<string, unknown>;
      if (typeof exitObj.label !== "string") {
        errors.push({
          file,
          field: "exit.label",
          message: "label must be a string",
        });
      }
      if (typeof exitObj.endings !== "string") {
        errors.push({
          file,
          field: "exit.endings",
          message: "endings must be a string",
        });
      }
      if ("catches" in exitObj) {
        if (!Array.isArray(exitObj.catches)) {
          errors.push({
            file,
            field: "exit.catches",
            message: "catches must be an array",
          });
        } else {
          for (let i = 0; i < exitObj.catches.length; i++) {
            if (typeof exitObj.catches[i] !== "string") {
              errors.push({
                file,
                field: `exit.catches[${i}]`,
                message: "each catch must be a string",
              });
            }
          }
        }
      }
    }
  }

  if (errors.length > 0) {
    return errors;
  }

  // Build and return Drill
  return {
    drill: {
      id: obj.id as string,
      title: obj.title as string,
      audience: obj.audience as string,
      channel: obj.channel as string,
      sources: (obj.sources as Array<{ label: string; url: string }>),
      secrets: (obj.secrets as Record<string, string>) || {},
      nodes: (obj.nodes as Record<string, Node>),
      endings: (obj.endings as Record<string, Ending>),
      exit: (obj.exit as never),
    },
  };
}

/**
 * Check that all standard choice.next references exist in nodes or endings.
 */
export function checkRefs(drill: Drill, file: string): ValidationError[] {
  const errors: ValidationError[] = [];
  const validIds = new Set([...Object.keys(drill.nodes), ...Object.keys(drill.endings)]);

  for (const nodeId in drill.nodes) {
    const node = drill.nodes[nodeId];
    if (!node || !Array.isArray(node.choices)) continue;
    for (let i = 0; i < node.choices.length; i++) {
      const choice = node.choices[i];
      if (!choice) continue;
      if ("inspect" in choice && choice.inspect === true) {
        continue; // Inspect choices don't have next
      }
      const stdChoice = choice as Choice;
      if (stdChoice.next && !validIds.has(stdChoice.next)) {
        errors.push({
          file,
          field: `nodes.${nodeId}.choices[${i}].next`,
          message: `next '${stdChoice.next}' does not exist in nodes or endings`,
        });
      }
    }
  }

  return errors;
}

/**
 * Check reachability via BFS from start node (standard edges only).
 */
export function checkReachability(drill: Drill, file: string): ValidationError[] {
  const errors: ValidationError[] = [];
  const visited = new Set<string>();
  const queue = [Object.keys(drill.nodes)[0]];

  if (!queue[0]) return errors; // No start node

  while (queue.length > 0) {
    const nodeId = queue.shift();
    if (!nodeId || visited.has(nodeId)) continue;
    visited.add(nodeId);

    const node = drill.nodes[nodeId];
    if (!node || !Array.isArray(node.choices)) continue;

    for (const choice of node.choices) {
      if ("inspect" in choice && choice.inspect === true) {
        continue; // Inspect choices excluded
      }
      const stdChoice = choice as Choice;
      if (stdChoice.next && !visited.has(stdChoice.next)) {
        queue.push(stdChoice.next);
      }
    }
  }

  for (const nodeId in drill.nodes) {
    if (!visited.has(nodeId)) {
      errors.push({
        file,
        field: `nodes.${nodeId}`,
        message: `node '${nodeId}' is not reachable from the start node`,
      });
    }
  }

  return errors;
}

/**
 * Check no exitless cycles via reverse BFS from endings.
 */
export function checkNoExitCycles(drill: Drill, file: string): ValidationError[] {
  const errors: ValidationError[] = [];

  // Build reverse adjacency map (standard edges only)
  const reverseAdj: Record<string, string[]> = {};
  for (const nodeId in drill.nodes) {
    reverseAdj[nodeId] = [];
  }

  for (const nodeId in drill.nodes) {
    const node = drill.nodes[nodeId];
    if (!node || !Array.isArray(node.choices)) continue;
    for (const choice of node.choices) {
      if (!choice) continue;
      if ("inspect" in choice && choice.inspect === true) continue;
      const stdChoice = choice as Choice;
      if (stdChoice && stdChoice.next) {
        const nextId = stdChoice.next;
        if (!reverseAdj[nextId]) {
          reverseAdj[nextId] = [];
        }
        const adj = reverseAdj[nextId];
        if (adj) {
          adj.push(nodeId);
        }
      }
    }
  }

  // BFS backwards from endings
  const reachableFromEnding = new Set<string>();
  const queue = [...Object.keys(drill.endings)];

  while (queue.length > 0) {
    const id = queue.shift();
    if (!id || reachableFromEnding.has(id)) continue;
    reachableFromEnding.add(id);

    if (reverseAdj[id]) {
      for (const pred of reverseAdj[id]) {
        if (!reachableFromEnding.has(pred)) {
          queue.push(pred);
        }
      }
    }
  }

  // Any node not reachable from an ending is trapped
  for (const nodeId in drill.nodes) {
    if (!reachableFromEnding.has(nodeId)) {
      errors.push({
        file,
        field: `nodes.${nodeId}`,
        message: `node '${nodeId}' has no path to any ending (exitless cycle or dead end)`,
      });
    }
  }

  return errors;
}

/**
 * Check that at least one ending has outcome "safe" or "auto".
 */
export function checkSafeEnding(drill: Drill, file: string): ValidationError[] {
  const errors: ValidationError[] = [];
  const hasSafe = Object.values(drill.endings).some(
    (e) => e.outcome === "safe" || e.outcome === "auto"
  );

  if (!hasSafe) {
    errors.push({
      file,
      field: "endings",
      message: 'At least one ending must have outcome "safe" or "auto"',
    });
  }

  return errors;
}

/**
 * Check taxonomy: all flag IDs in catches/misses exist in taxonomy.
 */
export function checkTaxonomy(
  drill: Drill,
  taxonomy: readonly RedFlag[],
  file: string
): ValidationError[] {
  const errors: ValidationError[] = [];
  const flagIds = new Set(taxonomy.map((f) => f.id));

  for (const nodeId in drill.nodes) {
    const node = drill.nodes[nodeId];
    if (!node || !Array.isArray(node.choices)) continue;
    for (let i = 0; i < node.choices.length; i++) {
      const choice = node.choices[i];
      if (!choice) continue;

      const catches = choice.catches ?? [];
      for (let j = 0; j < catches.length; j++) {
        const flagId = catches[j];
        if (flagId && !flagIds.has(flagId)) {
          errors.push({
            file,
            field: `nodes.${nodeId}.choices[${i}].catches[${j}]`,
            message: `flag id '${flagId}' not found in taxonomy`,
          });
        }
      }

      if (!("inspect" in choice && choice.inspect === true)) {
        const misses = (choice as Choice).misses ?? [];
        for (let j = 0; j < misses.length; j++) {
          const flagId = misses[j];
          if (flagId && !flagIds.has(flagId)) {
            errors.push({
              file,
              field: `nodes.${nodeId}.choices[${i}].misses[${j}]`,
              message: `flag id '${flagId}' not found in taxonomy`,
            });
          }
        }
      }
    }
  }

  return errors;
}

/**
 * Check that all secret IDs in reveals exist in drill.secrets.
 */
export function checkSecretRefs(drill: Drill, file: string): ValidationError[] {
  const errors: ValidationError[] = [];
  const secretIds = new Set(Object.keys(drill.secrets));

  for (const nodeId in drill.nodes) {
    const node = drill.nodes[nodeId];
    if (!node || !Array.isArray(node.choices)) continue;
    for (let i = 0; i < node.choices.length; i++) {
      const choice = node.choices[i];
      if (!choice) continue;
      
      // Only standard choices have reveals
      if ("inspect" in choice && choice.inspect === true) continue;
      
      const stdChoice = choice as Choice;
      const reveals = stdChoice.reveals ?? [];
      for (let j = 0; j < reveals.length; j++) {
        const secretId = reveals[j];
        if (secretId && !secretIds.has(secretId)) {
          errors.push({
            file,
            field: `nodes.${nodeId}.choices[${i}].reveals[${j}]`,
            message: `secret id '${secretId}' not found in secrets`,
          });
        }
      }
    }
  }

  return errors;
}

/**
 * Check that say strings are ≤ 220 chars and labels ≤ 60 chars.
 */
export function checkLength(drill: Drill, file: string): ValidationError[] {
  const errors: ValidationError[] = [];

  for (const nodeId in drill.nodes) {
    const node = drill.nodes[nodeId];
    if (!node) continue;

    if (node.say && node.say.length > 220) {
      errors.push({
        file,
        field: `nodes.${nodeId}.say`,
        message: `say must be ≤ 220 characters (got ${node.say.length})`,
      });
    }

    if (!Array.isArray(node.choices)) continue;
    for (let i = 0; i < node.choices.length; i++) {
      const choice = node.choices[i];
      if (!choice || !choice.label) continue;
      if (choice.label.length > 60) {
        errors.push({
          file,
          field: `nodes.${nodeId}.choices[${i}].label`,
          message: `label must be ≤ 60 characters (got ${choice.label.length})`,
        });
      }
    }
  }

  return errors;
}

/**
 * Compute Flesch-Kincaid grade level.
 * FK = 0.39 * (words / sentences) + 11.8 * (syllables / words) - 15.59
 */
export function computeFK(text: string): number {
  if (!text || text.trim().length === 0) return 0;

  // Count sentences: split on . ? !
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0).length;
  if (sentences === 0) return 0;

  // Count words: split on whitespace
  const words = text.split(/\s+/).filter((w) => w.length > 0).length;
  if (words === 0) return 0;

  // Count syllables: count vowel groups, min 1 per word
  let syllables = 0;
  for (const word of text.split(/\s+/)) {
    if (word.trim().length === 0) continue;
    const wordLower = word.toLowerCase();
    let vowelGroups = 0;
    let inVowel = false;
    for (const char of wordLower) {
      const isVowel = /[aeiouy]/.test(char);
      if (isVowel && !inVowel) {
        vowelGroups++;
        inVowel = true;
      } else if (!isVowel) {
        inVowel = false;
      }
    }
    syllables += Math.max(1, vowelGroups);
  }

  const fk = 0.39 * (words / sentences) + 11.8 * (syllables / words) - 15.59;
  return fk;
}

/**
 * Check readability: FK grade ≤ maxGrade (default 8.0).
 * For text with fewer than 10 words, skip FK and instead check
 * that no single word exceeds 14 letters.
 */
export function checkReadability(
  drill: Drill,
  file: string,
  maxGrade: number = 8.0
): ValidationError[] {
  const errors: ValidationError[] = [];

  function checkText(text: string, field: string): void {
    if (!text || text.trim().length === 0) return;
    
    // Count words
    const words = text.split(/\s+/).filter((w) => w.length > 0);
    const wordCount = words.length;
    
    if (wordCount < 10) {
      // Short text: check for overly long words
      for (const word of words) {
        if (word.length > 14) {
          errors.push({
            file,
            field,
            message: `word '${word}' exceeds 14 letters (short text rule)`,
          });
          break; // Only need one error per field
        }
      }
    } else {
      // Long enough text: apply Flesch-Kincaid
      const grade = computeFK(text);
      if (grade > maxGrade) {
        errors.push({
          file,
          field,
          message: `Flesch-Kincaid grade ${grade.toFixed(1)} exceeds max ${maxGrade}`,
        });
      }
    }
  }

  for (const nodeId in drill.nodes) {
    const node = drill.nodes[nodeId];
    if (!node) continue;

    if (node.say) {
      checkText(node.say, `nodes.${nodeId}.say`);
    }

    if (!Array.isArray(node.choices)) continue;
    for (let i = 0; i < node.choices.length; i++) {
      const choice = node.choices[i];
      if (!choice || !choice.label) continue;
      checkText(choice.label, `nodes.${nodeId}.choices[${i}].label`);
    }
  }

  return errors;
}

/**
 * Check sources: non-empty array, all https://.
 */
export function checkSources(drill: Drill, file: string): ValidationError[] {
  const errors: ValidationError[] = [];

  if (drill.sources.length === 0) {
    errors.push({
      file,
      field: "sources",
      message: "sources must be non-empty",
    });
  } else {
    for (let i = 0; i < drill.sources.length; i++) {
      const source = drill.sources[i];
      if (!source || !source.url.startsWith("https://")) {
        errors.push({
          file,
          field: `sources[${i}].url`,
          message: "url must start with https://",
        });
      }
    }
  }

  return errors;
}

/**
 * Check exit: if defined, exit.endings must be safe or auto.
 */
export function checkExit(drill: Drill, file: string): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!drill.exit) return errors;

  const ending = drill.endings[drill.exit.endings];
  if (!ending) {
    errors.push({
      file,
      field: "exit.endings",
      message: `exit ending '${drill.exit.endings}' not found`,
    });
  } else if (ending.outcome !== "safe" && ending.outcome !== "auto") {
    errors.push({
      file,
      field: "exit.endings",
      message: `exit ending must have outcome "safe" or "auto", got "${ending.outcome}"`,
    });
  }

  return errors;
}
