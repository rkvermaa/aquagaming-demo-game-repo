import React from 'react';

/**
 * ForgotPasswordPage — password-recovery flow.
 * Full implementation is out of scope for SDP-10; this stub satisfies the
 * routing contract so the "Forgot Password?" link has a valid destination.
 */
export default function ForgotPasswordPage() {
  return (
    <div style={{ padding: '40px', textAlign: 'center', color: '#333' }}>
      <h1>Password Recovery</h1>
      <p>Enter your email address to receive a password-reset link.</p>
    </div>
  );
}
