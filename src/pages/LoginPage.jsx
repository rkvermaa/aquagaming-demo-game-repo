import React from 'react';
import { useNavigate } from 'react-router-dom';
import LoginForm from '../components/LoginForm.jsx';
import { AvatarIcon } from '../components/Icons.jsx';
import AuthService from '../services/AuthService.js';
import SessionManager from '../services/SessionManager.js';

/**
 * LoginPage — full-viewport gradient background with centred login form.
 * Background: pink (#e8a0bf) at top → teal (#a0d8d8) at bottom (eyedropped
 * from login.png).
 * No other decorative elements — matches login.png exactly.
 *
 * Props (optional, for testing):
 *   authService    – injectable auth service (default: real AuthService)
 *   sessionManager – injectable session manager (default: real SessionManager)
 */
export default function LoginPage({
  authService = AuthService,
  sessionManager = SessionManager,
} = {}) {
  const navigate = useNavigate();

  function handleSuccess(token, rememberMe) {
    sessionManager.persist(token, rememberMe);
    navigate('/dashboard', { replace: true });
  }

  function handleForgotPassword() {
    navigate('/forgot-password');
  }

  return (
    <div style={styles.viewport}>
      <div style={styles.formContainer}>
        {/* Avatar icon — white outline, centred above heading */}
        <div style={styles.avatarWrapper}>
          <AvatarIcon size={64} />
        </div>

        {/* Page heading */}
        <h1 style={styles.heading}>User Login</h1>

        <LoginForm
          onSuccess={handleSuccess}
          onForgotPassword={handleForgotPassword}
          authService={authService}
        />
      </div>
    </div>
  );
}

const styles = {
  viewport: {
    minHeight: '100vh',
    width: '100%',
    background: 'linear-gradient(to bottom, #e8a0bf, #a0d8d8)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: 0,
    padding: 0,
    boxSizing: 'border-box',
  },
  formContainer: {
    width: '100%',
    maxWidth: '320px',
    padding: '0 24px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  avatarWrapper: {
    marginBottom: '12px',
  },
  heading: {
    color: '#ffffff',
    fontSize: '26px',
    fontWeight: '300',
    letterSpacing: '3px',
    textAlign: 'center',
    margin: '0 0 36px 0',
  },
};
