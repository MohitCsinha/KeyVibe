export type TranslationMode = 'num2text' | 'text2num';

export type CodeSeparator = 'none' | 'dot' | 'space';

export interface KeypadKeyDef {
  digit: string;
  letters: string;
  chars: string[];
  displaySub: string;
  role: 'digit' | 'dot' | 'space' | 'delete';
  ariaLabel: string;
}

export interface TranslationToken {
  id: string;
  code: string;
  char: string;
  isError: boolean;
  isSpace: boolean;
  reason?: string;
}

export interface TranslationResult {
  output: string;
  tokens: TranslationToken[];
  errors: string[];
  hasLettersInNumMode: boolean;
  isEmpty: boolean;
}

export interface SecretExample {
  id: string;
  title: string;
  subtitle: string;
  mode: TranslationMode;
  code: string;
  text: string;
  separator: CodeSeparator;
}

export const KEY_MAP: Record<string, string[]> = {
  '1': ['.', ',', '?', '!'],
  '2': ['A', 'B', 'C'],
  '3': ['D', 'E', 'F'],
  '4': ['G', 'H', 'I'],
  '5': ['J', 'K', 'L'],
  '6': ['M', 'N', 'O'],
  '7': ['P', 'Q', 'R', 'S'],
  '8': ['T', 'U', 'V'],
  '9': ['W', 'X', 'Y', 'Z'],
  '0': [' '],
};

export const CHAR_TO_CODE: Record<string, { digit: string; count: number; code: string }> = {};

for (const [digit, chars] of Object.entries(KEY_MAP)) {
  chars.forEach((ch, idx) => {
    CHAR_TO_CODE[ch] = {
      digit,
      count: idx + 1,
      code: digit.repeat(idx + 1),
    };
  });
}

export const KEYPAD_LAYOUT: KeypadKeyDef[] = [
  { digit: '1', letters: '.,?!', chars: ['.', ',', '?', '!'], displaySub: '. , ? !', role: 'digit', ariaLabel: 'Key 1 punctuation' },
  { digit: '2', letters: 'ABC', chars: ['A', 'B', 'C'], displaySub: 'ABC', role: 'digit', ariaLabel: 'Key 2 ABC' },
  { digit: '3', letters: 'DEF', chars: ['D', 'E', 'F'], displaySub: 'DEF', role: 'digit', ariaLabel: 'Key 3 DEF' },
  { digit: '4', letters: 'GHI', chars: ['G', 'H', 'I'], displaySub: 'GHI', role: 'digit', ariaLabel: 'Key 4 GHI' },
  { digit: '5', letters: 'JKL', chars: ['J', 'K', 'L'], displaySub: 'JKL', role: 'digit', ariaLabel: 'Key 5 JKL' },
  { digit: '6', letters: 'MNO', chars: ['M', 'N', 'O'], displaySub: 'MNO', role: 'digit', ariaLabel: 'Key 6 MNO' },
  { digit: '7', letters: 'PQRS', chars: ['P', 'Q', 'R', 'S'], displaySub: 'PQRS', role: 'digit', ariaLabel: 'Key 7 PQRS' },
  { digit: '8', letters: 'TUV', chars: ['T', 'U', 'V'], displaySub: 'TUV', role: 'digit', ariaLabel: 'Key 8 TUV' },
  { digit: '9', letters: 'WXYZ', chars: ['W', 'X', 'Y', 'Z'], displaySub: 'WXYZ', role: 'digit', ariaLabel: 'Key 9 WXYZ' },
  { digit: '*', letters: 'DOT', chars: ['.'], displaySub: 'DOT', role: 'dot', ariaLabel: 'Star key insert dot separator' },
  { digit: '0', letters: 'SPACE', chars: [' '], displaySub: 'SPACE', role: 'space', ariaLabel: 'Key 0 space' },
  { digit: '#', letters: 'DEL', chars: [], displaySub: 'DEL', role: 'delete', ariaLabel: 'Hash key backspace delete' },
];

export const SEPARATOR_REGEX = /[\s.,\-_|/]+/;
const INVALID_NUM_CHAR_REGEX = /[^0-9\s.,\-_|/]/;

