import React from 'react';
import { useNavigate } from 'react-router-dom';
import { signIn } from '../services/AuthService';
import { SignInForm } from '../components/SignInForm';

type FormState = 'IDLE' | 'SUBMITTING' | 'SUCCESS' | 'FAILURE';

const SERVER_ERROR_MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'Incorrect email or password',
  NETWORK_ERROR: 'A network error occurred. Please try again.',
  SERVER_ERROR: 'Something went wrong. Please try again later.',
};

/**
 * SignInPage — route-level container.
 *
 * Owns the state machine: IDLE → SUBMITTING → SUCCESS | FAILURE.
 * Handles post-success navigation within 3 s (Risk R3 mitigation).
 *
 * Security: password is never stored in component state beyond the
 * controlled input inside SignInForm; it is passed directly to signIn()
 * and not referenced again.
 */
export function SignInPage() {
  const navigate = useNavigate();
  const [formState, setFormState] = React.useState<FormState>('IDLE');
  const [serverError, setServerError] = React.useState<string | null>(null);

  // AbortController ref to cancel in-flight requests on unmount (Risk R2).
  const abortRef = React.useRef<AbortController | null>(null);

  React.useEffect(() => {
    return () => {
      // Cancel any in-flight request when the component unmounts.
      abortRef.current?.abort();
    };
  }, []);

  async function handleSubmit(email: string, password: string) {
    // Cancel any previous in-flight request.
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setFormState('SUBMITTING');
    setServerError(null);

    const result = await signIn(email, password, controller.signal);

    if (result.ok) {
      setFormState('SUCCESS');

      // Navigate within 3 s of success response (plan §2.1, Risk R3).
      const destination = result.redirectTo;
      const navTimer = setTimeout(() => {
        // Warning without credentials if navigation stalls.
        console.warn('[SignInPage] Navigation fallback timer fired.');
        navigate(destination, { replace: true });
      }, 3000);

      // Attempt immediate navigation; clear the fallback if it succeeds.
      try {
        navigate(destination, { replace: true });
        clearTimeout(navTimer);
      } catch {
        // Router threw — fallback timer will handle it.
      }
    } else {
      setFormState('FAILURE');
      setServerError(SERVER_ERROR_MESSAGES[result.code] ?? SERVER_ERROR_MESSAGES['SERVER_ERROR']);
    }
  }

  const isSubmitting = formState === 'SUBMITTING';

  return (
    <main className="signin-page">
      <div className="signin-page__card">
        <SignInForm
          onSubmit={handleSubmit}
          isSubmitting={isSubmitting}
          serverError={serverError}
        />
      </div>
    </main>
  );
}
