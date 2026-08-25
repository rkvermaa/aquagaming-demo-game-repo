import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RecentlyPlayedEmptyState } from './RecentlyPlayedEmptyState';
import { RecentlyPlayedList } from './RecentlyPlayedList';
import { RecentlyPlayedError } from './RecentlyPlayedError';
import type { Game } from '../../types/game';

// ---------------------------------------------------------------------------
// RecentlyPlayedEmptyState
// ---------------------------------------------------------------------------

describe('RecentlyPlayedEmptyState', () => {
  it('renders the explanatory text', () => {
    render(
      <RecentlyPlayedEmptyState
        explanatoryText="No games yet."
        browseButtonLabel="Browse all games"
        onBrowseGames={() => {}}
      />,
    );
    expect(screen.getByText('No games yet.')).toBeInTheDocument();
  });

  it('renders the browse button with the injected label', () => {
    render(
      <RecentlyPlayedEmptyState
        explanatoryText="No games yet."
        browseButtonLabel="Browse all games"
        onBrowseGames={() => {}}
      />,
    );
    expect(
      screen.getByRole('button', { name: 'Browse all games' }),
    ).toBeInTheDocument();
  });

  it('calls onBrowseGames when the button is clicked', async () => {
    const user = userEvent.setup();
    const onBrowseGames = vi.fn();

    render(
      <RecentlyPlayedEmptyState
        explanatoryText="No games yet."
        browseButtonLabel="Browse all games"
        onBrowseGames={onBrowseGames}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Browse all games' }));
    expect(onBrowseGames).toHaveBeenCalledOnce();
  });
});

// ---------------------------------------------------------------------------
// RecentlyPlayedList
// ---------------------------------------------------------------------------

describe('RecentlyPlayedList', () => {
  const games: Game[] = [
    {
      id: 'g1',
      title: 'Tide Runner',
      thumbnailUrl: '/img/tide.jpg',
      lastPlayedAt: '2024-07-01T09:00:00Z',
    },
    {
      id: 'g2',
      title: 'Reef Quest',
      thumbnailUrl: '/img/reef.jpg',
      lastPlayedAt: '2024-07-02T10:00:00Z',
    },
  ];

  it('renders all game titles', () => {
    render(<RecentlyPlayedList games={games} />);
    expect(screen.getByText('Tide Runner')).toBeInTheDocument();
    expect(screen.getByText('Reef Quest')).toBeInTheDocument();
  });

  it('renders thumbnails with correct src and alt', () => {
    render(<RecentlyPlayedList games={games} />);
    const tideImg = screen.getByRole('img', { name: 'Tide Runner' });
    expect(tideImg).toHaveAttribute('src', '/img/tide.jpg');
    const reefImg = screen.getByRole('img', { name: 'Reef Quest' });
    expect(reefImg).toHaveAttribute('src', '/img/reef.jpg');
  });

  it('renders a list with accessible label', () => {
    render(<RecentlyPlayedList games={games} />);
    expect(
      screen.getByRole('list', { name: 'Recently played games' }),
    ).toBeInTheDocument();
  });

  it('renders the correct number of list items', () => {
    render(<RecentlyPlayedList games={games} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });
});

// ---------------------------------------------------------------------------
// RecentlyPlayedError
// ---------------------------------------------------------------------------

describe('RecentlyPlayedError', () => {
  it('renders the error message', () => {
    render(<RecentlyPlayedError />);
    expect(
      screen.getByText('Unable to load recently played games.'),
    ).toBeInTheDocument();
  });

  it('has role="alert" for accessibility', () => {
    render(<RecentlyPlayedError />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('does NOT render a retry button when onRetry is not provided', () => {
    render(<RecentlyPlayedError />);
    expect(screen.queryByTestId('retry-button')).not.toBeInTheDocument();
  });

  it('renders a retry button when onRetry is provided', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(<RecentlyPlayedError onRetry={onRetry} />);

    const retryBtn = screen.getByTestId('retry-button');
    expect(retryBtn).toBeInTheDocument();

    await user.click(retryBtn);
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('does NOT render empty-state copy', () => {
    render(<RecentlyPlayedError />);
    expect(
      screen.queryByTestId('recently-played-empty-state'),
    ).not.toBeInTheDocument();
    // Confirm the "no games yet" copy is absent
    expect(
      screen.queryByText(/will appear here/i),
    ).not.toBeInTheDocument();
  });
});
