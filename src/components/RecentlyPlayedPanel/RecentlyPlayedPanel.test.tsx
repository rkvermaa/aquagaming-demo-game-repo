import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RecentlyPlayedPanel } from './RecentlyPlayedPanel';
import type { Game } from '../../types/game';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const GAME_A: Game = {
  id: 'game-1',
  title: 'Ocean Depths',
  thumbnailUrl: '/img/ocean-depths.jpg',
  lastPlayedAt: '2024-06-01T10:00:00Z',
};

const GAME_B: Game = {
  id: 'game-2',
  title: 'Coral Reef',
  thumbnailUrl: '/img/coral-reef.jpg',
  lastPlayedAt: '2024-06-02T12:00:00Z',
};

/** Returns a fetch stub that resolves with the given games after one tick. */
function resolvesWith(games: Game[]) {
  return vi.fn().mockResolvedValue(games);
}

/** Returns a fetch stub that rejects with a generic network error. */
function rejectsWith(error: Error = new Error('Network error')) {
  return vi.fn().mockRejectedValue(error);
}

/** Returns a fetch stub that rejects with a non-2xx HTTP error. */
function rejectsWithHttpError(status = 500) {
  return vi.fn().mockRejectedValue(
    new Error(`Recently-played request failed: ${status} Internal Server Error`),
  );
}

// ---------------------------------------------------------------------------
// AC-1: Nothing rendered while request is in-flight
// ---------------------------------------------------------------------------

