'use strict';

const config = require('./config');

/**
 * In-process sliding-window rate limiter keyed on IP address.
 *
 * For horizontal-scale deployments replace the Map with a Redis adapter that
 * exposes the same check() / increment() interface.
 *
 * Key format: `ratelimit:login:<ip>`
 *
 * Security constraints (from architecture plan):
 *  - Counter increments on credential failures only (not 400 bad-request).
 *  - Counter is NOT reset by a successful login while a lockout is active.
 *  - Window expiry is the only reset trigger.
 */
class LoginRateLimiter {
  constructor({ windowMs, maxFailures } = {}) {
    this._windowMs = windowMs !== undefined ? windowMs : config.rateLimitWindowMs;
    this._maxFailures = maxFailures !== undefined ? maxFailures : config.rateLimitMaxFailures;
    // Map<ip, { count: number, windowStart: number }>
    this._store = new Map();
  }

  /**
   * Check whether the IP is currently locked out.
   * @param {string} ip
   * @returns {{ allowed: boolean, remainingAttempts: number }}
   */
  check(ip) {
    const entry = this._getEntry(ip);
    const allowed = entry.count < this._maxFailures;
    const remainingAttempts = Math.max(0, this._maxFailures - entry.count);
    return { allowed, remainingAttempts };
  }

  /**
   * Increment the failure counter for this IP.
   * Called only on credential failures (401 path).
   * @param {string} ip
   */
  increment(ip) {
    const entry = this._getEntry(ip);
    entry.count += 1;
    this._store.set(ip, entry);
  }

  /**
   * Return (and lazily expire) the entry for an IP.
   * @private
   */
  _getEntry(ip) {
    const now = Date.now();
    const existing = this._store.get(ip);
    if (!existing || now - existing.windowStart >= this._windowMs) {
      // Window expired or first visit — start a fresh window
      const fresh = { count: 0, windowStart: now };
      this._store.set(ip, fresh);
      return fresh;
    }
    return existing;
  }

  /** Exposed for testing only — reset state for a specific IP. */
  _reset(ip) {
    this._store.delete(ip);
  }
}

// Singleton instance used by the application
const rateLimiter = new LoginRateLimiter();

module.exports = { LoginRateLimiter, rateLimiter };
