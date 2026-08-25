import { describe, it, expect, vi, afterEach } from 'vitest';
import { fetchRecentlyPlayed } from './recentlyPlayed';
import type { Game } from '../types/game';

const GAME: Game = {
  id: 'g1',
  title: 'Tide Runner',
  thumbnailUrl: '/img/tide-runner.jpg',
  lastPlayedAt: '2024-07-01T09:00:00Z',
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('fetchRecentlyPlayed', () => {
  it('resolves with the games array on a 2xx response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ games: [GAME] }),
      }),
    );

    const result = await fetchRecentlyPlayed();
    expect(result).toEqual([GAME]);
  });

  it('resolves with [] when the API returns an empty games array (2xx)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ games: [] }),
      }),
    );

    const result = await fetchRecentlyPlayed();
    expect(result).toEqual([]);
  });

  it('resolves with [] when the API returns games: null (defensive normalisation)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ games: null }),
      }),
    );

    const result = await fetchRecentlyPlayed();
    expect(result).toEqual([]);
  });

  it('resolves with [] when the API omits the games field entirely', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({}),
      }),
    );

    const result = await fetchRecentlyPlayed();
    expect(result).toEqual([]);
  });

  it('rejects on a non-2xx response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
      }),
    );

    await expect(fetchRecentlyPlayed()).rejects.toThrow(
      'Recently-played request failed: 500',
    );
  });

  it('rejects on a 404 response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found',
      }),
    );

    await expect(fetchRecentlyPlayed()).rejects.toThrow(
      'Recently-played request failed: 404',
    );
  });

  it('rejects when fetch itself throws (network failure)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
    );

    await expect(fetchRecentlyPlayed()).rejects.toThrow('Failed to fetch');
  });

  it('passes the AbortSignal to fetch', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ games: [] }),
    });
    vi.stubGlobal('fetch', mockFetch);

    const controller = new AbortController();
    await fetchRecentlyPlayed(controller.signal);

    expect(mockFetch).toHaveBeenCalledWith('/api/recently-played', {
      signal: controller.signal,
    });
  });
});
