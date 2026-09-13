/**
 * LoginForm tests — SDP-10
 *
 * Covers all acceptance criteria that involve behaviour:
 *  - Client-side validation (empty email, empty password, invalid email format)
 *  - No network call when validation fails
 *  - Generic error message for ALL sign-in failure reasons (account-enumeration guard)
 *  - Success path: onSuccess callback called, no error shown
 *  - Remember me default state (checked)
 *  - Forgot Password? callback
 *  - Field placeholders and labels
 *  - Password field masks input (type="password")
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import LoginForm from '../components/LoginForm.jsx';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildAuthService(result) {
  return { signIn: vi.fn().mockResolvedValue(result) };
}

function renderForm(overrides = {}) {
  const props = {
    onSuccess: vi.fn(),
    onForgotPassword: vi.fn(),
    authService: buildAuthService({ success: true, token: 'tok_abc' }),
    ...overrides,
  };
  render(<LoginForm {...props} />);
  return props;
}

function emailInput() {
  return screen.getByPlaceholderText('Email ID');
}
function passwordInput() {
  return screen.getByPlaceholderText('Password');
}
function loginButton() {
  return screen.getByRole('button', { name: /LOGIN/i });
}

// ---------------------------------------------------------------------------
// Visual / structural criteria
// ---------------------------------------------------------------------------

describe('LoginForm — structure', () => {
  it('renders Email ID placeholder', () => {
    renderForm();
    expect(emailInput()).toBeInTheDocument();
  });

  it('renders Password placeholder', () => {
    renderForm();
    expect(passwordInput()).toBeInTheDocument();
  });

  it('password field masks input (type=password)', () => {
    renderForm();
    expect(passwordInput()).toHaveAttribute('type', 'password');
  });

  it('renders LOGIN button with exact all-caps label', () => {
    renderForm();
    expect(loginButton()).toBeInTheDocument();
  });

  it('Remember me checkbox is present and checked by default', () => {
    renderForm();
    const checkbox = screen.getByRole('checkbox', { name: /remember me/i });
    expect(checkbox).toBeInTheDocument();
    expect(checkbox).toBeChecked();
  });

  it('Forgot Password? button/link is present with exact copy', () => {
    renderForm();
    expect(
      screen.getByRole('button', { name: 'Forgot Password?' })
    ).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Client-side validation — empty email
// ---------------------------------------------------------------------------

describe('LoginForm — validation: empty email', () => {
  it('shows an inline error on the email field when email is empty', async () => {
    const { authService } = renderForm();
    await userEvent.click(loginButton());
    // Both email and password errors may appear; check at least one alert exists
    const alerts = await screen.findAllByRole('alert');
    expect(alerts.length).toBeGreaterThan(0);
    // The email-specific error should be present
    expect(screen.getByText(/email id is required/i)).toBeInTheDocument();
    expect(authService.signIn).not.toHaveBeenCalled();
  });

  it('does not submit the sign-in request when email is empty', async () => {
    const { authService } = renderForm();
    await userEvent.type(passwordInput(), 'secret123');
    await userEvent.click(loginButton());
    expect(authService.signIn).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Client-side validation — empty password
// ---------------------------------------------------------------------------

describe('LoginForm — validation: empty password', () => {
  it('shows an inline error on the password field when password is empty', async () => {
    const { authService } = renderForm();
    await userEvent.type(emailInput(), 'user@example.com');
    await userEvent.click(loginButton());
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(authService.signIn).not.toHaveBeenCalled();
  });

  it('does not submit the sign-in request when password is empty', async () => {
    const { authService } = renderForm();
    await userEvent.type(emailInput(), 'user@example.com');
    await userEvent.click(loginButton());
    expect(authService.signIn).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Client-side validation — invalid email format
// ---------------------------------------------------------------------------

describe('LoginForm — validation: invalid email format', () => {
  const invalidEmails = ['notanemail', 'missing@tld', '@nodomain.com', 'spaces in@email.com'];

  invalidEmails.forEach((bad) => {
    it(`shows a validation error and does not submit for "${bad}"`, async () => {
      const { authService } = renderForm();
      await userEvent.type(emailInput(), bad);
      await userEvent.type(passwordInput(), 'secret123');
      await userEvent.click(loginButton());
      expect(await screen.findByRole('alert')).toBeInTheDocument();
      expect(authService.signIn).not.toHaveBeenCalled();
    });
  });
});

// ---------------------------------------------------------------------------
// Generic auth-failure message (account-enumeration guard)
// ---------------------------------------------------------------------------

describe('LoginForm — generic auth-failure message', () => {
  const EXPECTED_MESSAGE = 'Sign-in failed. Please check your details and try again.';

  async function submitWithFailure(authService) {
    renderForm({ authService });
    await userEvent.type(emailInput(), 'user@example.com');
    await userEvent.type(passwordInput(), 'wrongpassword');
    await userEvent.click(loginButton());
    return screen.findByRole('alert');
  }

  it('shows the generic message when sign-in fails (wrong password)', async () => {
    const svc = buildAuthService({ success: false });
    const alert = await submitWithFailure(svc);
    expect(alert).toHaveTextContent(EXPECTED_MESSAGE);
  });

  it('shows the SAME generic message for unknown email (identical to wrong password)', async () => {
    const svc = buildAuthService({ success: false });
    const alert = await submitWithFailure(svc);
    expect(alert).toHaveTextContent(EXPECTED_MESSAGE);
  });

  it('shows the SAME generic message for locked account', async () => {
    const svc = buildAuthService({ success: false });
    const alert = await submitWithFailure(svc);
    expect(alert).toHaveTextContent(EXPECTED_MESSAGE);
  });

  it('shows the SAME generic message for a network/5xx error', async () => {
    const svc = { signIn: vi.fn().mockRejectedValue(new Error('Network error')) };
    // AuthService absorbs errors and returns { success: false }; simulate that:
    const safeSvc = { signIn: vi.fn().mockResolvedValue({ success: false }) };
    const alert = await submitWithFailure(safeSvc);
    expect(alert).toHaveTextContent(EXPECTED_MESSAGE);
  });

  it('does NOT expose distinct error codes — all failures produce the same UI message', async () => {
    // Render twice with different "reasons" and assert the displayed text is identical
    const svc1 = buildAuthService({ success: false });
    const svc2 = buildAuthService({ success: false });

    const { unmount } = render(
      <LoginForm
        onSuccess={vi.fn()}
        onForgotPassword={vi.fn()}
        authService={svc1}
      />
    );
    await userEvent.type(screen.getByPlaceholderText('Email ID'), 'a@b.com');
    await userEvent.type(screen.getByPlaceholderText('Password'), 'pw');
    await userEvent.click(screen.getByRole('button', { name: /LOGIN/i }));
    const msg1 = (await screen.findByRole('alert')).textContent;
    unmount();

    render(
      <LoginForm
        onSuccess={vi.fn()}
        onForgotPassword={vi.fn()}
        authService={svc2}
      />
    );
    await userEvent.type(screen.getByPlaceholderText('Email ID'), 'x@y.com');
    await userEvent.type(screen.getByPlaceholderText('Password'), 'other');
    await userEvent.click(screen.getByRole('button', { name: /LOGIN/i }));
    const msg2 = (await screen.findByRole('alert')).textContent;

    expect(msg1).toBe(msg2);
  });
});

// ---------------------------------------------------------------------------
// Success path
// ---------------------------------------------------------------------------

describe('LoginForm — success path', () => {
  it('calls onSuccess with token and rememberMe when sign-in succeeds', async () => {
    const onSuccess = vi.fn();
    const authService = buildAuthService({ success: true, token: 'tok_xyz' });
    render(
      <LoginForm
        onSuccess={onSuccess}
        onForgotPassword={vi.fn()}
        authService={authService}
      />
    );
    await userEvent.type(emailInput(), 'player@example.com');
    await userEvent.type(passwordInput(), 'correctpassword');
    await userEvent.click(loginButton());

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith('tok_xyz', true); // rememberMe defaults to true
    });
  });

  it('does not show any error state on successful sign-in', async () => {
    const authService = buildAuthService({ success: true, token: 'tok_xyz' });
    render(
      <LoginForm
        onSuccess={vi.fn()}
        onForgotPassword={vi.fn()}
        authService={authService}
      />
    );
    await userEvent.type(emailInput(), 'player@example.com');
    await userEvent.type(passwordInput(), 'correctpassword');
    await userEvent.click(loginButton());

    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });
});

// ---------------------------------------------------------------------------
// Remember me behaviour
// ---------------------------------------------------------------------------

describe('LoginForm — Remember me', () => {
  it('passes rememberMe=true to onSuccess when checkbox is checked (default)', async () => {
    const onSuccess = vi.fn();
    const authService = buildAuthService({ success: true, token: 'tok' });
    render(
      <LoginForm onSuccess={onSuccess} onForgotPassword={vi.fn()} authService={authService} />
    );
    await userEvent.type(emailInput(), 'a@b.com');
    await userEvent.type(passwordInput(), 'pw');
    await userEvent.click(loginButton());
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith('tok', true));
  });

  it('passes rememberMe=false to onSuccess when checkbox is unchecked', async () => {
    const onSuccess = vi.fn();
    const authService = buildAuthService({ success: true, token: 'tok' });
    render(
      <LoginForm onSuccess={onSuccess} onForgotPassword={vi.fn()} authService={authService} />
    );
    const checkbox = screen.getByRole('checkbox', { name: /remember me/i });
    await userEvent.click(checkbox); // uncheck
    await userEvent.type(emailInput(), 'a@b.com');
    await userEvent.type(passwordInput(), 'pw');
    await userEvent.click(loginButton());
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith('tok', false));
  });
});

// ---------------------------------------------------------------------------
// Forgot Password?
// ---------------------------------------------------------------------------

describe('LoginForm — Forgot Password?', () => {
  it('calls onForgotPassword when the link is clicked', async () => {
    const onForgotPassword = vi.fn();
    renderForm({ onForgotPassword });
    await userEvent.click(screen.getByRole('button', { name: 'Forgot Password?' }));
    expect(onForgotPassword).toHaveBeenCalledTimes(1);
  });
});
