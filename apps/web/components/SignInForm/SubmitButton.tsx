import { Spinner } from "./Spinner";

/**
 * SubmitButton
 *
 * Props:
 *   submitting — when true the button is disabled, shows a spinner, and
 *                announces the loading state to screen readers via aria-label.
 *
 * Touch target: min-height and min-width are both ≥ 44 px (WCAG 2.1 SC 2.5.5).
 * The button is full-width on mobile so the effective touch target is always
 * wider than 44 px; the height is enforced by the signin-submit-btn class.
 */
export function SubmitButton({ submitting }: { submitting: boolean }) {
  return (
    <button
      type="submit"
      disabled={submitting}
      aria-label={submitting ? "Signing in…" : undefined}
      aria-busy={submitting ? "true" : undefined}
      className="signin-submit-btn"
      data-testid="submit-button"
    >
      {submitting ? (
        <>
          <Spinner />
          <span>Signing in…</span>
        </>
      ) : (
        "Sign in"
      )}
    </button>
  );
}
