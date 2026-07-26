/**
 * Pure validation helpers.
 *
 * These are the only source of truth for field-level rules used by SignInForm.
 * They are pure functions so they can be unit-tested without any DOM or React.
 *
 * RFC 5321 simplified: a valid email must have a local part, an @, and a domain
 * that contains at least one dot (i.e. a TLD is present).  We deliberately keep
 * this simple — the server is the authority on whether an address actually exists.
 */

/**
 * Returns true when `value` looks like a well-formed email address.
 * The regex requires:
 *   - one or more non-whitespace, non-@ chars before the @
 *   - an @ symbol
 *   - one or more non-whitespace, non-@ chars for the domain
 *   - a dot followed by at least two non-dot chars (TLD)
 */
export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

/** Returns true when `value` is a non-empty string (after trimming). */
export function isNonEmpty(value: string): boolean {
  return value.trim().length > 0;
}

/**
 * Returns true when `redirectTo` is a same-origin path, preventing open-redirect
 * attacks.  Accepts root-relative paths (starting with /) but rejects anything
 * that looks like an absolute URL pointing to a different origin.
 */
export function isSameOriginPath(redirectTo: string): boolean {
  if (!redirectTo) return false;
  // Reject anything that contains a scheme (http://, https://, //) or a host
  if (/^(https?:)?\/\//i.test(redirectTo)) return false;
  // Must start with a single slash (root-relative path)
  return redirectTo.startsWith("/");
}
