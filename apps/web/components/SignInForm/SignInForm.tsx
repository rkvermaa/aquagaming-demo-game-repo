"use client";

/**
 * SignInForm
 *
 * Owns all field state, validation state, and submission lifecycle state.
 * Validation fires on blur (per field) and on submit-attempt (all fields).
 * It does NOT fire on initial render or while the user is actively typing,
 * to avoid premature errors.
 *
 * State machine:
 *   IDLE → [client validation fails?] → IDLE (errors shown, no API call)
 *        → SUBMITTING (button disabled, spinner visible, apiError cleared)
 *          → API success → onSuccess() called (parent redirects)
 *          → API failure → IDLE (apiError set, button re-enabled)
 */

import { useState } from "react";
import { EmailField } from "./EmailField";
import { PasswordField } from "./PasswordField";
import { SubmitButton } from "./SubmitButton";
import { ApiErrorMessage } from "./ApiErrorMessage";
import { isValidEmail, isNonEmpty } from "@/utils/validation";
import { authService } from "@/services/authService";

export interface SignInFormProps {
  /** Called when the API returns a successful authentication response. */
  onSuccess: (redirectTo: string) => void;
}

export function SignInForm({ onSuccess }: SignInFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState({ email: false, password: false });
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Derived — not stored — so they are always in sync with field values.
  const emailError =
    touched.email && !isValidEmail(email)
      ? "Please enter a valid email address"
      : null;

  const passwordError =
    touched.password && !isNonEmpty(password) ? "Password is required" : null;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Mark both fields as touched to surface any un-blurred errors.
    setTouched({ email: true, password: true });

    // Re-derive errors with both fields now touched.
    const hasEmailError = !isValidEmail(email);
    const hasPasswordError = !isNonEmpty(password);

    if (hasEmailError || hasPasswordError) {
      // Client-side validation failed — do NOT call the API.
      return;
    }

    setSubmitting(true);
    setApiError(null);

    try {
      const result = await authService.signIn(email, password);

      if (result.ok) {
        onSuccess(result.redirectTo);
      } else {
        setApiError(result.message);
        setSubmitting(false);
      }
    } catch {
      // Network-level failure (no response).
      setApiError("Something went wrong, please try again.");
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label="Sign in"
      className="signin-form"
      data-testid="signin-form"
    >
      <h1 className="signin-heading">Sign in</h1>

      <ApiErrorMessage message={apiError} />

      <EmailField
        value={email}
        onChange={setEmail}
        onBlur={() => setTouched((t) => ({ ...t, email: true }))}
        error={emailError}
      />

      <PasswordField
        value={password}
        onChange={setPassword}
        onBlur={() => setTouched((t) => ({ ...t, password: true }))}
        error={passwordError}
      />

      <SubmitButton submitting={submitting} />
    </form>
  );
}
