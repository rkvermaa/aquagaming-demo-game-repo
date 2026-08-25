/**
 * Game model — matches the shape returned by the recently-played API.
 * Extend as the full game catalogue model grows.
 */
export interface Game {
  id: string;
  title: string;
  thumbnailUrl: string;
  /** ISO-8601 timestamp of the last play session */
  lastPlayedAt: string;
}

/**
 * Raw API response shape for the recently-played endpoint.
 * The `games` field may be null/undefined on some edge-case server responses;
 * the container normalises this (see Risk 4 in the architecture plan).
 */
export interface RecentlyPlayedApiResponse {
  games: Game[] | null | undefined;
}
