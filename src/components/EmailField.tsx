import { useId } from 'react';

/**
 * Validates an email address using the browser's built-in ValidityState
 * (type="email") as the primary check, supplemented by a minimal sanity
 * regex that requires at least one character before and after a single "@"
 * with a domain segment.
 *
 * Risk R1 (plan §6): using ValidityState avoids an overly strict/loose
 * hand-rolled regex while still catching obviously malformed values.
 */
function isValidEmail(value: string): boolean {
  if (!value) return false;
  // Minimal sanity: must contain exactly one "@" with non-empty local and domain.
  const sanity = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  if (!sanity) return false;
  // Browser ValidityState check via a detached input element.
  const probe = document.createElement('input');
  probe.type = 'email';
  probe.value = value;
  return !probe.validity.typeMismatch;
}

export interface EmailFieldProps {
  value: string;
  onChange: (value: string) => void;
  onValidChange: (isValid: boolean) => void;
}

export function EmailField({ value, onChange, onValidChange }: EmailFieldProps) {
  const errorId = useId();
  // We track touched state internally; once touched, validate on every change.
  const [touched, setTouched] = React.useState(false);

  const errorMessage =
    touched && !isValidEmail(value) ? 'Please enter a valid email address' : '';

  const hasError = errorMessage.length > 0;

  // Notify parent whenever validity changes.
  React.useEffect(() => {
    if (touched) {
      onValidChange(isValidEmail(value));
    }
  }, [value, touched, onValidChange]);

  function handleBlur() {
    setTouched(true);
    onValidChange(isValidEmail(value));
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    onChange(e.target.value);
    if (touched) {
      onValidChange(isValidEmail(e.target.value));
    }
  }

  return (
    <div className="field">
      <label htmlFor="email" className="field__label">
        Email address
      </label>
      <input
        type="email"
        id="email"
        name="email"
        className={`field__input${hasError ? ' field__input--error' : ''}`}
        value={value}
        autoComplete="username"
        aria-invalid={hasError ? 'true' : 'false'}
        aria-describedby={hasError ? errorId : undefined}
        onBlur={handleBlur}
        onChange={handleChange}
        required
      />
      {hasError && (
        <span
          id={errorId}
          className="field__error"
          role="alert"
          aria-live="polite"
        >
          {errorMessage}
        </span>
      )}
    </div>
  );
}

// React import needed for hooks — placed here to keep the file self-contained.
import React from 'react';