/**
 * Splits a continuous digit string into runs of identical digits.
 * E.g. "4433555555666" -> ["44", "33", "555555", "666"]
 */
function splitIdenticalDigitRuns(segment: string): string[] {
  const runs: string[] = [];
  let i = 0;
  while (i < segment.length) {
    const ch = segment[i];
    let j = i + 1;
    while (j < segment.length && segment[j] === ch) {
      j += 1;
    }
    runs.push(segment.slice(i, j));
    i = j;
  }
  return runs;
}

/**
 * Decodes classic Nokia multi-tap keypad sequences into readable text.
 * Supports dots, spaces, hyphens, slashes, underscores, and pipes as separators.
 * Also decodes continuous unseparated streams like "4433555555666" -> "HELLO".
 */
export function decodeKeypadToText(rawInput: string): TranslationResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      output: '',
      tokens: [],
      errors: [],
      hasLettersInNumMode: false,
      isEmpty: true,
    };
  }

  const hasLettersInNumMode = /[A-Za-z]/.test(trimmed);
  const errors: string[] = [];
  const tokens: TranslationToken[] = [];
  const hasExplicitSeparators = SEPARATOR_REGEX.test(trimmed);

  // Split into alternating valid segments and invalid chunks so users see exact feedback
  const rawParts = trimmed.split(SEPARATOR_REGEX).filter(Boolean);

  if (hasLettersInNumMode) {
    errors.push(
      'Letters are not valid keypad codes. Switch to Text → Number mode to convert words into codes.'
    );
  }

  let tokenIndex = 0;
  for (const part of rawParts) {
    if (INVALID_NUM_CHAR_REGEX.test(part)) {
      // Split valid digit runs from invalid characters inside the same token
      const chunks = part.match(/[0-9]+|[^0-9]+/g) || [part];
      for (const chunk of chunks) {
        if (/[^0-9]/.test(chunk)) {
          const isOnlyLetters = /^[A-Za-z]+$/.test(chunk);
          const reason = isOnlyLetters
            ? `Unexpected letters "${chunk}" in Number → Text mode.`
            : `Unsupported symbol "${chunk}". Use digits 0–9 with dots, spaces, or dashes.`;
          if (!isOnlyLetters) {
            errors.push(reason);
          }
          tokens.push({
            id: `tok-${tokenIndex++}`,
            code: chunk,
            char: '?',
            isError: true,
            isSpace: false,
            reason,
          });
        } else {
          decodeDigitSegment(chunk, hasExplicitSeparators, tokens, errors, () => `tok-${tokenIndex++}`);
        }
      }
    } else {
      decodeDigitSegment(part, hasExplicitSeparators, tokens, errors, () => `tok-${tokenIndex++}`);
    }
  }

  const output = tokens.map((t) => t.char).join('');
  // Deduplicate identical errors while preserving order
  const uniqueErrors = Array.from(new Set(errors));

  return {
    output,
    tokens,
    errors: uniqueErrors,
    hasLettersInNumMode,
    isEmpty: false,
  };
}

