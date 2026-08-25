/**
 * PasswordStrengthMeter
 *
 * Presentational component that shows a strength bar, level label, and
 * advisory hint for a password value.
 *
 * Contract:
 *  - Renders null when value === '' (hidden on empty field).
 *  - Never touches form validity, setCustomValidity, or the submit handler.
 *  - ARIA live region announces level + hint when the *level* changes only,
 *    to avoid chatty announcements on every keystroke.
 *  - Decorative bar and visible label are aria-hidden; the live region
 *    carries the accessible text.
 */

import { useRef } from 'react';
import { scorePassword } from './scorePassword';
import type { StrengthLevel } from './scorePassword';

interface Props {
  value: string;
}

export function PasswordStrengthMeter({ value }: Props) {
  // Always call hooks unconditionally (Rules of Hooks).
  const prevLevelRef        = useRef<StrengthLevel | null>(null);
  const announcementTextRef = useRef<string>('');

  // Render nothing when the field is empty.
  if (value.length === 0) {
    // Clear tracked state so the next non-empty value always announces.
    prevLevelRef.current        = null;
    announcementTextRef.current = '';
    return null;
  }

  const score = scorePassword(value);
  const { level, label, hint } = score;

  // Gate live-region text on level change to avoid per-keystroke chatter.
  // When the level changes, update the stored announcement text.
  // When the level is the same, keep the previous announcement text so the
  // live region DOM node is not mutated (no re-announcement).
  if (prevLevelRef.current !== level) {
    prevLevelRef.current        = level;
    announcementTextRef.current = `${label} — ${hint}`;
  }

  const announcementText = announcementTextRef.current;

  return (
    <div className="password-strength-meter" data-testid="password-strength-meter">
      {/* Decorative bar — hidden from assistive technology */}
      <div aria-hidden="true" className="meter-bar-track">
        <div
          className={`meter-bar meter-bar--${level}`}
          role="presentation"
        />
      </div>

      {/*
        ARIA live region — polite, atomic.
        Always present in the DOM (even when text is empty) so the
        accessibility tree keeps the region registered.
        Text is only updated when the level changes.
      */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="meter-announcement sr-only"
        data-testid="meter-announcement"
      >
        {announcementText}
      </div>

      {/* Visible label — aria-hidden because the live region carries the text */}
      <div
        aria-hidden="true"
        className={`meter-label meter-label--${level}`}
        data-testid="meter-label"
      >
        {label}
      </div>

      {/* Visible hint — aria-hidden for the same reason */}
      <p
        aria-hidden="true"
        className="meter-hint"
        data-testid="meter-hint"
      >
        {hint}
      </p>
    </div>
  );
}
