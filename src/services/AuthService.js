/**
 * AuthService — encapsulates all HTTP calls to the auth backend.
 *
 * IMPORTANT (compliance): signIn MUST NOT surface distinct error codes or
 * messages to the caller that could be used to distinguish between failure
 * reasons (wrong password vs unknown email vs locked account). The caller
 * receives only { success: true, token } or { success: false }.
 */

const AUTH_ENDPOINT = '/api/auth/sign-in';

/**
 * @param {string} email
 * @param {string} password
 * @returns {Promise<{ success: true, token: string } | { success: false }>}
 */
export async function signIn(email, password) {
  try {
    const response = await fetch(AUTH_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (response.ok) {
      const data = await response.json();
      if (data && typeof data.token === 'string') {
        return { success: true, token: data.token };
      }
    }

    // All failure cases (401, 403, 423, 5xx, network error, malformed body)
    // collapse to the same generic result — no reason code is exposed.
    return { success: false };
  } catch {
    // Network error, timeout, etc. — same generic result.
    return { success: false };
  }
}

const AuthService = { signIn };
export default AuthService;
