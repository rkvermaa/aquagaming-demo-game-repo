/**
 * AuthService — encapsulates the POST /auth/sign-in call.
 *
 * Security constraints (AQ-GAME-053):
 *  - Password is sent ONCE, in the JSON body, over HTTPS only.
 *  - Password is NEVER logged, stored in localStorage/sessionStorage,
 *    echoed into error objects, or placed in URL query parameters.
 *  - HTTP 401 is a handled result, not a thrown exception.
 */

export type SignInSuccess = {
  ok: true;
  redirectTo: string;
};

export type SignInFailure = {
  ok: false;
  code: 'INVALID_CREDENTIALS' | 'NETWORK_ERROR' | 'SERVER_ERROR';
};

export type SignInResult = SignInSuccess | SignInFailure;

const SIGN_IN_ENDPOINT = '/auth/sign-in';

/**
 * Attempt to authenticate the player.
 *
 * @param email    - The player's email address.
 * @param password - The player's password. Never logged or stored.
 * @param signal   - Optional AbortSignal to cancel an in-flight request.
 */
export async function signIn(
  email: string,
  password: string,
  signal?: AbortSignal,
): Promise<SignInResult> {
  let response: Response;

  try {
    response = await fetch(SIGN_IN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // Password travels only here — in the encrypted request body.
      body: JSON.stringify({ email, password }),
      signal,
    });
  } catch (err) {
    // Network-level failure (offline, DNS, CORS pre-flight, abort).
    // Do NOT include `err` details that might contain credential echoes.
    if (err instanceof DOMException && err.name === 'AbortError') {
      // Caller cancelled — treat as network error so UI can recover.
      return { ok: false, code: 'NETWORK_ERROR' };
    }
    return { ok: false, code: 'NETWORK_ERROR' };
  }

  if (response.ok) {
    try {
      const data = (await response.json()) as { redirectTo?: string };
      return { ok: true, redirectTo: data.redirectTo ?? '/' };
    } catch {
      // Malformed success body — still treat as success, navigate to root.
      return { ok: true, redirectTo: '/' };
    }
  }

  if (response.status === 401) {
    return { ok: false, code: 'INVALID_CREDENTIALS' };
  }

  // 4xx / 5xx other than 401.
  return { ok: false, code: 'SERVER_ERROR' };
}
