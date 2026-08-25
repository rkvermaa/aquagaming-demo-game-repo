/**
 * scorePassword — pure, deterministic password strength scorer.
 *
 * Scoring rules (from ACs):
 *   weak   : length 1–5, OR fewer than 2 character classes (any length)
 *   fair   : length 6–7  AND ≥ 2 character classes
 *   good   : length 8–11 AND ≥ 3 character classes
 *   strong : length ≥ 12 AND all 4 character classes present
 *
 * Character classes:
 *   1. Lowercase letters  a-z
 *   2. Uppercase letters  A-Z
 *   3. Digits             0-9
 *   4. Symbols            any printable non-alphanumeric
 *
 * Length is measured in Unicode code points ([...value].length) so that
 * emoji and multi-byte characters each count as one character.
 *
 * Hints are static strings keyed to the level — never interpolated from
 * user input — to eliminate any XSS surface and to support future i18n.
 */

export type StrengthLevel = 'weak' | 'fair' | 'good' | 'strong';

export interface PasswordScore {
  /** Canonical level identifier */
  level: StrengthLevel;
  /** Human-readable label shown in the UI */
  label: string;
  /** Advisory hint; never empty */
  hint: string;
  /** Number of distinct character classes detected (1–4) */
  classes: number;
}

// ---------------------------------------------------------------------------
// Static hint strings — keyed to level, never constructed from user input.
// ---------------------------------------------------------------------------
const HINTS: Record<StrengthLevel, string> = {
  weak: 'Use at least 6 characters and mix letters, numbers, and symbols.',
  fair: 'Add more character types — try mixing uppercase, numbers, or symbols.',
  good: 'Increase to 12+ characters and include all character types to reach Strong.',
  strong: 'Great password — you\'re all set.',
};

const LABELS: Record<StrengthLevel, string> = {
  weak: 'Weak',
  fair: 'Fair',
  good: 'Good',
  strong: 'Strong',
};

// ---------------------------------------------------------------------------
// Character-class detectors
// ---------------------------------------------------------------------------
const RE_LOWER  = /[a-z]/;
const RE_UPPER  = /[A-Z]/;
const RE_DIGIT  = /[0-9]/;
const RE_SYMBOL = /[^a-zA-Z0-9]/;

/**
 * Count the number of distinct character classes present in `value`.
 * Returns a number in the range 0–4.
 */
export function countCharacterClasses(value: string): number {
  let count = 0;
  if (RE_LOWER.test(value))  count++;
  if (RE_UPPER.test(value))  count++;
  if (RE_DIGIT.test(value))  count++;
  if (RE_SYMBOL.test(value)) count++;
  return count;
}

/**
 * Score a password string.
 *
 * Safe to call with an empty string — returns a `weak` score (the caller
 * is responsible for not rendering the meter when value is empty).
 *
 * Evaluation order: strong → good → fair → weak (first match wins).
 */
export function scorePassword(value: string): PasswordScore {
  // Use code-point length so emoji / multi-byte chars count as one character.
  const len     = [...value].length;
  const classes = countCharacterClasses(value);

  let level: StrengthLevel;

  if (len >= 12 && classes === 4) {
    level = 'strong';
  } else if (len >= 8 && len <= 11 && classes >= 3) {
    level = 'good';
  } else if (len >= 6 && len <= 7 && classes >= 2) {
    level = 'fair';
  } else {
    level = 'weak';
  }

  return {
    level,
    label:   LABELS[level],
    hint:    HINTS[level],
    classes,
  };
}
