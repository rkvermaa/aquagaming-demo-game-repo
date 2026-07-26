/**
 * ApiErrorMessage
 *
 * Displays server-returned authentication failures.
 *
 * The container is ALWAYS present in the DOM (even when message is null) so
 * that the role="alert" live region is already registered with the
 * accessibility tree before it needs to fire.  Toggling presence rather than
 * content would cause the announcement to be missed (R5 in the risk register).
 *
 * When message is null the element is visually hidden via CSS (not
 * display:none) so it remains in the accessibility tree.
 */
export function ApiErrorMessage({ message }: { message: string | null }) {
  return (
    <div
      role="alert"
      aria-live="assertive"
      aria-atomic="true"
      data-testid="api-error"
      className={message ? "signin-api-error" : "signin-api-error signin-api-error--hidden"}
    >
      {message ?? ""}
    </div>
  );
}
