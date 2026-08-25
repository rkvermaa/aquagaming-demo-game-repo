import { useEffect, useReducer } from 'react';
import type { Game } from '../../types/game';
import { fetchRecentlyPlayed } from '../../api/recentlyPlayed';
import { t } from '../../i18n/strings';
import { ROUTES } from '../../routes/constants';
import { RecentlyPlayedList } from './RecentlyPlayedList';
import { RecentlyPlayedEmptyState } from './RecentlyPlayedEmptyState';
import { RecentlyPlayedError } from './RecentlyPlayedError';

// ---------------------------------------------------------------------------
// State machine
// ---------------------------------------------------------------------------

/**
 * Three mutually exclusive render states (architecture plan §3.1).
 *
 *   idle   → nothing is painted (no flash guarantee)
 *   success → either the list or the empty state, depending on games.length
 *   error   → error indicator; NEVER the empty-state copy
 *
 * All terminal states (success / error) are reached via a single state update
 * after the fetch settles, so there is no intermediate content to replace
 * within a single paint cycle.
 */
type Status = 'idle' | 'success' | 'error';

interface PanelState {
  status: Status;
  games: Game[];
}

type PanelAction =
  | { type: 'FETCH_SUCCESS'; games: Game[] }
  | { type: 'FETCH_ERROR' };

function panelReducer(_state: PanelState, action: PanelAction): PanelState {
  switch (action.type) {
    case 'FETCH_SUCCESS':
      return { status: 'success', games: action.games };
    case 'FETCH_ERROR':
      return { status: 'error', games: [] };
  }
}

const initialState: PanelState = { status: 'idle', games: [] };

// ---------------------------------------------------------------------------
// Container
// ---------------------------------------------------------------------------

interface RecentlyPlayedPanelProps {
  /**
   * Injected fetch function — defaults to the real API client.
   * Accepting it as a prop makes the component trivially testable without
   * patching globals.
   */
  fetchGames?: (signal?: AbortSignal) => Promise<Game[]>;
  /**
   * Navigation callback injected by the parent (e.g. the lobby page).
   * Defaults to a simple window.location assignment so the component works
   * standalone; replace with the router's navigate() in the real app shell.
   */
  onBrowseGames?: () => void;
}

/**
 * Container component — owns the fetch lifecycle and the render-state guard.
 *
 * Render-state guard (architecture plan §4.3):
 *   idle    → return null          (no flash)
 *   success + games.length > 0  → <RecentlyPlayedList>
 *   success + games.length === 0 → <RecentlyPlayedEmptyState>
 *   error   → <RecentlyPlayedError>  (never <RecentlyPlayedEmptyState>)
 */
export function RecentlyPlayedPanel({
  fetchGames = fetchRecentlyPlayed,
  onBrowseGames = () => {
    window.location.href = ROUTES.GAME_LIST;
  },
}: RecentlyPlayedPanelProps) {
  const [state, dispatch] = useReducer(panelReducer, initialState);

  useEffect(() => {
    // AbortController cancels the in-flight request if the component unmounts
    // before the fetch resolves, preventing a state update on an unmounted
    // component (architecture plan §6, Risk 2).
    const controller = new AbortController();

    fetchGames(controller.signal).then(
      (games) => {
        dispatch({ type: 'FETCH_SUCCESS', games });
      },
      (err: unknown) => {
        // Suppress the AbortError that fires on unmount — it is not a real
        // failure and must not flip the panel into the error state.
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        dispatch({ type: 'FETCH_ERROR' });
      },
    );

    return () => {
      controller.abort();
    };
  }, [fetchGames]);

  // ── Render-state guard ──────────────────────────────────────────────────

  if (state.status === 'idle') {
    // Nothing is painted while the request is in-flight.
    // This is the architectural guarantee against flash / layout shift.
    return null;
  }

  if (state.status === 'error') {
    // Error state — visually distinct from the empty state.
    // onRetry is not wired in this story; the prop is reserved for SDP-10.
    return <RecentlyPlayedError />;
  }

  // status === 'success'
  if (state.games.length > 0) {
    return <RecentlyPlayedList games={state.games} />;
  }

  return (
    <RecentlyPlayedEmptyState
      explanatoryText={t('lobby.recentlyPlayed.emptyState.description')}
      browseButtonLabel={t('lobby.recentlyPlayed.emptyState.browseButton')}
      onBrowseGames={onBrowseGames}
    />
  );
}
