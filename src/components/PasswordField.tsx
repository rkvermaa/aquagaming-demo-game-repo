import React, { useId } from 'react';

/**
 * Validates a password: non-empty, no trimming (passwords may start/end with spaces).
 */
function isValidPassword(value: string): boolean {
  return value.length > 0;
}

export interface PasswordFieldProps {
  value: string;
  onChange: (value: string) => void;
  onValidChange: (isValid: boolean) => void;
}

export function PasswordField({ value, onChange, onValidChange }: PasswordFieldProps) {
  const errorId = useId();
  const [touched, setTouched] = React.useState(false);

  const errorMessage =
    touched && !isValidPassword(value) ? 'Password is required' : '';

  const hasError = errorMessage.length > 0;

  React.useEffect(() => {
    if (touched) {
      onValidChange(isValidPassword(value));
    }
  }, [value, touched, onValidChange]);

  function handleBlur() {
    setTouched(true);
    onValidChange(isValidPassword(value));
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    // Security: we read the value from the event but never log or store it.
    onChange(e.target.value);
    if (touched) {
      onValidChange(isValidPassword(e.target.value));
    }
  }

  return (
    <div className="field">
      <label htmlFor="password" className="field__label">
        Password
      </label>
      <input
        type="password"
        id="password"
        name="password"
        className={`field__input${hasError ? ' field__input--error' : ''}`}
        value={value}
        autoComplete="current-password"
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
