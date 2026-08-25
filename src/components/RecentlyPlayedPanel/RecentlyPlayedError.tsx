interface RecentlyPlayedErrorProps {
  /**
   * Optional retry callback — not wired in this story (SDP-9) but accepted
   * here so the prop contract is established for the future retry story.
   */
  onRetry?: () => void;
}

/**
 * Presentational component — error state for the recently-played panel.
 *
 * Rendered only when status === 'error'.
 *
 * Product decision (architecture plan §6, Risk 1): render a minimal inline
 * message that is visually distinct from the empty-state copy so players are
 * not confused by a permanently blank panel after a network failure.
 *
 * This component MUST NEVER render RecentlyPlayedEmptyState copy.
 */
export function RecentlyPlayedError({ onRetry }: RecentlyPlayedErrorProps) {
  return (
    <div
      className="recently-played-error"
      data-testid="recently-played-error"
      role="alert"
    >
      <p className="recently-played-error__message">
        Unable to load recently played games.
      </p>
      {onRetry && (
        <button
          type="button"
          className="recently-played-error__retry"
          onClick={onRetry}
          data-testid="retry-button"
        >
          Try again
        </button>
      )}
    </div>
  );
}
