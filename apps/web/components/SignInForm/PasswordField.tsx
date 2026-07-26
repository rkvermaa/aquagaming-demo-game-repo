/**
 * PasswordField — controlled input for password.
 *
 * Accessibility:
 *   - <label> associated to <input> via matching for/id.
 *   - When error is non-null: aria-invalid="true" on the input; aria-describedby
 *     links the input to the error span.
 *   - The error span is always present in the DOM (empty when no error) and
 *     carries aria-live="polite" so changes are announced without re-focus.
 *
 * The show/hide toggle is keyboard-accessible (type="button", aria-label,
 * aria-pressed) and does not submit the form.
 */
import { useState } from "react";

export function PasswordField({
  value,
  onChange,
  onBlur,
  error,
}: {
  value: string;
  onChange: (v: string) => void;
  onBlur: () => void;
  error: string | null;
}) {
  const [visible, setVisible] = useState(false);
  const hasError = error !== null && error !== "";

  return (
    <div className="signin-field">
      <label htmlFor="password-input" className="signin-label">
        Password
      </label>
      <div className="signin-password-wrapper">
        <input
          id="password-input"
          type={visible ? "text" : "password"}
          autoComplete="current-password"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          aria-invalid={hasError ? "true" : undefined}
          aria-describedby="password-error"
          className={`signin-input signin-input--password${hasError ? " signin-input--error" : ""}`}
          data-testid="password-input"
        />
        <button
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
          className="signin-toggle-visibility"
          data-testid="toggle-password"
          tabIndex={0}
        >
          {visible ? (
            /* Eye-off icon */
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              width={18}
              height={18}
            >
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
              <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
              <line x1="1" y1="1" x2="23" y2="23" />
            </svg>
          ) : (
            /* Eye icon */
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              width={18}
              height={18}
            >
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx={12} cy={12} r={3} />
            </svg>
          )}
        </button>
      </div>
      {/* Always in DOM; aria-live fires when content changes */}
      <span
        id="password-error"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={hasError ? "signin-field-error" : "signin-field-error signin-field-error--hidden"}
        data-testid="password-error"
      >
        {error ?? ""}
      </span>
    </div>
  );
}
