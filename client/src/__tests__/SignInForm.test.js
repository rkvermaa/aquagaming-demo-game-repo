/**
 * SignInForm.test.js
 *
 * Tests for the client-side SignInForm component covering the signed-off
 * acceptance criteria that apply to the front-end:
 *
 *  AC-1  Checkbox is unchecked by default on every fresh page load.
 *  AC-4  rememberMe is transmitted as an explicit field in the login payload.
 *  AC-6  Checkbox state is never pre-populated from storage; always starts unchecked.
 *  AC-7  On login failure the checkbox remains in the state the player set it.
 *
 * Storage-tier tests (AC-2 / AC-3 client side):
 *  - rememberMe: false → token stored in sessionStorage only.
 *  - rememberMe: true  → token stored in localStorage only.
 *  - rememberMe preference itself is never stored.
 */

'use strict';

const { SignInForm, TOKEN_STORAGE_KEY } = require('../SignInForm');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Create a minimal in-memory Storage double. */
function makeStorage() {
  const store = {};
  return {
    getItem:    (k)    => (k in store ? store[k] : null),
    setItem:    (k, v) => { store[k] = String(v); },
    removeItem: (k)    => { delete store[k]; },
    clear:      ()     => { Object.keys(store).forEach(k => delete store[k]); },
    _store:     store,
  };
}

/** Build a fetch double that returns a given status and body. */
function makeFetch(status, body) {
  return jest.fn().mockResolvedValue({
    ok:   status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  });
}

const VALID_TOKEN = 'eyJhbGciOiJIUzI1NiJ9.test.token';

