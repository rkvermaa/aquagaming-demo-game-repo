/**
 * SignInForm.js
 *
 * Front-end sign-in form logic for the "Remember me" feature.
 *
 * Key contracts (architecture plan §2.1, §2.4, §3):
 *  - Checkbox state is initialised to false on every mount; never read from
 *    localStorage, sessionStorage, or cookies.
 *  - On submit, rememberMe is included as an explicit boolean field in the
 *    login request payload.
 *  - On failure the checkbox state is NOT reset — it stays as the player set it.
 *  - On success the token is stored:
 *      rememberMe: true  → localStorage  (persistent, survives browser close)
 *      rememberMe: false → sessionStorage (cleared on browser close)
 *    The rememberMe preference itself is never stored.
 *  - The checkbox is never pre-populated from any storage on mount.
 */

'use strict';

const TOKEN_STORAGE_KEY = 'authToken';

/**
 * SignInForm encapsulates the state and behaviour of the sign-in form.
 *
 * It is intentionally framework-agnostic so it can be tested in Node/jsdom
 * without a React or Vue dependency.  A real UI layer would wrap this class.
 */
class SignInForm {
  /**
   * @param {object} [options]
   * @param {Storage} [options.localStorage]   - Injected for testability.
   * @param {Storage} [options.sessionStorage] - Injected for testability.
   * @param {Function} [options.fetchFn]       - Injected fetch implementation.
   */
  constructor(options = {}) {
    // Checkbox state lives in local component state only.
    // Initialised to false on every construction (i.e. every fresh page load).
    // IMPORTANT: do NOT read from localStorage, sessionStorage, or cookies here.
    this._rememberMe = false;

    // Injected dependencies (allow test doubles).
    this._localStorage   = options.localStorage   || (typeof localStorage   !== 'undefined' ? localStorage   : null);
    this._sessionStorage = options.sessionStorage || (typeof sessionStorage !== 'undefined' ? sessionStorage : null);
    this._fetch          = options.fetchFn        || (typeof fetch          !== 'undefined' ? fetch          : null);

    // Last login result — exposed for inspection in tests.
    this.lastResult = null;
  }

  /**
   * Returns the current checkbox state.
   * Always false on a fresh instance; only changes via setRememberMe().
   *
   * @returns {boolean}
   */
  get rememberMe() {
    return this._rememberMe;
  }

  /**
   * Update the checkbox state (called when the player ticks/unticks the box).
   *
   * @param {boolean} value
   */
  setRememberMe(value) {
    if (typeof value !== 'boolean') {
      throw new TypeError('rememberMe must be a boolean');
    }
    this._rememberMe = value;
  }

  /**
   * Assemble the login request payload.
   * rememberMe is always included as an explicit boolean field.
   *
   * @param {string} username
   * @param {string} password
   * @returns {{ username: string, password: string, rememberMe: boolean }}
   */
  buildPayload(username, password) {
    return {
      username,
      password,
      rememberMe: this._rememberMe,   // explicit boolean — never derived from headers/cookies
    };
  }

  /**
   * Submit the login form.
   *
   * On success  → stores the token in the appropriate storage and returns the response.
   * On failure  → does NOT reset the checkbox; returns the error response.
   * No token    → is ever stored on a non-200 response.
   *
   * @param {string} username
   * @param {string} password
   * @param {string} [loginUrl='/auth/login']
   * @returns {Promise<{ ok: boolean, status: number, body: object }>}
   */
  async submit(username, password, loginUrl = '/auth/login') {
    const payload = this.buildPayload(username, password);

    let response;
    try {
      response = await this._fetch(loginUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch (networkError) {
      this.lastResult = { ok: false, status: 0, body: { error: networkError.message } };
      // Checkbox state is NOT reset on failure.
      return this.lastResult;
    }

    const body = await response.json();

    if (response.ok && body.token) {
      // Success path — store token in the correct storage tier.
      this._storeToken(body.token, this._rememberMe);
      // Do NOT store the rememberMe preference itself.
      this.lastResult = { ok: true, status: response.status, body };
    } else {
      // Failure path — no token stored; checkbox state unchanged.
      this.lastResult = { ok: false, status: response.status, body };
    }

    return this.lastResult;
  }

  /**
   * Store the token in the appropriate storage tier.
   *
   * rememberMe: true  → localStorage  (persistent across browser sessions)
   * rememberMe: false → sessionStorage (cleared when the browser tab/window closes)
   *
   * The rememberMe preference itself is never stored.
   *
   * @param {string}  token
   * @param {boolean} rememberMe
   */
  _storeToken(token, rememberMe) {
    if (rememberMe) {
      if (this._localStorage) {
        this._localStorage.setItem(TOKEN_STORAGE_KEY, token);
      }
    } else {
      if (this._sessionStorage) {
        this._sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
      }
    }
  }

  /**
   * Clear any stored token from both storage tiers (e.g. on logout).
   */
  clearToken() {
    if (this._localStorage)   this._localStorage.removeItem(TOKEN_STORAGE_KEY);
    if (this._sessionStorage) this._sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

module.exports = { SignInForm, TOKEN_STORAGE_KEY };
