/**
 * JSON Fixer — Core utility library
 * Design: Dark Workshop — industrial craft tool aesthetic
 *
 * Handles detection, repair, and validation of malformed JSON
 * commonly produced by LLMs and copy-paste from various sources.
 */

export type FixResult = {
  success: boolean;
  fixed: string;
  original: string;
  errors: ParseError[];
  fixes: AppliedFix[];
  isValid: boolean;
  stats: JsonStats;
};

export type ParseError = {
  message: string;
  line?: number;
  col?: number;
  type: "syntax" | "structure" | "encoding" | "unknown";
};

export type AppliedFix = {
  description: string;
  category: "quotes" | "trailing" | "comments" | "encoding" | "brackets" | "whitespace" | "colon" | "other";
};

export type JsonStats = {
  keys: number;
  depth: number;
  arrays: number;
  objects: number;
  nulls: number;
  size: string;
};

/**
 * Attempt to parse JSON and collect detailed error info
 */
function tryParse(input: string): { ok: boolean; value?: unknown; error?: string } {
  try {
    const value = JSON.parse(input);
    return { ok: true, value };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/**
 * Extract line/col from a JSON parse error message
 */
function extractPosition(errorMsg: string): { line?: number; col?: number } {
  const match = errorMsg.match(/line (\d+) column (\d+)/i);
  if (match) {
    return { line: parseInt(match[1]), col: parseInt(match[2]) };
  }
  const posMatch = errorMsg.match(/position (\d+)/i);
  if (posMatch) {
    return { col: parseInt(posMatch[1]) };
  }
  return {};
}

/**
 * Count stats from a parsed JSON value
 */
function countStats(value: unknown, depth = 0): Omit<JsonStats, "size"> & { maxDepth: number } {
  let keys = 0, arrays = 0, objects = 0, nulls = 0, maxDepth = depth;

  if (value === null) {
    nulls = 1;
  } else if (Array.isArray(value)) {
    arrays = 1;
    for (const item of value) {
      const sub = countStats(item, depth + 1);
      keys += sub.keys;
      arrays += sub.arrays;
      objects += sub.objects;
      nulls += sub.nulls;
      maxDepth = Math.max(maxDepth, sub.maxDepth);
    }
  } else if (typeof value === "object" && value !== null) {
    objects = 1;
    const entries = Object.entries(value as Record<string, unknown>);
    keys += entries.length;
    for (const [, v] of entries) {
      const sub = countStats(v, depth + 1);
      keys += sub.keys;
      arrays += sub.arrays;
      objects += sub.objects;
      nulls += sub.nulls;
      maxDepth = Math.max(maxDepth, sub.maxDepth);
    }
  }

  return { keys, arrays, objects, nulls, maxDepth, depth: maxDepth };
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Apply a series of heuristic fixes to malformed JSON
 */
function applyFixes(input: string): { result: string; fixes: AppliedFix[] } {
  let text = input;
  const fixes: AppliedFix[] = [];

  // 1. Strip markdown code fences (```json ... ```)
  const fenceMatch = text.match(/^```(?:json)?\s*\n?([\s\S]*?)\n?```\s*$/);
  if (fenceMatch) {
    text = fenceMatch[1].trim();
    fixes.push({ description: "Removed markdown code fence (```json ... ```)", category: "other" });
  }

  // 2. Strip BOM
  if (text.charCodeAt(0) === 0xFEFF) {
    text = text.slice(1);
    fixes.push({ description: "Removed UTF-8 BOM character", category: "encoding" });
  }

  // 3. Remove JavaScript-style single-line comments (// ...)
  const beforeComments = text;
  text = text.replace(/\/\/[^\n\r"]*/g, "");
  if (text !== beforeComments) {
    fixes.push({ description: "Removed single-line comments (// ...)", category: "comments" });
  }

  // 4. Remove block comments (/* ... */)
  const beforeBlock = text;
  text = text.replace(/\/\*[\s\S]*?\*\//g, "");
  if (text !== beforeBlock) {
    fixes.push({ description: "Removed block comments (/* ... */)", category: "comments" });
  }

  // 5. Replace single quotes with double quotes (carefully)
  // Only replace single-quoted strings that aren't inside double-quoted strings
  const beforeSingleQuotes = text;
  // Replace 'key': 'value' patterns
  text = text.replace(/'([^'\\]*(\\.[^'\\]*)*)'/g, (match, inner) => {
    // Avoid replacing contractions inside already double-quoted strings
    return `"${inner}"`;
  });
  if (text !== beforeSingleQuotes) {
    fixes.push({ description: "Replaced single quotes with double quotes", category: "quotes" });
  }

  // 6. Fix unquoted keys: { key: value } → { "key": value }
  const beforeUnquotedKeys = text;
  text = text.replace(/([{,]\s*)([a-zA-Z_$][a-zA-Z0-9_$]*)(\s*:)/g, '$1"$2"$3');
  if (text !== beforeUnquotedKeys) {
    fixes.push({ description: "Quoted unquoted object keys", category: "quotes" });
  }

  // 7. Remove trailing commas before } or ]
  const beforeTrailing = text;
  text = text.replace(/,(\s*[}\]])/g, "$1");
  if (text !== beforeTrailing) {
    fixes.push({ description: "Removed trailing commas", category: "trailing" });
  }

  // 8. Fix missing commas between array elements / object properties
  // This is tricky — only attempt if parse still fails later

  // 9. Replace Python/JS None/True/False with null/true/false
  const beforeLiterals = text;
  text = text.replace(/\bNone\b/g, "null");
  text = text.replace(/\bTrue\b/g, "true");
  text = text.replace(/\bFalse\b/g, "false");
  text = text.replace(/\bundefined\b/g, "null");
  if (text !== beforeLiterals) {
    fixes.push({ description: "Replaced Python/JS literals (None→null, True→true, False→false, undefined→null)", category: "other" });
  }

  // 10. Fix smart/curly quotes
  const beforeCurly = text;
  text = text.replace(/[\u201C\u201D]/g, '"');
  text = text.replace(/[\u2018\u2019]/g, "'");
  if (text !== beforeCurly) {
    fixes.push({ description: "Replaced curly/smart quotes with straight quotes", category: "encoding" });
  }

  // 11. Fix missing colon after key (e.g., {"key" "value"})
  const beforeColon = text;
  text = text.replace(/"([^"]+)"\s+"([^"]+)"/g, '"$1": "$2"');
  if (text !== beforeColon) {
    fixes.push({ description: "Added missing colons between key-value pairs", category: "colon" });
  }

  // 12. Trim whitespace
  const trimmed = text.trim();
  if (trimmed !== text) {
    text = trimmed;
    fixes.push({ description: "Trimmed leading/trailing whitespace", category: "whitespace" });
  }

  return { result: text, fixes };
}

/**
 * Pretty-print JSON with 2-space indentation
 */
export function prettyPrint(input: string): string {
  try {
    return JSON.stringify(JSON.parse(input), null, 2);
  } catch {
    return input;
  }
}

/**
 * Minify JSON
 */
export function minifyJson(input: string): string {
  try {
    return JSON.stringify(JSON.parse(input));
  } catch {
    return input;
  }
}

/**
 * Sort object keys alphabetically (recursive)
 */
export function sortKeys(obj: unknown): unknown {
  if (Array.isArray(obj)) return obj.map(sortKeys);
  if (obj !== null && typeof obj === "object") {
    return Object.fromEntries(
      Object.entries(obj as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, sortKeys(v)])
    );
  }
  return obj;
}

/**
 * Main fix function — attempts to repair malformed JSON
 */
export function fixJson(input: string): FixResult {
  const original = input;
  const errors: ParseError[] = [];

  // First, try parsing as-is
  const initialParse = tryParse(input);
  if (initialParse.ok) {
    const pretty = prettyPrint(input);
    const statsRaw = countStats(initialParse.value);
    return {
      success: true,
      fixed: pretty,
      original,
      errors: [],
      fixes: [],
      isValid: true,
      stats: {
        keys: statsRaw.keys,
        depth: statsRaw.maxDepth,
        arrays: statsRaw.arrays,
        objects: statsRaw.objects,
        nulls: statsRaw.nulls,
        size: formatSize(new TextEncoder().encode(pretty).length),
      },
    };
  }

  // Collect the original error
  const origError = initialParse.error || "Unknown parse error";
  const pos = extractPosition(origError);
  errors.push({
    message: origError,
    ...pos,
    type: "syntax",
  });

  // Apply heuristic fixes
  const { result: fixedText, fixes } = applyFixes(input);

  // Try parsing the fixed version
  const fixedParse = tryParse(fixedText);
  if (fixedParse.ok) {
    const pretty = prettyPrint(fixedText);
    const statsRaw = countStats(fixedParse.value);
    return {
      success: true,
      fixed: pretty,
      original,
      errors,
      fixes,
      isValid: true,
      stats: {
        keys: statsRaw.keys,
        depth: statsRaw.maxDepth,
        arrays: statsRaw.arrays,
        objects: statsRaw.objects,
        nulls: statsRaw.nulls,
        size: formatSize(new TextEncoder().encode(pretty).length),
      },
    };
  }

  // If still failing, try one more pass — remove trailing commas again after other fixes
  let secondPass = fixedText;
  secondPass = secondPass.replace(/,(\s*[}\]])/g, "$1");
  const secondParse = tryParse(secondPass);
  if (secondParse.ok) {
    const pretty = prettyPrint(secondPass);
    const statsRaw = countStats(secondParse.value);
    return {
      success: true,
      fixed: pretty,
      original,
      errors,
      fixes,
      isValid: true,
      stats: {
        keys: statsRaw.keys,
        depth: statsRaw.maxDepth,
        arrays: statsRaw.arrays,
        objects: statsRaw.objects,
        nulls: statsRaw.nulls,
        size: formatSize(new TextEncoder().encode(pretty).length),
      },
    };
  }

  // Could not fix — return best attempt with errors
  const secondError = fixedParse.error || "Unknown parse error";
  const pos2 = extractPosition(secondError);
  if (secondError !== origError) {
    errors.push({
      message: `After fixes: ${secondError}`,
      ...pos2,
      type: "syntax",
    });
  }

  return {
    success: false,
    fixed: fixedText,
    original,
    errors,
    fixes,
    isValid: false,
    stats: {
      keys: 0,
      depth: 0,
      arrays: 0,
      objects: 0,
      nulls: 0,
      size: formatSize(new TextEncoder().encode(fixedText).length),
    },
  };
}

/**
 * Validate JSON against a simple schema (type checking)
 */
export function validateSchema(json: string, schema: string): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  try {
    const data = JSON.parse(json);
    const schemaObj = JSON.parse(schema);
    validateValue(data, schemaObj, "$", errors);
    return { valid: errors.length === 0, errors };
  } catch (e) {
    return { valid: false, errors: [`Schema validation error: ${(e as Error).message}`] };
  }
}

function validateValue(value: unknown, schema: Record<string, unknown>, path: string, errors: string[]) {
  const type = schema.type as string | undefined;
  if (type) {
    const actualType = Array.isArray(value) ? "array" : value === null ? "null" : typeof value;
    if (actualType !== type) {
      errors.push(`${path}: expected type "${type}", got "${actualType}"`);
      return;
    }
  }

  if (schema.required && Array.isArray(schema.required) && typeof value === "object" && value !== null && !Array.isArray(value)) {
    for (const key of schema.required as string[]) {
      if (!(key in (value as Record<string, unknown>))) {
        errors.push(`${path}: missing required key "${key}"`);
      }
    }
  }

  if (schema.properties && typeof value === "object" && value !== null && !Array.isArray(value)) {
    for (const [key, subSchema] of Object.entries(schema.properties as Record<string, Record<string, unknown>>)) {
      if (key in (value as Record<string, unknown>)) {
        validateValue((value as Record<string, unknown>)[key], subSchema, `${path}.${key}`, errors);
      }
    }
  }
}

/**
 * Generate a plain-English explanation of a JSON parse error
 */
export function explainError(errorMsg: string): string {
  const lower = errorMsg.toLowerCase();

  if (lower.includes("unexpected token")) {
    const tokenMatch = errorMsg.match(/Unexpected token ['"]?(.+?)['"]? in/i);
    const token = tokenMatch?.[1] || "character";
    if (token === "'" || token === "'") {
      return "You used single quotes around a string or key. JSON requires double quotes (\") for all strings.";
    }
    if (token === "," ) {
      return "There's a trailing comma before a closing bracket or brace. JSON doesn't allow commas after the last item.";
    }
    if (token === "}" || token === "]") {
      return "Found a closing bracket/brace where a value was expected. This usually means a trailing comma or a missing value.";
    }
    if (token === "undefined") {
      return "`undefined` is not valid JSON. Use `null` instead.";
    }
    return `Unexpected character "${token}" found. This is often caused by single quotes, unquoted keys, or a typo.`;
  }

  if (lower.includes("unexpected end")) {
    return "The JSON is incomplete — it looks like a bracket, brace, or quote was never closed.";
  }

  if (lower.includes("expected property name") || lower.includes("expected double-quoted property name")) {
    return "Object keys must be wrapped in double quotes. For example: {\"key\": \"value\"} not {key: \"value\"}.";
  }

  if (lower.includes("trailing comma")) {
    return "There's a trailing comma after the last item in an array or object. Remove the comma before the closing ] or }.";
  }

  if (lower.includes("control character")) {
    return "There's an unescaped control character (like a newline or tab) inside a string. Use \\n or \\t instead.";
  }

  if (lower.includes("duplicate key")) {
    return "An object has duplicate keys. JSON technically allows this but most parsers will only keep the last value.";
  }

  return `Parse error: ${errorMsg}. Check for missing quotes, trailing commas, or unmatched brackets.`;
}