// ---------------------------------------------------------------------------
// AC-1 & AC-6: Checkbox is unchecked by default; never pre-populated from storage
// ---------------------------------------------------------------------------
describe('SignInForm — checkbox default state (AC-1, AC-6)', () => {
  test('rememberMe is false on fresh construction', () => {
    const form = new SignInForm();
    expect(form.rememberMe).toBe(false);
  });

  test('rememberMe is false even when localStorage contains a truthy value', () => {
    const ls = makeStorage();
    ls.setItem('rememberMe', 'true');
    ls.setItem(TOKEN_STORAGE_KEY, VALID_TOKEN);

    // Constructing a new form must NOT read from storage.
    const form = new SignInForm({ localStorage: ls });
    expect(form.rememberMe).toBe(false);
  });

  test('rememberMe is false even when sessionStorage contains a truthy value', () => {
    const ss = makeStorage();
    ss.setItem('rememberMe', 'true');

    const form = new SignInForm({ sessionStorage: ss });
    expect(form.rememberMe).toBe(false);
  });

  test('rememberMe is false on a second construction after a previous session stored true', () => {
    const ls = makeStorage();
    const ss = makeStorage();

    // Simulate a previous session that stored a token via rememberMe: true.
    ls.setItem(TOKEN_STORAGE_KEY, VALID_TOKEN);
    ls.setItem('rememberMe', 'true');   // hypothetical stale value

    // New page load → new form instance → must start unchecked.
    const form = new SignInForm({ localStorage: ls, sessionStorage: ss });
    expect(form.rememberMe).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// AC-4: rememberMe is transmitted as an explicit boolean field in the payload
// ---------------------------------------------------------------------------
describe('SignInForm — payload assembly (AC-4)', () => {
  test('buildPayload includes rememberMe: false when checkbox is unchecked', () => {
    const form = new SignInForm();
    const payload = form.buildPayload('user@example.com', 'secret');

    expect(payload).toEqual({
      username:   'user@example.com',
      password:   'secret',
      rememberMe: false,
    });
    expect(typeof payload.rememberMe).toBe('boolean');
  });

  test('buildPayload includes rememberMe: true when checkbox is checked', () => {
    const form = new SignInForm();
    form.setRememberMe(true);
    const payload = form.buildPayload('user@example.com', 'secret');

    expect(payload).toEqual({
      username:   'user@example.com',
      password:   'secret',
      rememberMe: true,
    });
    expect(typeof payload.rememberMe).toBe('boolean');
  });

  test('submit sends rememberMe as an explicit boolean in the request body', async () => {
    const fetchFn = makeFetch(200, { token: VALID_TOKEN, expiresAt: null });
    const form = new SignInForm({ fetchFn, localStorage: makeStorage(), sessionStorage: makeStorage() });

    await form.submit('user@example.com', 'secret');

    const [, options] = fetchFn.mock.calls[0];
    const sentBody = JSON.parse(options.body);
    expect(sentBody).toHaveProperty('rememberMe', false);
    expect(typeof sentBody.rememberMe).toBe('boolean');
  });

  test('submit sends rememberMe: true when checkbox is checked', async () => {
    const fetchFn = makeFetch(200, { token: VALID_TOKEN, expiresAt: '2099-01-01T00:00:00.000Z' });
    const form = new SignInForm({ fetchFn, localStorage: makeStorage(), sessionStorage: makeStorage() });
    form.setRememberMe(true);

    await form.submit('user@example.com', 'secret');

    const [, options] = fetchFn.mock.calls[0];
    const sentBody = JSON.parse(options.body);
    expect(sentBody).toHaveProperty('rememberMe', true);
    expect(typeof sentBody.rememberMe).toBe('boolean');
  });
});

// ---------------------------------------------------------------------------
// AC-7: On failure the checkbox remains in the state the player set it
// ---------------------------------------------------------------------------
describe('SignInForm — checkbox state preserved on failure (AC-7)', () => {
  test('checkbox remains false after a 401 response', async () => {
    const fetchFn = makeFetch(401, { error: 'Invalid credentials.' });
    const form = new SignInForm({ fetchFn, localStorage: makeStorage(), sessionStorage: makeStorage() });

    // Player left checkbox unchecked.
    expect(form.rememberMe).toBe(false);
    await form.submit('user@example.com', 'wrong-password');
    expect(form.rememberMe).toBe(false);
  });

  test('checkbox remains true after a 401 response when player had ticked it', async () => {
    const fetchFn = makeFetch(401, { error: 'Invalid credentials.' });
    const form = new SignInForm({ fetchFn, localStorage: makeStorage(), sessionStorage: makeStorage() });

    // Player ticked the checkbox before submitting.
    form.setRememberMe(true);
    expect(form.rememberMe).toBe(true);

    await form.submit('user@example.com', 'wrong-password');

    // Must still be true — not reset by the failure.
    expect(form.rememberMe).toBe(true);
  });

  test('checkbox remains true after a 403 (locked account) response', async () => {
    const fetchFn = makeFetch(403, { error: 'Account is locked.' });
    const form = new SignInForm({ fetchFn, localStorage: makeStorage(), sessionStorage: makeStorage() });

    form.setRememberMe(true);
    await form.submit('locked@example.com', 'any');
    expect(form.rememberMe).toBe(true);
  });

  test('checkbox remains false after a 422 (validation) response', async () => {
    const fetchFn = makeFetch(422, { error: '"rememberMe" is required.' });
    const form = new SignInForm({ fetchFn, localStorage: makeStorage(), sessionStorage: makeStorage() });

    await form.submit('user@example.com', 'secret');
    expect(form.rememberMe).toBe(false);
  });

  test('no token is stored on a 401 failure', async () => {
    const ls = makeStorage();
    const ss = makeStorage();
    const fetchFn = makeFetch(401, { error: 'Invalid credentials.' });
    const form = new SignInForm({ fetchFn, localStorage: ls, sessionStorage: ss });

    form.setRememberMe(true);
    await form.submit('user@example.com', 'wrong');

    expect(ls.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    expect(ss.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  test('no token is stored on a 403 failure', async () => {
    const ls = makeStorage();
    const ss = makeStorage();
    const fetchFn = makeFetch(403, { error: 'Account is locked.' });
    const form = new SignInForm({ fetchFn, localStorage: ls, sessionStorage: ss });

    form.setRememberMe(false);
    await form.submit('locked@example.com', 'any');

    expect(ls.getItem(TOKEN_STORAGE_KEY)).toBeNull();
    expect(ss.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// AC-2 / AC-3 (client-side): token stored in correct storage tier
// ---------------------------------------------------------------------------
describe('SignInForm — token storage tier (AC-2, AC-3 client side)', () => {
  test('rememberMe: false → token stored in sessionStorage, NOT localStorage', async () => {
    const ls = makeStorage();
    const ss = makeStorage();
    const fetchFn = makeFetch(200, { token: VALID_TOKEN, expiresAt: null });
    const form = new SignInForm({ fetchFn, localStorage: ls, sessionStorage: ss });

    // Checkbox unchecked (default).
    await form.submit('user@example.com', 'secret');

    expect(ss.getItem(TOKEN_STORAGE_KEY)).toBe(VALID_TOKEN);
    expect(ls.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  test('rememberMe: true → token stored in localStorage, NOT sessionStorage', async () => {
    const ls = makeStorage();
    const ss = makeStorage();
    const fetchFn = makeFetch(200, { token: VALID_TOKEN, expiresAt: '2099-01-01T00:00:00.000Z' });
    const form = new SignInForm({ fetchFn, localStorage: ls, sessionStorage: ss });

    form.setRememberMe(true);
    await form.submit('user@example.com', 'secret');

    expect(ls.getItem(TOKEN_STORAGE_KEY)).toBe(VALID_TOKEN);
    expect(ss.getItem(TOKEN_STORAGE_KEY)).toBeNull();
  });

  test('rememberMe preference itself is never stored in localStorage or sessionStorage', async () => {
    const ls = makeStorage();
    const ss = makeStorage();
    const fetchFn = makeFetch(200, { token: VALID_TOKEN, expiresAt: '2099-01-01T00:00:00.000Z' });
    const form = new SignInForm({ fetchFn, localStorage: ls, sessionStorage: ss });

    form.setRememberMe(true);
    await form.submit('user@example.com', 'secret');

    // Only the token key should be present; rememberMe preference must not be stored.
    expect(ls.getItem('rememberMe')).toBeNull();
    expect(ss.getItem('rememberMe')).toBeNull();
    // Confirm the token itself was stored (sanity check).
    expect(ls.getItem(TOKEN_STORAGE_KEY)).toBe(VALID_TOKEN);
  });
});

// ---------------------------------------------------------------------------
// AC-6 (extra): mounting after writing truthy values to every storage key
//               must still yield unchecked checkbox
// ---------------------------------------------------------------------------
describe('SignInForm — no pre-population from any storage key (AC-6)', () => {
  test('checkbox is unchecked even when every plausible storage key is truthy', () => {
    const ls = makeStorage();
    const ss = makeStorage();

    // Write truthy values to every key a developer might accidentally read.
    ['rememberMe', 'remember_me', 'remember-me', 'rm', TOKEN_STORAGE_KEY].forEach(k => {
      ls.setItem(k, 'true');
      ss.setItem(k, 'true');
    });

    const form = new SignInForm({ localStorage: ls, sessionStorage: ss });
    expect(form.rememberMe).toBe(false);
  });
});
