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
  // Python hex escapes (\xHH) which are invalid in standard JSON
  const hasPythonHexEscape = /\\x[0-9a-fA-F]{2}/.test(text);

  return hasSingleQuotedKey || hasPythonLiterals || hasPythonHexEscape;
}

interface EscapeConversion {
  output: string;
  advance: number;
}

/**
 * Converts a Python string escape sequence (starting at the character right after `\`)
 * into a valid JSON escape sequence.
 */
function convertPythonEscape(pythonStr: string, index: number): EscapeConversion {
  const char = pythonStr[index];

  // Escaped single quote (\') is invalid in JSON strings; emit unescaped '
  if (char === "'") {
    return { output: "'", advance: 0 };
  }

  // Standard JSON escapes valid as-is
  if (
    char === '"' ||
    char === '\\' ||
    char === '/' ||
    char === 'b' ||
    char === 'f' ||
    char === 'n' ||
    char === 'r' ||
    char === 't'
  ) {
    return { output: '\\' + char, advance: 0 };
  }

  // Python-only single-character escapes: \a (bell), \v (vertical tab)
  if (char === 'a') {
    return { output: '\\u0007', advance: 0 };
  }
  if (char === 'v') {
    return { output: '\\u000b', advance: 0 };
  }

  // Python 2-digit hex escape (\xHH) -> JSON Unicode escape (\u00HH)
  if (char === 'x') {
    const hex2 = pythonStr.slice(index + 1, index + 3);
    if (/^[0-9a-fA-F]{2}$/.test(hex2)) {
      return { output: `\\u00${hex2.toLowerCase()}`, advance: 2 };
    }
    return { output: '\\\\x', advance: 0 };
  }

  // 4-digit Unicode escape (\uXXXX)
  if (char === 'u') {
    const hex4 = pythonStr.slice(index + 1, index + 5);
    if (/^[0-9a-fA-F]{4}$/.test(hex4)) {
      return { output: `\\u${hex4}`, advance: 4 };
    }
    return { output: '\\\\u', advance: 0 };
  }

  // Python 8-digit Unicode escape (\UXXXXXXXX) -> \uXXXX or UTF-16 surrogate pair
  if (char === 'U') {
    const hex8 = pythonStr.slice(index + 1, index + 9);
    if (/^[0-9a-fA-F]{8}$/.test(hex8)) {
      const codePoint = parseInt(hex8, 16);
      if (codePoint <= 0xffff) {
        return { output: `\\u${codePoint.toString(16).padStart(4, '0')}`, advance: 8 };
      }
      if (codePoint <= 0x10ffff) {
        const offset = codePoint - 0x10000;
        const high = 0xd800 + (offset >> 10);
        const low = 0xdc00 + (offset & 0x3ff);
        return {
          output: `\\u${high.toString(16).padStart(4, '0')}\\u${low.toString(16).padStart(4, '0')}`,
          advance: 8,
        };
      }
    }
    return { output: '\\\\U', advance: 0 };
  }

  // Python octal escapes (\0 through \377) -> \u00XX
  if (/[0-7]/.test(char)) {
    let octal = char;
    const next1 = pythonStr[index + 1];
    const next2 = pythonStr[index + 2];
    if (next1 && /[0-7]/.test(next1)) {
      octal += next1;
      // 3 octal digits stay <= 0o377 (255) only when the first digit is 0-3
      if (char <= '3' && next2 && /[0-7]/.test(next2)) {
        octal += next2;
      }
    }
    const byteVal = parseInt(octal, 8);
    return {
      output: `\\u00${byteVal.toString(16).padStart(2, '0')}`,
      advance: octal.length - 1,
    };
  }

  // Line continuation (\<newline>)
  if (char === '\r') {
    return { output: '', advance: pythonStr[index + 1] === '\n' ? 1 : 0 };
  }
  if (char === '\n') {
    return { output: '', advance: 0 };
  }

  // Unrecognized escape (e.g. \s, \d): Python preserves the literal backslash
  return { output: '\\\\' + char, advance: 0 };
}

/**
 * Converts a Python dictionary/list/tuple literal string into valid standard JSON.
 * - Converts single quotes to double quotes (properly escaping existing double quotes)
 * - Converts Python-only escapes (\xHH, \a, \v, \UXXXXXXXX, octal, \') to JSON escapes
 * - Converts True -> true, False -> false, None -> null
 * - Converts tuples (...) -> arrays [...]
 * - Strips trailing commas before closing brackets/braces outside strings
 */
export function pythonDictToJson(pythonStr: string): string {
  let inString = false;
  let quoteChar = '';
  let result = '';
  let escaped = false;

  for (let i = 0; i < pythonStr.length; i++) {
    const char = pythonStr[i];

    if (escaped) {
      if (inString) {
        const conversion = convertPythonEscape(pythonStr, i);
        result += conversion.output;
        i += conversion.advance;
      } else if (char === '\r') {
        if (pythonStr[i + 1] === '\n') i += 1;
      } else if (char !== '\n') {
        result += char;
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

    if (inString) {
      // Escape unescaped control characters inside strings for valid JSON
      if (char === '\n') {
        result += '\\n';
        continue;
      }
      if (char === '\r') {
        result += '\\r';
        continue;
      }
      if (char === '\t') {
        result += '\\t';
        continue;
      }
    } else {
      // Drop trailing commas before closing braces, brackets, or tuple parens
      if (char === ',') {
        const restAfterComma = pythonStr.slice(i + 1).trimStart();
        if (
          restAfterComma.startsWith('}') ||
          restAfterComma.startsWith(']') ||
          restAfterComma.startsWith(')')
        ) {
          continue;
        }
      }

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

  return result;
}
