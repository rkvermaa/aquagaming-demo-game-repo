/**
 * authService — encapsulates the sign-in HTTP call.
 *
 * Returns a typed discriminated union so callers never need to catch for
 * expected HTTP error codes (401, 403, 422).  Network-level failures (no
 * response at all) are re-thrown as Error so the caller can show a generic
 * message.
 *
 * The password is never logged here.  It lives only in local component state
 * and in the request body that the browser sends over TLS.
 */

export type SignInSuccess = {
  ok: true;
  redirectTo: string;
};

export type SignInFailure = {
  ok: false;
  status: number;
  message: string;
};

export type SignInResult = SignInSuccess | SignInFailure;

const SIGN_IN_URL =
  process.env.NEXT_PUBLIC_API_URL
    ? `${process.env.NEXT_PUBLIC_API_URL}/api/auth/sign-in`
    : "/api/auth/sign-in";

/**
 * POST /api/auth/sign-in
 *
 * On HTTP 200 returns { ok: true, redirectTo }.
 * On HTTP 401/403/422 returns { ok: false, status, message }.
 * On network failure throws an Error (caller should show a generic message).
 */
export async function signIn(
  email: string,
  password: string,
): Promise<SignInResult> {
  let res: Response;
  try {
    res = await fetch(SIGN_IN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      credentials: "include", // allow the server to set a session cookie
    });
  } catch (networkError) {
    // Re-throw so the caller can show "Something went wrong, please try again."
    throw networkError;
  }

  if (res.ok) {
    let body: { redirectTo?: string } = {};
    try {
      body = await res.json();
    } catch {
      /* malformed body — fall through to default redirect */
    }
    return { ok: true, redirectTo: body.redirectTo ?? "" };
  }

  // Expected auth failures — parse the body for a message.
  let message = "Incorrect email or password";
  try {
    const body = await res.json();
    if (typeof body.message === "string" && body.message.trim()) {
      message = body.message;
    }
  } catch {
    /* keep default message */
  }

  return { ok: false, status: res.status, message };
}

export const authService = { signIn };
