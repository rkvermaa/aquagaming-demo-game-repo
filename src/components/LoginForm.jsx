import React, { useState } from 'react';
import UnderlineInput from './UnderlineInput.jsx';
import { EnvelopeIcon, PadlockIcon } from './Icons.jsx';

/**
 * Generic error message shown for ALL sign-in failures.
 * Identical regardless of whether the email is unknown, the password is wrong,
 * or the account is locked — prevents account enumeration.
 */
const GENERIC_AUTH_ERROR =
  'Sign-in failed. Please check your details and try again.';

/**
 * LoginForm
 *
 * Props:
 *   onSuccess(token, rememberMe)  – called after successful auth
 *   onForgotPassword()            – called when "Forgot Password?" is clicked
 *   authService                   – injectable AuthService (default: real one)
 */
export default function LoginForm({ onSuccess, onForgotPassword, authService }) {
  const [emailId, setEmailId] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [authError, setAuthError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  /** Basic RFC-5322-ish email format check */
  function isValidEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  /** Returns true when all fields are valid; sets field errors otherwise. */
  function validate() {
    let valid = true;

    if (!emailId.trim()) {
      setEmailError('Email ID is required.');
      valid = false;
    } else if (!isValidEmail(emailId.trim())) {
      setEmailError('Please enter a valid email address.');
      valid = false;
    } else {
      setEmailError('');
    }

    if (!password) {
      setPasswordError('Password is required.');
      valid = false;
    } else {
      setPasswordError('');
    }

    return valid;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setAuthError('');

    if (!validate()) {
      return; // client-side validation failed — no network call
    }

    setIsSubmitting(true);
    try {
      const result = await authService.signIn(emailId.trim(), password);
      if (result.success) {
        // Success path — hand off to parent; no error state shown
        onSuccess(result.token, rememberMe);
      } else {
        // All failure reasons produce the same message (account-enumeration guard)
        setAuthError(GENERIC_AUTH_ERROR);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate style={styles.form}>
      {/* Email field */}
      <UnderlineInput
        id="emailId"
        type="email"
        placeholder="Email ID"
        value={emailId}
        onChange={(e) => setEmailId(e.target.value)}
        prefixIcon={<EnvelopeIcon size={20} />}
        errorMessage={emailError}
        autoComplete="email"
      />

      {/* Password field */}
      <UnderlineInput
        id="password"
        type="password"
        placeholder="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        prefixIcon={<PadlockIcon size={20} />}
        errorMessage={passwordError}
        autoComplete="current-password"
      />

      {/* Remember me + Forgot Password row */}
      <div style={styles.rememberRow}>
        <label style={styles.rememberLabel}>
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            style={styles.checkbox}
          />
          <span style={styles.rememberText}>Remember me</span>
        </label>

        <button
          type="button"
          onClick={onForgotPassword}
          style={styles.forgotLink}
        >
          Forgot Password?
        </button>
      </div>

      {/* Generic auth-failure message (identical for all failure reasons) */}
      {authError && (
        <p role="alert" style={styles.authError}>
          {authError}
        </p>
      )}

      {/* Submit button */}
      <button
        type="submit"
        disabled={isSubmitting}
        style={{
          ...styles.loginButton,
          opacity: isSubmitting ? 0.75 : 1,
          cursor: isSubmitting ? 'not-allowed' : 'pointer',
        }}
      >
        {isSubmitting ? 'Signing in…' : 'LOGIN'}
      </button>
    </form>
  );
}

const styles = {
  form: {
    width: '100%',
  },
  rememberRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '28px',
    marginTop: '4px',
  },
  rememberLabel: {
    display: 'flex',
    alignItems: 'center',
    cursor: 'pointer',
    color: '#ffffff',
    fontSize: '13px',
    gap: '6px',
  },
  checkbox: {
    accentColor: '#2e6e7e',
    width: '15px',
    height: '15px',
    cursor: 'pointer',
  },
  rememberText: {
    color: '#ffffff',
    fontSize: '13px',
  },
  forgotLink: {
    background: 'none',
    border: 'none',
    padding: 0,
    color: '#ffffff',
    fontSize: '13px',
    cursor: 'pointer',
    textDecoration: 'none',
  },
  authError: {
    color: '#ffe0e0',
    fontSize: '13px',
    marginBottom: '16px',
    textAlign: 'center',
  },
  loginButton: {
    width: '100%',
    padding: '13px 0',
    background: '#2e6e7e',
    color: '#ffffff',
    border: 'none',
    borderRadius: '25px',
    fontSize: '15px',
    fontWeight: '600',
    letterSpacing: '2px',
    cursor: 'pointer',
  },
};
