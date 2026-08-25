interface RecentlyPlayedEmptyStateProps {
  /** Explanatory copy sourced from the i18n layer — never hard-coded here. */
  explanatoryText: string;
  /** Navigation callback injected by the container; component is router-agnostic. */
  onBrowseGames: () => void;
  /** Button label sourced from the i18n layer. */
  browseButtonLabel: string;
}

/**
 * Presentational component — empty state for the recently-played panel.
 *
 * Rendered only when status === 'success' AND games.length === 0.
 * Contains no business logic; all copy and navigation are injected as props.
 *
 * Must NEVER be rendered in the error state (architecture plan §3.4).
 */
export function RecentlyPlayedEmptyState({
  explanatoryText,
  onBrowseGames,
  browseButtonLabel,
}: RecentlyPlayedEmptyStateProps) {
  return (
    <div
      className="recently-played-empty-state"
      data-testid="recently-played-empty-state"
    >
      <p className="recently-played-empty-state__description">{explanatoryText}</p>
      <button
        type="button"
        className="recently-played-empty-state__cta"
        onClick={onBrowseGames}
        data-testid="browse-games-button"
      >
        {browseButtonLabel}
      </button>
    </div>
  );
}
