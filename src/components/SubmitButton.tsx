import { Spinner } from './Spinner';

export interface SubmitButtonProps {
  disabled: boolean;
  isLoading: boolean;
}

/**
 * SubmitButton — renders a <button type="submit"> that:
 *  - Sets both `disabled` attribute AND `aria-disabled="true"` when disabled,
 *    so keyboard activation is prevented AND AT is informed.
 *  - Shows an inline Spinner (aria-hidden) and changes accessible label to
 *    "Signing in…" while loading.
 *  - Minimum 44 × 44 px touch target enforced via CSS.
 */
export function SubmitButton({ disabled, isLoading }: SubmitButtonProps) {
  const isDisabled = disabled || isLoading;

  return (
    <button
      type="submit"
      className={`submit-btn${isLoading ? ' submit-btn--loading' : ''}`}
      disabled={isDisabled}
      aria-disabled={isDisabled ? 'true' : 'false'}
      aria-label={isLoading ? 'Signing in…' : undefined}
    >
      {isLoading && <Spinner />}
      <span className={isLoading ? 'visually-hidden' : undefined}>
        Sign in
      </span>
      {isLoading && (
        <span aria-hidden="true" className="submit-btn__loading-text">
          Signing in…
        </span>
      )}
    </button>
  );
}