function decodeDigitSegment(
  segment: string,
  hasExplicitSeparators: boolean,
  tokens: TranslationToken[],
  errors: string[],
  nextId: () => string
): void {
  const runs = splitIdenticalDigitRuns(segment);

  for (const run of runs) {
    const digit = run[0];
    const chars = KEY_MAP[digit];
    if (!chars) {
      const reason = `Unknown key "${digit}".`;
      errors.push(reason);
      tokens.push({ id: nextId(), code: run, char: '?', isError: true, isSpace: false, reason });
      continue;
    }

    const maxLen = chars.length;

    // Key 0 represents spaces; each 0 becomes a single space
    if (digit === '0') {
      for (let i = 0; i < run.length; i++) {
        tokens.push({ id: nextId(), code: '0', char: ' ', isError: false, isSpace: true });
      }
      continue;
    }

    // Valid single-letter press
    if (run.length <= maxLen) {
      tokens.push({
        id: nextId(),
        code: run,
        char: chars[run.length - 1],
        isError: false,
        isSpace: false,
      });
      continue;
    }

    // Exact multiple of maxLen (e.g. "555555" -> "LL" as in "4433555555666" -> "HELLO")
    if (run.length % maxLen === 0) {
      for (let offset = 0; offset < run.length; offset += maxLen) {
        tokens.push({
          id: nextId(),
          code: digit.repeat(maxLen),
          char: chars[maxLen - 1],
          isError: false,
          isSpace: false,
        });
      }
      continue;
    }

    // In a continuous unseparated stream (no dots/spaces anywhere), greedily split by maxLen
    if (!hasExplicitSeparators) {
      let remaining = run.length;
      while (remaining > 0) {
        const take = Math.min(remaining, maxLen);
        tokens.push({
          id: nextId(),
          code: digit.repeat(take),
          char: chars[take - 1],
          isError: false,
          isSpace: false,
        });
        remaining -= take;
      }
      continue;
    }

    // Explicit separator mode with an impossible tap count like "4444" or "99999"
    const suggestionParts: string[] = [];
    let rem = run.length;
    while (rem > 0) {
      const take = Math.min(rem, maxLen);
      suggestionParts.push(digit.repeat(take));
      rem -= take;
    }
    const suggestionText = suggestionParts
      .map((p) => chars[p.length - 1])
      .join('');
    const labelList = digit === '1' ? '. , ? !' : chars.join(', ');
    const reason = `Invalid code "${run}" — key ${digit} only has ${maxLen} ${maxLen === 1 ? 'option' : 'options'} (${labelList}). Did you mean ${suggestionParts.join('.')} for ${suggestionText}?`;
    errors.push(reason);
    tokens.push({
      id: nextId(),
      code: run,
      char: '?',
      isError: true,
      isSpace: false,
      reason,
    });
  }
}

/**
 * Encodes readable text into classic Nokia multi-tap keypad codes.
 * With separator="none", matches classic compact style (e.g. "HELLO" -> "4433555555666"),
 * while inserting a minimal "." pause only where two adjacent letters on the same key
 * would otherwise collide ambiguously (e.g. "AB" -> "2.22", "NO" -> "66.666").
 */
export function encodeTextToKeypad(
  rawInput: string,
  separator: CodeSeparator = 'none'
): TranslationResult {
  if (!rawInput) {
    return {
      output: '',
      tokens: [],
      errors: [],
      hasLettersInNumMode: false,
      isEmpty: true,
    };
  }

  const tokens: TranslationToken[] = [];
  const unsupported: string[] = [];
  const codeSegments: string[] = [];

  for (let i = 0; i < rawInput.length; i++) {
    const originalChar = rawInput[i];
    if (originalChar === '\n' || originalChar === '\r' || originalChar === '\t') {
      tokens.push({
        id: `enc-${i}`,
        code: '0',
        char: ' ',
        isError: false,
        isSpace: true,
      });
      codeSegments.push('0');
      continue;
    }

    const upper = originalChar.toUpperCase();
    const mapping = CHAR_TO_CODE[upper];

    if (mapping) {
      tokens.push({
        id: `enc-${i}`,
        code: mapping.code,
        char: upper,
        isError: false,
        isSpace: upper === ' ',
      });
      codeSegments.push(mapping.code);
    } else {
      unsupported.push(originalChar);
      tokens.push({
        id: `enc-${i}`,
        code: originalChar,
        char: originalChar,
        isError: true,
        isSpace: false,
        reason: `"${originalChar}" isn't on a classic letter keypad (use A–Z, space, or . , ? !).`,
      });
      codeSegments.push(originalChar);
    }
  }

  let output = '';
  if (separator === 'dot') {
    output = codeSegments.join('.');
  } else if (separator === 'space') {
    output = codeSegments.join(' ');
  } else {
    // Classic compact output: concatenate directly, inserting "." only when
    // the previous token ends on the same digit AND didn't reach maxLen (prevents ambiguity).
    for (let i = 0; i < tokens.length; i++) {
      const current = tokens[i];
      if (i > 0) {
        const prev = tokens[i - 1];
        if (!prev.isError && !current.isError && !prev.isSpace && !current.isSpace) {
          const prevDigit = prev.code[0];
          const currDigit = current.code[0];
          const maxLen = KEY_MAP[prevDigit]?.length ?? 1;
          if (prevDigit === currDigit && prev.code.length < maxLen) {
            output += '.';
          }
        }
      }
      output += current.code;
    }
  }

  const uniqueUnsupported = Array.from(new Set(unsupported));
  const errors =
    uniqueUnsupported.length > 0
      ? [
          `Unsupported character${uniqueUnsupported.length > 1 ? 's' : ''}: ${uniqueUnsupported
            .map((c) => `"${c}"`)
            .join(', ')}. Classic multi-tap supports A–Z, spaces, and . , ? !.`,
        ]
      : [];

  return {
    output,
    tokens,
    errors,
    hasLettersInNumMode: false,
    isEmpty: false,
  };
}

