/**
 * Unit tests for scorePassword
 *
 * Covers every boundary in the AC table:
 *   - Length boundaries: 1, 5, 6, 7, 8, 11, 12 characters
 *   - Class count boundaries: 1, 2, 3, 4 classes at each length boundary
 *   - Empty string (must not throw)
 *   - Edge cases from §4 of the architecture plan
 */

import { describe, it, expect } from 'vitest';
import { scorePassword, countCharacterClasses } from '../scorePassword';

// ---------------------------------------------------------------------------
// Helpers to build passwords of exact length and class composition
// ---------------------------------------------------------------------------

/** Repeat a string until it reaches exactly `len` code points. */
function repeat(chars: string, len: number): string {
  let s = '';
  while ([...s].length < len) s += chars;
  return [...s].slice(0, len).join('');
}

const LOWER  = 'abcdefghijklmnop';
const UPPER  = 'ABCDEFGHIJKLMNOP';
const DIGITS = '0123456789012345';
const SYMS   = '!@#$%^&*()!@#$%^';

/** Build a password of `len` code points using `classes` distinct character classes. */
function build(len: number, classes: 1 | 2 | 3 | 4): string {
  const sources = [LOWER, UPPER, DIGITS, SYMS].slice(0, classes);
  // Interleave characters from each source
  const chars: string[] = [];
  for (let i = 0; i < len; i++) {
    chars.push(sources[i % sources.length][i % 16]);
  }
  return chars.join('');
}

// ---------------------------------------------------------------------------
// countCharacterClasses
// ---------------------------------------------------------------------------

describe('countCharacterClasses', () => {
  it('returns 0 for empty string', () => {
    expect(countCharacterClasses('')).toBe(0);
  });

  it('returns 1 for lowercase only', () => {
    expect(countCharacterClasses('abcdef')).toBe(1);
  });

  it('returns 1 for uppercase only', () => {
    expect(countCharacterClasses('ABCDEF')).toBe(1);
  });

  it('returns 1 for digits only', () => {
    expect(countCharacterClasses('123456')).toBe(1);
  });

  it('returns 1 for symbols only', () => {
    expect(countCharacterClasses('!@#$%^')).toBe(1);
  });

  it('returns 2 for lower + upper', () => {
    expect(countCharacterClasses('abcABC')).toBe(2);
  });

  it('returns 3 for lower + upper + digit', () => {
    expect(countCharacterClasses('abcABC123')).toBe(3);
  });

  it('returns 4 for all classes', () => {
    expect(countCharacterClasses('abcABC123!')).toBe(4);
  });

  it('counts emoji as symbol (class 4)', () => {
    expect(countCharacterClasses('abc😀')).toBe(2); // lower + symbol
  });
});

// ---------------------------------------------------------------------------
// scorePassword — empty / edge
// ---------------------------------------------------------------------------

describe('scorePassword — empty and edge inputs', () => {
  it('does not throw on empty string', () => {
    expect(() => scorePassword('')).not.toThrow();
  });

  it('returns weak for empty string', () => {
    expect(scorePassword('').level).toBe('weak');
  });

  it('returns a non-empty hint for every level', () => {
    const levels = ['weak', 'fair', 'good', 'strong'] as const;
    const passwords = [
      build(3, 1),   // weak
      build(6, 2),   // fair
      build(8, 3),   // good
      build(12, 4),  // strong
    ];
    passwords.forEach((pw, i) => {
      const score = scorePassword(pw);
      expect(score.hint.length).toBeGreaterThan(0);
      expect(score.level).toBe(levels[i]);
    });
  });
});

// ---------------------------------------------------------------------------
// scorePassword — WEAK
// ---------------------------------------------------------------------------

describe('scorePassword — weak', () => {
  it('length 1, 1 class → weak', () => {
    expect(scorePassword('a').level).toBe('weak');
  });

  it('length 5, 1 class → weak', () => {
    expect(scorePassword(repeat(LOWER, 5)).level).toBe('weak');
  });

  it('length 5, 4 classes → weak (length too short)', () => {
    // 5 chars with all 4 classes still falls to weak (length 1-5 rule)
    expect(scorePassword('aA1!x').level).toBe('weak');
  });

  it('length 6, 1 class → weak (not enough classes for fair)', () => {
    expect(scorePassword(repeat(LOWER, 6)).level).toBe('weak');
  });

  it('length 7, 1 class → weak', () => {
    expect(scorePassword(repeat(LOWER, 7)).level).toBe('weak');
  });

  it('length 8, 1 class → weak (not enough classes for good)', () => {
    expect(scorePassword(repeat(LOWER, 8)).level).toBe('weak');
  });

  it('length 8, 2 classes → weak (needs ≥3 for good)', () => {
    expect(scorePassword(build(8, 2)).level).toBe('weak');
  });

  it('length 11, 2 classes → weak', () => {
    expect(scorePassword(build(11, 2)).level).toBe('weak');
  });

  it('length 12, 3 classes → weak (needs all 4 for strong)', () => {
    // 12+ chars but only 3 classes — does not meet strong, good, or fair
    expect(scorePassword(build(12, 3)).level).toBe('weak');
  });

  it('length 12, 1 class → weak', () => {
    expect(scorePassword(repeat(LOWER, 12)).level).toBe('weak');
  });

  it('label is "Weak"', () => {
    expect(scorePassword('a').label).toBe('Weak');
  });
});

// ---------------------------------------------------------------------------
// scorePassword — FAIR
// ---------------------------------------------------------------------------

