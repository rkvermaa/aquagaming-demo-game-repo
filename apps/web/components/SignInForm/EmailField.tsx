/**
 * EmailField — controlled input for email address.
 *
 * Accessibility:
 *   - <label> associated to <input> via matching for/id.
 *   - When error is non-null: aria-invalid="true" on the input; aria-describedby
 *     links the input to the error span.
 *   - The error span is always present in the DOM (empty when no error) and
 *     carries aria-live="polite" so changes are announced without re-focus.
 */
export function EmailField({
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
  const hasError = error !== null && error !== "";

  return (
    <div className="signin-field">
      <label htmlFor="email-input" className="signin-label">
        Email address
      </label>
      <input
        id="email-input"
        type="email"
        autoComplete="email"
        inputMode="email"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        aria-invalid={hasError ? "true" : undefined}
        aria-describedby="email-error"
        className={`signin-input${hasError ? " signin-input--error" : ""}`}
        data-testid="email-input"
      />
      {/* Always in DOM; aria-live fires when content changes */}
      <span
        id="email-error"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={hasError ? "signin-field-error" : "signin-field-error signin-field-error--hidden"}
        data-testid="email-error"
      >
        {error ?? ""}
      </span>
    </div>
  );
}