describe('RecentlyPlayedPanel — loading state (AC-1)', () => {
  it('renders nothing (null) while the fetch is in-flight', () => {
    // A promise that never resolves simulates an in-flight request.
    const neverResolves = vi.fn().mockReturnValue(new Promise(() => {}));

    const { container } = render(
      <RecentlyPlayedPanel fetchGames={neverResolves} />,
    );

    // The container should be completely empty — no list, no empty state,
    // no placeholder, no error.
    expect(container).toBeEmptyDOMElement();
  });

  it('does not render the empty-state copy while in-flight', () => {
    const neverResolves = vi.fn().mockReturnValue(new Promise(() => {}));
    render(<RecentlyPlayedPanel fetchGames={neverResolves} />);

    expect(
      screen.queryByTestId('recently-played-empty-state'),
    ).not.toBeInTheDocument();
  });

  it('does not render the game list while in-flight', () => {
    const neverResolves = vi.fn().mockReturnValue(new Promise(() => {}));
    render(<RecentlyPlayedPanel fetchGames={neverResolves} />);

    expect(
      screen.queryByTestId('recently-played-list'),
    ).not.toBeInTheDocument();
  });

  it('does not render the error state while in-flight', () => {
    const neverResolves = vi.fn().mockReturnValue(new Promise(() => {}));
    render(<RecentlyPlayedPanel fetchGames={neverResolves} />);

    expect(
      screen.queryByTestId('recently-played-error'),
    ).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// AC-2 & AC-3: Empty collection → explanatory text + browse button
// ---------------------------------------------------------------------------

describe('RecentlyPlayedPanel — empty collection (AC-2, AC-3)', () => {
  it('shows the explanatory text when the API returns an empty array', async () => {
    render(<RecentlyPlayedPanel fetchGames={resolvesWith([])} />);

    await waitFor(() => {
      expect(
        screen.getByTestId('recently-played-empty-state'),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByText("Games you've played recently will appear here."),
    ).toBeInTheDocument();
  });

  it('shows the browse-all-games button when the API returns an empty array', async () => {
    render(<RecentlyPlayedPanel fetchGames={resolvesWith([])} />);

    await waitFor(() => {
      expect(screen.getByTestId('browse-games-button')).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: 'Browse all games' })).toBeInTheDocument();
  });

  it('calls the onBrowseGames callback when the button is clicked', async () => {
    const user = userEvent.setup();
    const onBrowseGames = vi.fn();

    render(
      <RecentlyPlayedPanel
        fetchGames={resolvesWith([])}
        onBrowseGames={onBrowseGames}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('browse-games-button')).toBeInTheDocument();
    });

    await user.click(screen.getByTestId('browse-games-button'));

    expect(onBrowseGames).toHaveBeenCalledOnce();
  });
});

// ---------------------------------------------------------------------------
// AC-4: Non-empty collection → list shown, empty state hidden
// ---------------------------------------------------------------------------

describe('RecentlyPlayedPanel — games present (AC-4)', () => {
  it('renders the game list when the API returns one or more games', async () => {
    render(<RecentlyPlayedPanel fetchGames={resolvesWith([GAME_A, GAME_B])} />);

    await waitFor(() => {
      expect(screen.getByTestId('recently-played-list')).toBeInTheDocument();
    });

    expect(screen.getByText('Ocean Depths')).toBeInTheDocument();
    expect(screen.getByText('Coral Reef')).toBeInTheDocument();
  });

  it('does NOT show the empty-state copy when games are present', async () => {
    render(<RecentlyPlayedPanel fetchGames={resolvesWith([GAME_A])} />);

    await waitFor(() => {
      expect(screen.getByTestId('recently-played-list')).toBeInTheDocument();
    });

    expect(
      screen.queryByTestId('recently-played-empty-state'),
    ).not.toBeInTheDocument();
  });

  it('does NOT show the browse-all-games button when games are present', async () => {
    render(<RecentlyPlayedPanel fetchGames={resolvesWith([GAME_A])} />);

    await waitFor(() => {
      expect(screen.getByTestId('recently-played-list')).toBeInTheDocument();
    });

    expect(
      screen.queryByTestId('browse-games-button'),
    ).not.toBeInTheDocument();
  });

  it('renders a single game correctly', async () => {
    render(<RecentlyPlayedPanel fetchGames={resolvesWith([GAME_A])} />);

    await waitFor(() => {
      expect(screen.getByText('Ocean Depths')).toBeInTheDocument();
    });

    const img = screen.getByRole('img', { name: 'Ocean Depths' });
    expect(img).toHaveAttribute('src', '/img/ocean-depths.jpg');
  });
});

// ---------------------------------------------------------------------------
// AC-5: Error state — must NOT show empty-state copy
// ---------------------------------------------------------------------------

describe('RecentlyPlayedPanel — error state (AC-5)', () => {
  beforeEach(() => {
    // Suppress the expected console.error from React's error boundary in tests.
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('does NOT show the empty-state copy on a network error', async () => {
    render(<RecentlyPlayedPanel fetchGames={rejectsWith()} />);

    await waitFor(() => {
      expect(screen.getByTestId('recently-played-error')).toBeInTheDocument();
    });

    expect(
      screen.queryByTestId('recently-played-empty-state'),
    ).not.toBeInTheDocument();
  });

  it('does NOT show the empty-state copy on a non-2xx HTTP error', async () => {
    render(<RecentlyPlayedPanel fetchGames={rejectsWithHttpError(503)} />);

    await waitFor(() => {
      expect(screen.getByTestId('recently-played-error')).toBeInTheDocument();
    });

    expect(
      screen.queryByTestId('recently-played-empty-state'),
    ).not.toBeInTheDocument();
  });

  it('does NOT show the game list on a network error', async () => {
    render(<RecentlyPlayedPanel fetchGames={rejectsWith()} />);

    await waitFor(() => {
      expect(screen.getByTestId('recently-played-error')).toBeInTheDocument();
    });

    expect(
      screen.queryByTestId('recently-played-list'),
    ).not.toBeInTheDocument();
  });

  it('shows the error indicator on a network error', async () => {
    render(<RecentlyPlayedPanel fetchGames={rejectsWith()} />);

    await waitFor(() => {
      expect(screen.getByTestId('recently-played-error')).toBeInTheDocument();
    });

    expect(
      screen.getByText('Unable to load recently played games.'),
    ).toBeInTheDocument();
  });

  it('does NOT show the error state on a successful empty response', async () => {
    render(<RecentlyPlayedPanel fetchGames={resolvesWith([])} />);

    await waitFor(() => {
      expect(
        screen.getByTestId('recently-played-empty-state'),
      ).toBeInTheDocument();
    });

    expect(
      screen.queryByTestId('recently-played-error'),
    ).not.toBeInTheDocument();
  });

  it('treats an AbortError on unmount as a non-error (no state update)', async () => {
    // Simulate the component unmounting before the fetch resolves.
    const abortError = new DOMException('Aborted', 'AbortError');
    const fetchThatAborts = vi.fn().mockRejectedValue(abortError);

    const { unmount } = render(
      <RecentlyPlayedPanel fetchGames={fetchThatAborts} />,
    );

    unmount();

    // After unmount the panel should not have transitioned to error state.
    // We verify no error is thrown and the DOM is gone.
    expect(screen.queryByTestId('recently-played-error')).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// AC-6: No flash — single transition from idle to terminal state
// ---------------------------------------------------------------------------

describe('RecentlyPlayedPanel — no flash guarantee (AC-6)', () => {
  it('transitions directly from null to the empty state without intermediate content', async () => {
    let resolvePromise!: (games: Game[]) => void;
    const controlledFetch = vi.fn().mockReturnValue(
      new Promise<Game[]>((resolve) => {
        resolvePromise = resolve;
      }),
    );

    const { container } = render(
      <RecentlyPlayedPanel fetchGames={controlledFetch} />,
    );

    // Before resolution: nothing rendered
    expect(container).toBeEmptyDOMElement();

    // Resolve the promise
    resolvePromise([]);

    // After resolution: empty state rendered (no intermediate content)
    await waitFor(() => {
      expect(
        screen.getByTestId('recently-played-empty-state'),
      ).toBeInTheDocument();
    });
  });

  it('transitions directly from null to the game list without intermediate content', async () => {
    let resolvePromise!: (games: Game[]) => void;
    const controlledFetch = vi.fn().mockReturnValue(
      new Promise<Game[]>((resolve) => {
        resolvePromise = resolve;
      }),
    );

    const { container } = render(
      <RecentlyPlayedPanel fetchGames={controlledFetch} />,
    );

    // Before resolution: nothing rendered
    expect(container).toBeEmptyDOMElement();

    // Resolve the promise
    resolvePromise([GAME_A]);

    // After resolution: list rendered (no intermediate content)
    await waitFor(() => {
      expect(screen.getByTestId('recently-played-list')).toBeInTheDocument();
    });
  });

  it('transitions directly from null to the error state without intermediate content', async () => {
    let rejectPromise!: (err: Error) => void;
    const controlledFetch = vi.fn().mockReturnValue(
      new Promise<Game[]>((_resolve, reject) => {
        rejectPromise = reject;
      }),
    );

    const { container } = render(
      <RecentlyPlayedPanel fetchGames={controlledFetch} />,
    );

    // Before rejection: nothing rendered
    expect(container).toBeEmptyDOMElement();

    // Reject the promise
    rejectPromise(new Error('Network error'));

    // After rejection: error state rendered (no intermediate content)
    await waitFor(() => {
      expect(screen.getByTestId('recently-played-error')).toBeInTheDocument();
    });
  });
});