describe('scorePassword — fair', () => {
  it('length 6, 2 classes → fair', () => {
    expect(scorePassword(build(6, 2)).level).toBe('fair');
  });

  it('length 7, 2 classes → fair', () => {
    expect(scorePassword(build(7, 2)).level).toBe('fair');
  });

  it('length 6, 3 classes → fair (length 6-7 caps at fair)', () => {
    expect(scorePassword(build(6, 3)).level).toBe('fair');
  });

  it('length 7, 4 classes → fair (length 6-7 caps at fair)', () => {
    expect(scorePassword(build(7, 4)).level).toBe('fair');
  });

  it('label is "Fair"', () => {
    expect(scorePassword(build(6, 2)).label).toBe('Fair');
  });
});

// ---------------------------------------------------------------------------
// scorePassword — GOOD
// ---------------------------------------------------------------------------

describe('scorePassword — good', () => {
  it('length 8, 3 classes → good', () => {
    expect(scorePassword(build(8, 3)).level).toBe('good');
  });

  it('length 11, 3 classes → good', () => {
    expect(scorePassword(build(11, 3)).level).toBe('good');
  });

  it('length 8, 4 classes → good (length 8-11 caps at good)', () => {
    // 8 chars with all 4 classes — length wins over class count for strong
    expect(scorePassword(build(8, 4)).level).toBe('good');
  });

  it('length 11, 4 classes → good (still in 8-11 range)', () => {
    expect(scorePassword(build(11, 4)).level).toBe('good');
  });

  it('label is "Good"', () => {
    expect(scorePassword(build(8, 3)).label).toBe('Good');
  });
});

// ---------------------------------------------------------------------------
// scorePassword — STRONG
// ---------------------------------------------------------------------------

describe('scorePassword — strong', () => {
  it('length 12, 4 classes → strong', () => {
    expect(scorePassword(build(12, 4)).level).toBe('strong');
  });

  it('length 20, 4 classes → strong', () => {
    expect(scorePassword(build(20, 4)).level).toBe('strong');
  });

  it('label is "Strong"', () => {
    expect(scorePassword(build(12, 4)).label).toBe('Strong');
  });

  it('hint is a completion message', () => {
    const score = scorePassword(build(12, 4));
    // Completion message must not be empty and should not suggest improvements
    expect(score.hint).toBeTruthy();
    expect(score.hint).toContain('Great');
  });
});

// ---------------------------------------------------------------------------
// scorePassword — boundary precision
// ---------------------------------------------------------------------------

describe('scorePassword — exact length boundaries', () => {
  it('length 5 with 2 classes → weak (not fair, length too short)', () => {
    expect(scorePassword(build(5, 2)).level).toBe('weak');
  });

  it('length 6 with 2 classes → fair (first fair length)', () => {
    expect(scorePassword(build(6, 2)).level).toBe('fair');
  });

  it('length 7 with 2 classes → fair (last fair length)', () => {
    expect(scorePassword(build(7, 2)).level).toBe('fair');
  });

  it('length 8 with 3 classes → good (first good length)', () => {
    expect(scorePassword(build(8, 3)).level).toBe('good');
  });

  it('length 11 with 3 classes → good (last good length)', () => {
    expect(scorePassword(build(11, 3)).level).toBe('good');
  });

  it('length 12 with 4 classes → strong (first strong length)', () => {
    expect(scorePassword(build(12, 4)).level).toBe('strong');
  });
});

// ---------------------------------------------------------------------------
// scorePassword — §4 edge cases
// ---------------------------------------------------------------------------

describe('scorePassword — edge cases (§4)', () => {
  it('single character, any class → weak', () => {
    expect(scorePassword('a').level).toBe('weak');
    expect(scorePassword('A').level).toBe('weak');
    expect(scorePassword('1').level).toBe('weak');
    expect(scorePassword('!').level).toBe('weak');
  });

  it('12+ chars, only lowercase → weak (only 1 class)', () => {
    expect(scorePassword(repeat(LOWER, 12)).level).toBe('weak');
  });

  it('8-char password with 4 classes → good (not strong)', () => {
    expect(scorePassword('aA1!bB2@').level).toBe('good');
  });

  it('emoji counts as symbol class', () => {
    // 'abc😀' has 4 code points, 2 classes (lower + symbol)
    const score = scorePassword('abc😀');
    expect(score.classes).toBe(2);
    expect(score.level).toBe('weak'); // length 4, only 2 classes
  });

  it('unicode emoji length counted in code points', () => {
    // Build a 12-code-point password with all 4 classes including emoji
    // 'aA1!aA1!aA1😀' — 13 code points, 4 classes
    const pw = 'aA1!aA1!aA1!😀'; // 13 code points
    const score = scorePassword(pw);
    expect([...pw].length).toBeGreaterThanOrEqual(12);
    expect(score.classes).toBe(4);
    expect(score.level).toBe('strong');
  });

  it('very long password (> 128 chars) scores normally', () => {
    const pw = build(200, 4);
    expect(() => scorePassword(pw)).not.toThrow();
    expect(scorePassword(pw).level).toBe('strong');
  });

  it('deterministic — same input always yields same output', () => {
    const pw = 'TestPass1!';
    const a = scorePassword(pw);
    const b = scorePassword(pw);
    expect(a.level).toBe(b.level);
    expect(a.hint).toBe(b.hint);
    expect(a.classes).toBe(b.classes);
  });
});
