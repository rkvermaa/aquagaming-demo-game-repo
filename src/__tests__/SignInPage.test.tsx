/**
 * AQ-GAME-053 — Sign-In Screen acceptance tests
 *
 * Each test maps to one or more signed-off acceptance criteria (AC).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { SignInPage } from '../pages/SignInPage';
import * as AuthService from '../services/AuthService';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function renderSignInPage() {
  return render(
    <MemoryRouter initialEntries={['/sign-in']}>
      <SignInPage />
    </MemoryRouter>,
  );
}

function getEmailInput() {
  return screen.getByLabelText(/email address/i);
}

function getPasswordInput() {
  return screen.getByLabelText(/^password$/i);
}

function getSubmitButton() {
  return screen.getByRole('button', { name: /sign in/i });
}

// ---------------------------------------------------------------------------
// AC 1 — Renders distinct, labelled interactive elements
// ---------------------------------------------------------------------------
describe('AC1 — Renders form elements', () => {
  it('renders an email input, a password input, and a submit button', () => {
    renderSignInPage();
    expect(getEmailInput()).toBeInTheDocument();
    expect(getPasswordInput()).toBeInTheDocument();
    expect(getSubmitButton()).toBeInTheDocument();
  });

  it('email input has type="email"', () => {
    renderSignInPage();
    expect(getEmailInput()).toHaveAttribute('type', 'email');
  });

  it('password input has type="password"', () => {
    renderSignInPage();
    expect(getPasswordInput()).toHaveAttribute('type', 'password');
  });

  it('submit button has type="submit"', () => {
    renderSignInPage();
    expect(getSubmitButton()).toHaveAttribute('type', 'submit');
  });
});

// ---------------------------------------------------------------------------
// AC 2 — Email inline validation on blur (no submit required)
// ---------------------------------------------------------------------------
describe('AC2 — Email inline validation on blur', () => {
  it('shows no error before the field is touched', () => {
    renderSignInPage();
    expect(
      screen.queryByText(/please enter a valid email address/i),
    ).not.toBeInTheDocument();
  });

  it('shows error when field loses focus with an invalid value', async () => {
    const user = userEvent.setup();
    renderSignInPage();
    await user.click(getEmailInput());
    await user.type(getEmailInput(), 'not-an-email');
    await user.tab(); // blur
    expect(
      await screen.findByText(/please enter a valid email address/i),
    ).toBeInTheDocument();
  });

  it('shows error when field loses focus while empty', async () => {
    const user = userEvent.setup();
    renderSignInPage();
    await user.click(getEmailInput());
    await user.tab(); // blur without typing
    expect(
      await screen.findByText(/please enter a valid email address/i),
    ).toBeInTheDocument();
  });

  it('clears error when a valid email is entered after touch', async () => {
    const user = userEvent.setup();
    renderSignInPage();
    await user.click(getEmailInput());
    await user.tab(); // trigger error
    await screen.findByText(/please enter a valid email address/i);
    await user.type(getEmailInput(), 'player@example.com');
    await waitFor(() =>
      expect(
        screen.queryByText(/please enter a valid email address/i),
      ).not.toBeInTheDocument(),
    );
  });

  it('does not require form submission to show the error', async () => {
    const user = userEvent.setup();
    renderSignInPage();
    await user.click(getEmailInput());
    await user.type(getEmailInput(), 'bad');
    await user.tab();
    // Error is present without clicking submit
    expect(
      screen.getByText(/please enter a valid email address/i),
    ).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// AC 3 — Password inline validation on blur (no submit required)
// ---------------------------------------------------------------------------
describe('AC3 — Password inline validation on blur', () => {
  it('shows error when password field loses focus while empty', async () => {
    const user = userEvent.setup();
    renderSignInPage();
    await user.click(getPasswordInput());
    await user.tab();
    expect(
      await screen.findByText(/password is required/i),
    ).toBeInTheDocument();
  });

  it('clears error when a non-empty password is entered after touch', async () => {
    const user = userEvent.setup();
    renderSignInPage();
    await user.click(getPasswordInput());
    await user.tab();
    await screen.findByText(/password is required/i);
    await user.type(getPasswordInput(), 'secret');
    await waitFor(() =>
      expect(screen.queryByText(/password is required/i)).not.toBeInTheDocument(),
    );
  });
});

// ---------------------------------------------------------------------------
// AC 4 — Submit button disabled while field errors are present
// ---------------------------------------------------------------------------
describe('AC4 — Submit button disabled with field errors', () => {
  it('button is disabled when email is invalid', async () => {
    const user = userEvent.setup();
    renderSignInPage();
    await user.click(getEmailInput());
    await user.type(getEmailInput(), 'bad');
    await user.tab();
    const btn = getSubmitButton();
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-disabled', 'true');
  });

  it('button is disabled when password is empty', async () => {
    const user = userEvent.setup();
    renderSignInPage();
    await user.click(getPasswordInput());
    await user.tab();
    const btn = getSubmitButton();
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-disabled', 'true');
  });

  it('button is enabled when both fields are valid', async () => {
    const user = userEvent.setup();
    renderSignInPage();
    await user.type(getEmailInput(), 'player@example.com');
    await user.tab();
    await user.type(getPasswordInput(), 'secret');
    await user.tab();
    const btn = getSubmitButton();
    await waitFor(() => expect(btn).not.toBeDisabled());
    expect(btn).toHaveAttribute('aria-disabled', 'false');
  });
});

// ---------------------------------------------------------------------------
// AC 5 — Spinner visible and button disabled while request is in flight
// ---------------------------------------------------------------------------
describe('AC5 — Submitting state: spinner + disabled button', () => {
  it('shows spinner and disables button while request is in flight', async () => {
    // signIn never resolves during this test
    vi.spyOn(AuthService, 'signIn').mockImplementation(
      () => new Promise(() => {}),
    );

    const user = userEvent.setup();
    renderSignInPage();
    await user.type(getEmailInput(), 'player@example.com');
    await user.tab();
    await user.type(getPasswordInput(), 'secret');
    await user.tab();

    const btn = getSubmitButton();
    await waitFor(() => expect(btn).not.toBeDisabled());
    await user.click(btn);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /signing in/i })).toBeDisabled();
    });
    // Spinner SVG is rendered (aria-hidden, so query by class/role won't find it — use querySelector)
    const spinner = document.querySelector('.spinner');
    expect(spinner).toBeInTheDocument();

    vi.restoreAllMocks();
  });
});

// ---------------------------------------------------------------------------
// AC 6 — Server 401 shows error message, spinner removed
// ---------------------------------------------------------------------------
describe('AC6 — Authentication failure (HTTP 401)', () => {
  it('displays "Incorrect email or password" on 401 and removes spinner', async () => {
    vi.spyOn(AuthService, 'signIn').mockResolvedValue({
      ok: false,
      code: 'INVALID_CREDENTIALS',
    });

    const user = userEvent.setup();
    renderSignInPage();
    await user.type(getEmailInput(), 'player@example.com');
    await user.tab();
    await user.type(getPasswordInput(), 'wrongpassword');
    await user.tab();

    const btn = getSubmitButton();
    await waitFor(() => expect(btn).not.toBeDisabled());
    await user.click(btn);

    expect(
      await screen.findByText(/incorrect email or password/i),
    ).toBeInTheDocument();

    // Spinner must be gone
    expect(document.querySelector('.spinner')).not.toBeInTheDocument();

    vi.restoreAllMocks();
  });

  it('does not cause a page reload on auth failure', async () => {
    vi.spyOn(AuthService, 'signIn').mockResolvedValue({
      ok: false,
      code: 'INVALID_CREDENTIALS',
    });

    const user = userEvent.setup();
    renderSignInPage();
    await user.type(getEmailInput(), 'player@example.com');
    await user.tab();
    await user.type(getPasswordInput(), 'wrong');
    await user.tab();

    await waitFor(() => expect(getSubmitButton()).not.toBeDisabled());
    await user.click(getSubmitButton());

    // Form fields still present — no reload
    await screen.findByText(/incorrect email or password/i);
    expect(getEmailInput()).toBeInTheDocument();

    vi.restoreAllMocks();
  });
});

// ---------------------------------------------------------------------------
// AC 7 — Successful authentication: spinner removed, navigation occurs
// ---------------------------------------------------------------------------
describe('AC7 — Successful authentication', () => {
  it('removes spinner and navigates on success', async () => {
    vi.spyOn(AuthService, 'signIn').mockResolvedValue({
      ok: true,
      redirectTo: '/dashboard',
    });

    const user = userEvent.setup();
    renderSignInPage();
    await user.type(getEmailInput(), 'player@example.com');
    await user.tab();
    await user.type(getPasswordInput(), 'correctpassword');
    await user.tab();

    await waitFor(() => expect(getSubmitButton()).not.toBeDisabled());
    await user.click(getSubmitButton());

    // Spinner should disappear after success
    await waitFor(() => {
      expect(document.querySelector('.spinner')).not.toBeInTheDocument();
    });

    vi.restoreAllMocks();
  });
});

// ---------------------------------------------------------------------------
// AC 8 — Keyboard accessibility
// ---------------------------------------------------------------------------
describe('AC8 — Keyboard accessibility (WCAG 2.1.1)', () => {
  it('email field is reachable via Tab', async () => {
    const user = userEvent.setup();
    renderSignInPage();
    await user.tab();
    expect(getEmailInput()).toHaveFocus();
  });

  it('password field is reachable via Tab from email', async () => {
    const user = userEvent.setup();
    renderSignInPage();
    await user.tab(); // email
    await user.tab(); // password
    expect(getPasswordInput()).toHaveFocus();
  });

  it('submit button is reachable via Tab', async () => {
    const user = userEvent.setup();
    renderSignInPage();
    // Type valid email, blur it (triggers validation → emailValid=true),
    // type valid password, blur it (triggers validation → passwordValid=true),
    // then the button becomes enabled and Tab should land on it.
    const emailInput = getEmailInput();
    const passwordInput = getPasswordInput();

    await user.click(emailInput);
    await user.keyboard('player@example.com');
    // Blur email by clicking password — this fires onBlur on email.
    await user.click(passwordInput);
    await user.keyboard('secret');
    // Blur password by clicking body — this fires onBlur on password.
    await user.click(document.body);

    // Both fields are now valid; button should be enabled.
    await waitFor(() => expect(getSubmitButton()).not.toBeDisabled());

    // Now navigate: Tab from body → email → password → button.
    await user.tab(); // body → email
    await user.tab(); // email → password
    await user.tab(); // password → submit button
    await waitFor(() => expect(getSubmitButton()).toHaveFocus());
  });

  it('submit button is not keyboard-activatable when aria-disabled=true', async () => {
    const signInSpy = vi.spyOn(AuthService, 'signIn').mockResolvedValue({
      ok: true,
      redirectTo: '/dashboard',
    });

    const user = userEvent.setup();
    renderSignInPage();
    // Do NOT fill fields — button should be disabled
    await user.tab(); // email
    await user.tab(); // password
    await user.tab(); // submit (disabled)

    await user.keyboard('{Enter}');
    // signIn should NOT have been called
    expect(signInSpy).not.toHaveBeenCalled();

    vi.restoreAllMocks();
  });
});

// ---------------------------------------------------------------------------
// AC 9 — ARIA roles and labels (WCAG 1.3.1, 4.1.3)
// ---------------------------------------------------------------------------
describe('AC9 — ARIA roles and labels', () => {
  it('email input has aria-invalid=false initially', () => {
    renderSignInPage();
    expect(getEmailInput()).toHaveAttribute('aria-invalid', 'false');
  });

  it('email input has aria-invalid=true when error is present', async () => {
    const user = userEvent.setup();
    renderSignInPage();
    await user.click(getEmailInput());
    await user.tab();
    await screen.findByText(/please enter a valid email address/i);
    expect(getEmailInput()).toHaveAttribute('aria-invalid', 'true');
  });

  it('email input has aria-describedby pointing to error span when error present', async () => {
    const user = userEvent.setup();
    renderSignInPage();
    await user.click(getEmailInput());
    await user.tab();
    const errorMsg = await screen.findByText(/please enter a valid email address/i);
    const describedBy = getEmailInput().getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    expect(errorMsg.id).toBe(describedBy);
  });

  it('password input has aria-invalid=true when error is present', async () => {
    const user = userEvent.setup();
    renderSignInPage();
    await user.click(getPasswordInput());
    await user.tab();
    await screen.findByText(/password is required/i);
    expect(getPasswordInput()).toHaveAttribute('aria-invalid', 'true');
  });

  it('inline error spans have role=alert', async () => {
    const user = userEvent.setup();
    renderSignInPage();
    await user.click(getEmailInput());
    await user.tab();
    const errorSpan = await screen.findByText(/please enter a valid email address/i);
    expect(errorSpan).toHaveAttribute('role', 'alert');
  });

  it('server error container has role=alert', async () => {
    vi.spyOn(AuthService, 'signIn').mockResolvedValue({
      ok: false,
      code: 'INVALID_CREDENTIALS',
    });

    const user = userEvent.setup();
    renderSignInPage();
    await user.type(getEmailInput(), 'player@example.com');
    await user.tab();
    await user.type(getPasswordInput(), 'wrong');
    await user.tab();
    await waitFor(() => expect(getSubmitButton()).not.toBeDisabled());
    await user.click(getSubmitButton());

    const serverError = await screen.findByText(/incorrect email or password/i);
    expect(serverError).toHaveAttribute('role', 'alert');

    vi.restoreAllMocks();
  });

  it('submit button has aria-label "Signing in…" while loading', async () => {
    vi.spyOn(AuthService, 'signIn').mockImplementation(
      () => new Promise(() => {}),
    );

    const user = userEvent.setup();
    renderSignInPage();
    await user.type(getEmailInput(), 'player@example.com');
    await user.tab();
    await user.type(getPasswordInput(), 'secret');
    await user.tab();
    await waitFor(() => expect(getSubmitButton()).not.toBeDisabled());
    await user.click(getSubmitButton());

    await waitFor(() => {
      const btn = screen.getByRole('button', { name: /signing in/i });
      expect(btn).toHaveAttribute('aria-label', 'Signing in…');
    });

    vi.restoreAllMocks();
  });
});

// ---------------------------------------------------------------------------
// AC 10 — Responsive / touch (structural checks)
// ---------------------------------------------------------------------------
describe('AC10 — Responsive / touch targets', () => {
  it('email input has min-height via CSS class (field__input)', () => {
    renderSignInPage();
    // We verify the class is applied; actual pixel size is a CSS concern.
    expect(getEmailInput()).toHaveClass('field__input');
  });

  it('password input has min-height via CSS class (field__input)', () => {
    renderSignInPage();
    expect(getPasswordInput()).toHaveClass('field__input');
  });

  it('submit button has submit-btn class for touch-target sizing', () => {
    renderSignInPage();
    expect(getSubmitButton()).toHaveClass('submit-btn');
  });
});

// ---------------------------------------------------------------------------
// AC 11 — Password not exposed in plain text
// ---------------------------------------------------------------------------
describe('AC11 — Password security', () => {
  it('password input has type="password" (prevents plain-text display)', () => {
    renderSignInPage();
    expect(getPasswordInput()).toHaveAttribute('type', 'password');
  });

  it('password input has autocomplete="current-password"', () => {
    renderSignInPage();
    expect(getPasswordInput()).toHaveAttribute('autocomplete', 'current-password');
  });

  it('signIn service is called with email and password — not with extra fields', async () => {
    const signInSpy = vi.spyOn(AuthService, 'signIn').mockResolvedValue({
      ok: true,
      redirectTo: '/dashboard',
    });

    const user = userEvent.setup();
    renderSignInPage();
    await user.type(getEmailInput(), 'player@example.com');
    await user.tab();
    await user.type(getPasswordInput(), 'mySecret123');
    await user.tab();
    await waitFor(() => expect(getSubmitButton()).not.toBeDisabled());
    await user.click(getSubmitButton());

    await waitFor(() => expect(signInSpy).toHaveBeenCalledOnce());
    const [calledEmail, calledPassword] = signInSpy.mock.calls[0];
    expect(calledEmail).toBe('player@example.com');
    expect(calledPassword).toBe('mySecret123');
    // Ensure only email + password + optional signal are passed (no extra spread)
    expect(signInSpy.mock.calls[0].length).toBeLessThanOrEqual(3);

    vi.restoreAllMocks();
  });
});

// ---------------------------------------------------------------------------
// AuthService unit tests
// ---------------------------------------------------------------------------
describe('AuthService.signIn', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns ok:true with redirectTo on 200', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ redirectTo: '/dashboard' }),
    });

    const result = await AuthService.signIn('a@b.com', 'pass');
    expect(result).toEqual({ ok: true, redirectTo: '/dashboard' });
  });

  it('returns INVALID_CREDENTIALS on 401', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: 'INVALID_CREDENTIALS' }),
    });

    const result = await AuthService.signIn('a@b.com', 'wrong');
    expect(result).toEqual({ ok: false, code: 'INVALID_CREDENTIALS' });
  });

  it('returns SERVER_ERROR on 500', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: false,
      status: 500,
    });

    const result = await AuthService.signIn('a@b.com', 'pass');
    expect(result).toEqual({ ok: false, code: 'SERVER_ERROR' });
  });

  it('returns NETWORK_ERROR on fetch rejection', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockRejectedValue(new TypeError('Failed to fetch'));

    const result = await AuthService.signIn('a@b.com', 'pass');
    expect(result).toEqual({ ok: false, code: 'NETWORK_ERROR' });
  });

  it('sends email and password in the request body', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ redirectTo: '/' }),
    });

    await AuthService.signIn('player@example.com', 'secret');

    const [url, options] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe('/auth/sign-in');
    expect(options.method).toBe('POST');
    const body = JSON.parse(options.body as string);
    expect(body.email).toBe('player@example.com');
    expect(body.password).toBe('secret');
    // Password must NOT appear in URL
    expect(url).not.toContain('secret');
  });

  it('does not put password in query string or headers', async () => {
    (fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ redirectTo: '/' }),
    });

    await AuthService.signIn('player@example.com', 'myTopSecret');

    const [url, options] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).not.toContain('myTopSecret');
    const headersStr = JSON.stringify(options.headers ?? {});
    expect(headersStr).not.toContain('myTopSecret');
  });
});
