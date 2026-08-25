/**
 * SignUpForm
 *
 * Minimal sign-up form that owns the password controlled input and passes
 * the live value to PasswordStrengthMeter.
 *
 * The submit handler is unchanged by SDP-6: the meter is advisory only and
 * never blocks submission. No minlength, pattern, or required attribute is
 * added to the password field as part of this story.
 */

import { useState } from 'react';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';

interface SignUpFormProps {
  /** Optional callback invoked with form data on submit — useful for tests. */
  onSubmit?: (data: { email: string; password: string }) => void;
}

export function SignUpForm({ onSubmit }: SignUpFormProps) {
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitted(true);
    onSubmit?.({ email, password });
  }

  return (
    <form onSubmit={handleSubmit} noValidate data-testid="signup-form">
      <div className="form-field">
        <label htmlFor="signup-email">Email</label>
        <input
          id="signup-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          data-testid="email-input"
        />
      </div>

      <div className="form-field">
        <label htmlFor="signup-password">Password</label>
        <input
          id="signup-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          data-testid="password-input"
        />
        {/* Meter is a sibling of the input, not a wrapper — cannot intercept focus */}
        <PasswordStrengthMeter value={password} />
      </div>

      <button type="submit" data-testid="submit-button">
        Create account
      </button>

      {submitted && (
        <p data-testid="success-message" role="status">
          Account created successfully.
        </p>
      )}
    </form>
  );
}
