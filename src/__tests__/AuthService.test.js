/**
 * AuthService tests — SDP-10
 *
 * Verifies that:
 *  - A 200 response with a token returns { success: true, token }
 *  - A 401 response returns { success: false } — no reason code exposed
 *  - A 403 response returns { success: false }
 *  - A 423 (locked) response returns { success: false }
 *  - A 500 response returns { success: false }
 *  - A network error returns { success: false }
 *  - All failure results are structurally identical (account-enumeration guard)
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import { signIn } from '../services/AuthService.js';

afterEach(() => {
  vi.restoreAllMocks();
});

function mockFetch(status, body) {
  global.fetch = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  });
}

describe('AuthService.signIn', () => {
  it('returns { success: true, token } on a 200 response with a token', async () => {
    mockFetch(200, { token: 'tok_server_abc' });
    const result = await signIn('user@example.com', 'correctpw');
    expect(result).toEqual({ success: true, token: 'tok_server_abc' });
  });

  it('returns { success: false } on a 401 (wrong password)', async () => {
    mockFetch(401, { error: 'invalid_credentials' });
    const result = await signIn('user@example.com', 'wrongpw');
    expect(result).toEqual({ success: false });
  });

  it('returns { success: false } on a 401 (unknown email)', async () => {
    mockFetch(401, { error: 'invalid_credentials' });
    const result = await signIn('unknown@example.com', 'anypw');
    expect(result).toEqual({ success: false });
  });

  it('returns { success: false } on a 403 (forbidden)', async () => {
    mockFetch(403, { error: 'forbidden' });
    const result = await signIn('user@example.com', 'pw');
    expect(result).toEqual({ success: false });
  });

  it('returns { success: false } on a 423 (locked account)', async () => {
    mockFetch(423, { error: 'account_locked' });
    const result = await signIn('locked@example.com', 'pw');
    expect(result).toEqual({ success: false });
  });

  it('returns { success: false } on a 500 server error', async () => {
    mockFetch(500, { error: 'internal_server_error' });
    const result = await signIn('user@example.com', 'pw');
    expect(result).toEqual({ success: false });
  });

  it('returns { success: false } on a network error (fetch throws)', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('Network failure'));
    const result = await signIn('user@example.com', 'pw');
    expect(result).toEqual({ success: false });
  });

  it('all failure results are structurally identical (no reason code exposed)', async () => {
    const failureCases = [
      { status: 401, body: { error: 'wrong_password' } },
      { status: 401, body: { error: 'unknown_email' } },
      { status: 423, body: { error: 'account_locked' } },
      { status: 500, body: { error: 'server_error' } },
    ];

    const results = await Promise.all(
      failureCases.map(({ status, body }) => {
        mockFetch(status, body);
        return signIn('any@example.com', 'anypw');
      })
    );

    // Every result must be exactly { success: false } — no extra fields
    results.forEach((r) => {
      expect(r).toEqual({ success: false });
      expect(Object.keys(r)).toEqual(['success']);
    });
  });

  it('does not expose the token when the response body is malformed', async () => {
    mockFetch(200, { not_a_token: 'something' });
    const result = await signIn('user@example.com', 'pw');
    expect(result).toEqual({ success: false });
  });
});
