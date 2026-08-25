/**
 * Integration tests for SignUpForm
 *
 * Covers:
 *  - Form submits successfully with a weak password (meter does not block)
 *  - Form submits successfully with a strong password
 *  - Meter appears/disappears correctly as password is typed
 *  - Tab order is unaffected by meter presence (meter is not focusable)
 *  - Meter updates on every keystroke (synchronous, < 100 ms)
 */

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SignUpForm } from '../SignUpForm';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function renderForm(onSubmit?: (data: { email: string; password: string }) => void) {
  return render(<SignUpForm onSubmit={onSubmit} />);
}

// ---------------------------------------------------------------------------
// Submission — meter must never block
// ---------------------------------------------------------------------------

describe('SignUpForm — submission is never blocked by meter', () => {
  it('submits successfully with a weak password', async () => {
    const onSubmit = vi.fn();
    renderForm(onSubmit);

    await userEvent.type(screen.getByTestId('email-input'), 'player@example.com');
    await userEvent.type(screen.getByTestId('password-input'), 'abc'); // weak

    // Meter should show Weak
    expect(screen.getByTestId('meter-label')).toHaveTextContent('Weak');

    await userEvent.click(screen.getByTestId('submit-button'));

    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onSubmit).toHaveBeenCalledWith({
      email: 'player@example.com',
      password: 'abc',
    });
  });

  it('submits successfully with a strong password', async () => {
    const onSubmit = vi.fn();
    renderForm(onSubmit);

    await userEvent.type(screen.getByTestId('email-input'), 'player@example.com');
    await userEvent.type(screen.getByTestId('password-input'), 'abcABC12!@#$'); // strong

    expect(screen.getByTestId('meter-label')).toHaveTextContent('Strong');

    await userEvent.click(screen.getByTestId('submit-button'));

    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it('shows success message after submission regardless of password strength', async () => {
    renderForm();

    await userEvent.type(screen.getByTestId('password-input'), 'weak');
    await userEvent.click(screen.getByTestId('submit-button'));

    expect(screen.getByTestId('success-message')).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Meter visibility
// ---------------------------------------------------------------------------

describe('SignUpForm — meter visibility', () => {
  it('meter is hidden when password field is empty', () => {
    renderForm();
    expect(screen.queryByTestId('password-strength-meter')).toBeNull();
  });

  it('meter appears after first character is typed', async () => {
    renderForm();
    await userEvent.type(screen.getByTestId('password-input'), 'a');
    expect(screen.getByTestId('password-strength-meter')).toBeInTheDocument();
  });

  it('meter updates as password grows from weak to strong', async () => {
    renderForm();
    const input = screen.getByTestId('password-input');

    // Type a weak password
    await userEvent.type(input, 'abc');
    expect(screen.getByTestId('meter-label')).toHaveTextContent('Weak');

    // Extend to fair
    await userEvent.type(input, 'ABC'); // now 'abcABC' — 6 chars, 2 classes
    expect(screen.getByTestId('meter-label')).toHaveTextContent('Fair');

    // Extend to good
    await userEvent.type(input, '12'); // now 'abcABC12' — 8 chars, 3 classes
    expect(screen.getByTestId('meter-label')).toHaveTextContent('Good');

    // Extend to strong
    await userEvent.type(input, '!@#$'); // now 'abcABC12!@#$' — 12 chars, 4 classes
    expect(screen.getByTestId('meter-label')).toHaveTextContent('Strong');
  });
});

// ---------------------------------------------------------------------------
// Tab order — meter must not insert focusable elements
// ---------------------------------------------------------------------------

describe('SignUpForm — tab order unaffected by meter', () => {
  it('meter container has no tabIndex and is not focusable', async () => {
    renderForm();
    await userEvent.type(screen.getByTestId('password-input'), 'abc');

    const meter = screen.getByTestId('password-strength-meter');
    // The meter div itself should not be focusable
    expect(meter).not.toHaveAttribute('tabindex');

    // No interactive elements inside the meter
    const focusable = meter.querySelectorAll(
      'a, button, input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    expect(focusable.length).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Synchronous update — latency < 100 ms
// ---------------------------------------------------------------------------

describe('SignUpForm — meter updates synchronously on input', () => {
  it('meter label updates within the same event loop tick (synchronous)', () => {
    renderForm();
    const input = screen.getByTestId('password-input');

    // Use fireEvent for synchronous, single-tick update
    fireEvent.change(input, { target: { value: 'abc' } });
    expect(screen.getByTestId('meter-label')).toHaveTextContent('Weak');

    fireEvent.change(input, { target: { value: 'abcABC' } });
    expect(screen.getByTestId('meter-label')).toHaveTextContent('Fair');
  });
});

// ---------------------------------------------------------------------------
// Each level is visually distinct
// ---------------------------------------------------------------------------

describe('SignUpForm — each level is visually distinct', () => {
  const cases: Array<[string, string, string]> = [
    ['abc',          'Weak',   'meter-label--weak'],
    ['abcABC',       'Fair',   'meter-label--fair'],
    ['abcABC12',     'Good',   'meter-label--good'],
    ['abcABC12!@#$', 'Strong', 'meter-label--strong'],
  ];

  cases.forEach(([password, expectedLabel, expectedClass]) => {
    it(`password "${password}" shows label "${expectedLabel}" with class "${expectedClass}"`, () => {
      renderForm();
      fireEvent.change(screen.getByTestId('password-input'), {
        target: { value: password },
      });
      const label = screen.getByTestId('meter-label');
      expect(label).toHaveTextContent(expectedLabel);
      expect(label).toHaveClass(expectedClass);
    });
  });
});
