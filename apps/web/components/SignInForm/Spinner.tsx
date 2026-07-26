/**
 * Spinner — purely decorative loading indicator.
 *
 * aria-hidden="true" because the parent button carries its own aria-label
 * that communicates the loading state to screen readers.
 */
export function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="signin-spinner"
      data-testid="spinner"
    />
  );
}
