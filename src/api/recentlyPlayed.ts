import type { Game, RecentlyPlayedApiResponse } from '../types/game';

/**
 * Fetches the player's recently-played games from the API.
 *
 * Contract (architecture plan §4.1):
 *   - 2xx + non-empty games array  → resolves with the array
 *   - 2xx + empty / null games     → resolves with []
 *   - non-2xx or network failure   → rejects (caller sets status = 'error')
 *
 * @param signal - AbortSignal from an AbortController so the caller can
 *                 cancel the request on unmount (Risk 2 mitigation).
 */
export async function fetchRecentlyPlayed(signal?: AbortSignal): Promise<Game[]> {
  const response = await fetch('/api/recently-played', { signal });

  if (!response.ok) {
    throw new Error(
      `Recently-played request failed: ${response.status} ${response.statusText}`,
    );
  }

  const data: RecentlyPlayedApiResponse = await response.json();

  // Defensive normalisation — treat null/undefined games as confirmed empty
  // (architecture plan §6, Risk 4).
  return Array.isArray(data.games) ? data.games : [];
}