export function translateInput(
  mode: TranslationMode,
  input: string,
  separator: CodeSeparator = 'none'
): TranslationResult {
  return mode === 'num2text'
    ? decodeKeypadToText(input)
    : encodeTextToKeypad(input, separator);
}

/**
 * Helper to cycle a multi-tap key press in Text -> Number mode,
 * just like typing on a real classic Nokia handset.
 */
export function getNextMultiTapChar(
  digit: string,
  tapIndex: number
): string {
  const chars = KEY_MAP[digit];
  if (!chars || chars.length === 0) return '';
  return chars[tapIndex % chars.length];
}

export function buildShareUrl(
  baseUrl: string,
  mode: TranslationMode,
  message: string,
  separator: CodeSeparator
): string {
  const url = new URL(baseUrl);
  url.searchParams.set('mode', mode);
  url.searchParams.set('msg', message);
  if (mode === 'text2num' && separator !== 'none') {
    url.searchParams.set('sep', separator);
  } else {
    url.searchParams.delete('sep');
  }
  return url.toString();
}

export function parseShareParams(search: string): {
  mode?: TranslationMode;
  msg?: string;
  sep?: CodeSeparator;
} {
  const params = new URLSearchParams(search);
  const rawMode = params.get('mode');
  const rawMsg = params.get('msg');
  const rawSep = params.get('sep');

  const mode: TranslationMode | undefined =
    rawMode === 'num2text' || rawMode === 'text2num' ? rawMode : undefined;
  const sep: CodeSeparator | undefined =
    rawSep === 'none' || rawSep === 'dot' || rawSep === 'space' ? rawSep : undefined;

  return {
    mode,
    msg: rawMsg ?? undefined,
    sep,
  };
}

export const SECRET_EXAMPLES: SecretExample[] = [
  {
    id: 'love',
    title: 'Classic Confession',
    subtitle: 'Secret 3-word message',
    mode: 'num2text',
    code: '444.0.555.666.888.33.0.999.666.88',
    text: 'I LOVE YOU',
    separator: 'dot',
  },
  {
    id: 'hello',
    title: 'Nokia Greeting',
    subtitle: 'Compact no-dot code',
    mode: 'num2text',
    code: '4433555555666',
    text: 'HELLO',
    separator: 'none',
  },
  {
    id: 'secret',
    title: 'Midnight Rendezvous',
    subtitle: 'Meet at the corner',
    mode: 'num2text',
    code: '6.33.33.8.0.6.33.0.7777.666.666.66',
    text: 'MEET ME SOON',
    separator: 'dot',
  },
  {
    id: 'pizza',
    title: 'Friday Craving',
    subtitle: 'Essential weekend signal',
    mode: 'num2text',
    code: '7777.33.66.3.0.7.444.9999.9999.2',
    text: 'SEND PIZZA',
    separator: 'dot',
  },
  {
    id: 'vibes',
    title: 'Good Energy',
    subtitle: 'Retro phone blessing',
    mode: 'num2text',
    code: '4.666.666.3.0.888.444.22.33.7777',
    text: 'GOOD VIBES',
    separator: 'dot',
  },
  {
    id: 'callme',
    title: 'Throwback Ping',
    subtitle: 'Before read receipts',
    mode: 'text2num',
    code: '22225555550633',
    text: 'CALL ME',
    separator: 'none',
  },
];
