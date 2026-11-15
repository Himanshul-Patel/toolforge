/**
 * Detects whether the input string resembles a Python dictionary literal
 * (e.g. uses single-quoted keys or Python literals like True, False, None).
 */
export function isLikelyPythonDict(text: string): boolean {
  if (!text || text.trim().length === 0) return false;
  const trimmed = text.trim();

  // Must look like an object, array, or tuple structure
  const hasEnclosingStructure =
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']')) ||
    (trimmed.startsWith('(') && trimmed.endsWith(')'));

  if (!hasEnclosingStructure) return false;

  // Single-quoted keys: e.g. 'key': or 'some_name' :
  const hasSingleQuotedKey = /'[^'\\]*(?:\\.[^'\\]*)*'\s*:/.test(text);
  // Python literal tokens: True, False, None outside standard lowercase JSON
  const hasPythonLiterals = /\b(True|False|None)\b/.test(text);

  return hasSingleQuotedKey || hasPythonLiterals;
}

/**
 * Converts a Python dictionary/list/tuple literal string into valid standard JSON.
 * - Converts single quotes to double quotes (properly escaping existing double quotes)
 * - Converts True -> true, False -> false, None -> null
 * - Converts tuples (...) -> arrays [...]
 * - Strips trailing commas before closing brackets/braces
 */
export function pythonDictToJson(pythonStr: string): string {
  let inString = false;
  let quoteChar = '';
  let result = '';
  let escaped = false;

  for (let i = 0; i < pythonStr.length; i++) {
    const char = pythonStr[i];

    if (escaped) {
      if (inString && quoteChar === "'" && char === "'") {
        // Single quote escaped in Python: \' -> ' in JSON double quotes (without backslash)
        result += "'";
      } else if (char === '"') {
        // Escaped double quote
        result += '\\"';
      } else if (char === '\\') {
        // Escaped backslash
        result += '\\\\';
      } else {
        result += '\\' + char;
      }
      escaped = false;
      continue;
    }

    if (char === '\\') {
      escaped = true;
      continue;
    }

    if (char === "'" || char === '"') {
      if (!inString) {
        // Entering string literal
        inString = true;
        quoteChar = char;
        result += '"'; // normalize to standard double quote
      } else if (char === quoteChar) {
        // If single quote, verify whether it's an internal apostrophe (e.g. don't, it's, Doctor's)
        if (quoteChar === "'") {
          const prevChar = i > 0 ? pythonStr[i - 1] : '';
          const nextChar = i + 1 < pythonStr.length ? pythonStr[i + 1] : '';

          // 1. Contraction or mid-word apostrophe: e.g. don't, it's, Doctor's
          const isMidWord = /[a-zA-Z0-9]/.test(prevChar) && /[a-zA-Z0-9]/.test(nextChar);

          // 2. Lookahead for structural separator after closing quote (: , } ] ) or EOF)
          const rest = pythonStr.slice(i + 1).trimStart();
          const nextNonWs = rest.length > 0 ? rest[0] : '';
          const isFollowedByStructuralToken =
            nextNonWs === ':' ||
            nextNonWs === ',' ||
            nextNonWs === '}' ||
            nextNonWs === ']' ||
            nextNonWs === ')' ||
            nextNonWs === '';

          if (isMidWord || !isFollowedByStructuralToken) {
            // Internal apostrophe: keep as single quote inside the JSON string
            result += "'";
            continue;
          }
        }

        // Exiting string literal
        inString = false;
        result += '"';
      } else {
        // Opposite quote character inside string literal
        if (quoteChar === "'" && char === '"') {
          // Double quote inside single-quoted string: escape it in JSON
          result += '\\"';
        } else {
          result += char;
        }
      }
      continue;
    }

    if (!inString) {
      // Check for Python boolean/null tokens at word boundaries
      const remaining = pythonStr.slice(i);
      if (/^None\b/.test(remaining)) {
        result += 'null';
        i += 3;
        continue;
      }
      if (/^True\b/.test(remaining)) {
        result += 'true';
        i += 3;
        continue;
      }
      if (/^False\b/.test(remaining)) {
        result += 'false';
        i += 4;
        continue;
      }
      if (char === '(') {
        result += '['; // tuple to JSON array
        continue;
      }
      if (char === ')') {
        result += ']';
        continue;
      }
    }

    result += char;
  }

  // Remove trailing commas before closing braces/brackets
  return result.replace(/,\s*([}\]])/g, '$1');
}
