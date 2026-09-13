/**
 * LoginPage integration tests — SDP-10
 *
 * Verifies:
 *  - Page heading reads exactly 'User Login'
 *  - Redirects to /dashboard on successful sign-in
 *  - Persists the session token on successful sign-in
 *  - Navigates to /forgot-password when Forgot Password? is clicked
 *
 * Uses injectable props (authService, sessionManager) to avoid module-level
 * mocking complications with ES modules.
 */

import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import LoginPage from '../pages/LoginPage.jsx';

function buildMockAuthService(result) {
  return { signIn: vi.fn().mockResolvedValue(result) };
}

function buildMockSessionManager() {
  return { persist: vi.fn(), getToken: vi.fn(), clearSession: vi.fn() };
}

function renderLoginPage({ authService, sessionManager } = {}) {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route
          path="/login"
          element={
            <LoginPage
              authService={authService}
              sessionManager={sessionManager}
            />
          }
        />
        <Route path="/dashboard" element={<div>Dashboard</div>} />
        <Route path="/forgot-password" element={<div>ForgotPassword</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('LoginPage', () => {
  it('renders the heading "User Login"', () => {
    renderLoginPage({
      authService: buildMockAuthService({ success: false }),
      sessionManager: buildMockSessionManager(),
    });
    expect(screen.getByRole('heading', { name: 'User Login' })).toBeInTheDocument();
  });

  it('redirects to /dashboard after successful sign-in', async () => {
    const authService = buildMockAuthService({ success: true, token: 'tok' });
    const sessionManager = buildMockSessionManager();
    renderLoginPage({ authService, sessionManager });

    await userEvent.type(screen.getByPlaceholderText('Email ID'), 'player@example.com');
    await userEvent.type(screen.getByPlaceholderText('Password'), 'correctpw');
    await userEvent.click(screen.getByRole('button', { name: /LOGIN/i }));

    await waitFor(() => {
      expect(screen.getByText('Dashboard')).toBeInTheDocument();
    });
  });

  it('persists the session token on successful sign-in', async () => {
    const authService = buildMockAuthService({ success: true, token: 'tok_persist' });
    const sessionManager = buildMockSessionManager();
    renderLoginPage({ authService, sessionManager });

    await userEvent.type(screen.getByPlaceholderText('Email ID'), 'player@example.com');
    await userEvent.type(screen.getByPlaceholderText('Password'), 'correctpw');
    await userEvent.click(screen.getByRole('button', { name: /LOGIN/i }));

    await waitFor(() => {
      expect(sessionManager.persist).toHaveBeenCalledWith('tok_persist', true);
    });
  });

  it('navigates to /forgot-password when Forgot Password? is clicked', async () => {
    renderLoginPage({
      authService: buildMockAuthService({ success: false }),
      sessionManager: buildMockSessionManager(),
    });
    await userEvent.click(screen.getByRole('button', { name: 'Forgot Password?' }));
    await waitFor(() => {
      expect(screen.getByText('ForgotPassword')).toBeInTheDocument();
    });
  });
});
