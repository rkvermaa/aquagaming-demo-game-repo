/**
 * SessionManager — persists and clears the auth session token.
 *
 * rememberMe === true  → localStorage  (survives browser restarts)
 * rememberMe === false → sessionStorage (cleared when browser tab/window closes)
 */

const TOKEN_KEY = 'auth_token';

/**
 * Persist the session token according to the rememberMe preference.
 * @param {string} token
 * @param {boolean} rememberMe
 */
export function persist(token, rememberMe) {
  if (rememberMe) {
    localStorage.setItem(TOKEN_KEY, token);
    sessionStorage.removeItem(TOKEN_KEY);
  } else {
    sessionStorage.setItem(TOKEN_KEY, token);
    localStorage.removeItem(TOKEN_KEY);
  }
}

/**
 * Retrieve the current session token (checks both stores).
 * @returns {string | null}
 */
export function getToken() {
  return localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY);
}

/**
 * Clear the session from both stores (used on logout).
 */
export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

const SessionManager = { persist, getToken, clearSession };
export default SessionManager;
