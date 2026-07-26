import React from 'react';
import { EmailField } from './EmailField';
import { PasswordField } from './PasswordField';
import { SubmitButton } from './SubmitButton';

export interface SignInFormProps {
  onSubmit: (email: string, password: string) => void;
  isSubmitting: boolean;
  serverError: string | null;
}

/**
 * SignInForm — presentational form shell.
 *
 * Owns field values and per-field validity; delegates submission to parent.
 * Uses `novalidate` to suppress browser-native validation bubbles — we own
 * all validation UI.
 */
export function SignInForm({ onSubmit, isSubmitting, serverError }: SignInFormProps) {
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [emailValid, setEmailValid] = React.useState(false);
  const [passwordValid, setPasswordValid] = React.useState(false);

  const hasFieldErrors = !emailValid || !passwordValid;
  const isButtonDisabled = hasFieldErrors || isSubmitting;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isButtonDisabled) return;
    // Security: password is passed directly to the service layer — never logged here.
    onSubmit(email, password);
  }

  return (
    <form
      className="signin-form"
      onSubmit={handleSubmit}
      noValidate
      aria-label="Sign in"
    >
      <h1 className="signin-form__heading">Sign in to your account</h1>

      <EmailField
        value={email}
        onChange={setEmail}
        onValidChange={setEmailValid}
      />

      <PasswordField
        value={password}
        onChange={setPassword}
        onValidChange={setPasswordValid}
      />

      {serverError && (
        <div
          className="signin-form__server-error"
          role="alert"
          aria-live="assertive"
        >
          {serverError}
        </div>
      )}

      <SubmitButton disabled={isButtonDisabled} isLoading={isSubmitting} />
    </form>
  );
}
