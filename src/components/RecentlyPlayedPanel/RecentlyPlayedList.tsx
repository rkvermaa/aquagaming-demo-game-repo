import type { Game } from '../../types/game';

interface RecentlyPlayedListProps {
  games: Game[];
}

/**
 * Presentational component — renders the list of recently-played game cards.
 *
 * Rendered only when status === 'success' AND games.length > 0.
 * Receives a guaranteed non-empty array; no empty-state logic lives here.
 */
export function RecentlyPlayedList({ games }: RecentlyPlayedListProps) {
  return (
    <ul
      className="recently-played-list"
      aria-label="Recently played games"
      data-testid="recently-played-list"
    >
      {games.map((game) => (
        <li key={game.id} className="recently-played-list__item">
          <article className="game-card" aria-label={game.title}>
            <img
              src={game.thumbnailUrl}
              alt={game.title}
              className="game-card__thumbnail"
            />
            <span className="game-card__title">{game.title}</span>
          </article>
        </li>
      ))}
    </ul>
  );
}
