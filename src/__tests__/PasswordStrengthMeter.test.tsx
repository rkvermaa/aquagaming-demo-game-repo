/**
 * Component tests for PasswordStrengthMeter
 *
 * Covers:
 *  - Renders nothing on empty string
 *  - Renders correct label and hint for each of the four levels
 *  - Correct CSS class applied per level
 *  - ARIA live region text updates when level changes
 *  - ARIA live region text does NOT update on same-level keystrokes (anti-chatter)
 *  - aria-hidden on decorative elements
 */

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PasswordStrengthMeter } from '../PasswordStrengthMeter';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function renderMeter(value: string) {
  return render(<PasswordStrengthMeter value={value} />);
}

// ---------------------------------------------------------------------------
// Hidden when empty
// ---------------------------------------------------------------------------

describe('PasswordStrengthMeter — empty value', () => {
  it('renders nothing when value is empty string', () => {
    const { container } = renderMeter('');
    expect(container.firstChild).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Renders for each level
// ---------------------------------------------------------------------------

describe('PasswordStrengthMeter — weak', () => {
  it('shows "Weak" label for a weak password', () => {
    renderMeter('abc');
    expect(screen.getByTestId('meter-label')).toHaveTextContent('Weak');
  });

  it('applies meter-label--weak CSS class', () => {
    renderMeter('abc');
    expect(screen.getByTestId('meter-label')).toHaveClass('meter-label--weak');
  });

  it('applies meter-bar--weak CSS class to the bar', () => {
    renderMeter('abc');
    const bar = document.querySelector('.meter-bar');
    expect(bar).toHaveClass('meter-bar--weak');
  });

  it('shows a non-empty hint', () => {
    renderMeter('abc');
    const hint = screen.getByTestId('meter-hint');
    expect(hint.textContent?.length).toBeGreaterThan(0);
  });
});

describe('PasswordStrengthMeter — fair', () => {
  it('shows "Fair" label for a fair password', () => {
    renderMeter('abcABC'); // 6 chars, 2 classes
    expect(screen.getByTestId('meter-label')).toHaveTextContent('Fair');
  });

  it('applies meter-label--fair CSS class', () => {
    renderMeter('abcABC');
    expect(screen.getByTestId('meter-label')).toHaveClass('meter-label--fair');
  });

  it('applies meter-bar--fair CSS class to the bar', () => {
    renderMeter('abcABC');
    const bar = document.querySelector('.meter-bar');
    expect(bar).toHaveClass('meter-bar--fair');
  });
});

describe('PasswordStrengthMeter — good', () => {
  it('shows "Good" label for a good password', () => {
    renderMeter('abcABC12'); // 8 chars, 3 classes
    expect(screen.getByTestId('meter-label')).toHaveTextContent('Good');
  });

  it('applies meter-label--good CSS class', () => {
    renderMeter('abcABC12');
    expect(screen.getByTestId('meter-label')).toHaveClass('meter-label--good');
  });

  it('applies meter-bar--good CSS class to the bar', () => {
    renderMeter('abcABC12');
    const bar = document.querySelector('.meter-bar');
    expect(bar).toHaveClass('meter-bar--good');
  });
});

describe('PasswordStrengthMeter — strong', () => {
  it('shows "Strong" label for a strong password', () => {
    renderMeter('abcABC12!@#$'); // 12 chars, 4 classes
    expect(screen.getByTestId('meter-label')).toHaveTextContent('Strong');
  });

  it('applies meter-label--strong CSS class', () => {
    renderMeter('abcABC12!@#$');
    expect(screen.getByTestId('meter-label')).toHaveClass('meter-label--strong');
  });

  it('applies meter-bar--strong CSS class to the bar', () => {
    renderMeter('abcABC12!@#$');
    const bar = document.querySelector('.meter-bar');
    expect(bar).toHaveClass('meter-bar--strong');
  });

  it('shows a completion message for strong', () => {
    renderMeter('abcABC12!@#$');
    const hint = screen.getByTestId('meter-hint');
    expect(hint.textContent).toContain('Great');
  });
});

// ---------------------------------------------------------------------------
// ARIA live region
// ---------------------------------------------------------------------------

describe('PasswordStrengthMeter — ARIA live region', () => {
  it('live region has role="status" and aria-live="polite"', () => {
    renderMeter('abc');
    const region = screen.getByTestId('meter-announcement');
    expect(region).toHaveAttribute('role', 'status');
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveAttribute('aria-atomic', 'true');
  });

  it('live region contains level label and hint on first render', () => {
    renderMeter('abc');
    const region = screen.getByTestId('meter-announcement');
    expect(region.textContent).toContain('Weak');
    expect(region.textContent?.length).toBeGreaterThan(0);
  });

  it('live region updates when level changes (weak → fair)', () => {
    const { rerender } = renderMeter('abc'); // weak
    rerender(<PasswordStrengthMeter value="abcABC" />); // fair
    const region = screen.getByTestId('meter-announcement');
    expect(region.textContent).toContain('Fair');
  });

  it('live region does NOT update on same-level keystrokes (anti-chatter)', () => {
    // Both 'abc' and 'abcd' are weak — announcement should not change
    const { rerender } = renderMeter('abc'); // weak
    const regionBefore = screen.getByTestId('meter-announcement').textContent;
    rerender(<PasswordStrengthMeter value="abcd" />); // still weak
    const regionAfter = screen.getByTestId('meter-announcement').textContent;
    expect(regionAfter).toBe(regionBefore);
  });

  it('live region text is cleared when value becomes empty (component unmounts/remounts)', () => {
    // When value is empty the component returns null, so the live region is
    // not in the DOM. On next non-empty render it announces fresh.
    const { rerender } = renderMeter('abc');
    rerender(<PasswordStrengthMeter value="" />);
    // Component renders null — no live region in DOM
    expect(screen.queryByTestId('meter-announcement')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// aria-hidden on decorative elements
// ---------------------------------------------------------------------------

describe('PasswordStrengthMeter — aria-hidden on decorative elements', () => {
  it('bar track is aria-hidden', () => {
    renderMeter('abc');
    const track = document.querySelector('.meter-bar-track');
    expect(track?.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('visible label is aria-hidden', () => {
    renderMeter('abc');
    const label = screen.getByTestId('meter-label');
    expect(label).toHaveAttribute('aria-hidden', 'true');
  });

  it('visible hint is aria-hidden', () => {
    renderMeter('abc');
    const hint = screen.getByTestId('meter-hint');
    expect(hint).toHaveAttribute('aria-hidden', 'true');
  });
});

// ---------------------------------------------------------------------------
// Meter is present in DOM after first character
// ---------------------------------------------------------------------------

describe('PasswordStrengthMeter — appears after first character', () => {
  it('is absent when value is empty', () => {
    renderMeter('');
    expect(screen.queryByTestId('password-strength-meter')).toBeNull();
  });

  it('is present after first character typed', () => {
    renderMeter('a');
    expect(screen.getByTestId('password-strength-meter')).toBeInTheDocument();
  });
});
