/**
 * middleware/rateLimiter.js
 *
 * IP-based sliding-window rate limiter.
 *
 * Rules (per architecture plan):
 *   - 5 consecutive failures within a rolling 10-minute window per IP → HTTP 429
 *   - Counter resets on successful authentication
 *   - Uses an in-process store (Map + setTimeout) so the service has zero
 *     external dependencies in test/dev.  Swap the store for a Redis-backed
 *     RateLimiterRedis instance in production by replacing STORE below.
 *
 * Fail-closed policy (R5 in the plan): if the store throws unexpectedly the
 * request is rejected with HTTP 503 rather than allowed through unthrottled.
 */

'use strict';

const logger = require('../logger');

const WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_FAILURES = 5;

/**
 * Minimal in-process store.
 * Each entry: { count: number, resetAt: number (epoch ms) }
 */
class InProcessStore {
  constructor() {
    this._map = new Map();
  }

  _entry(ip) {
    const now = Date.now();
    let e = this._map.get(ip);
    if (!e || now >= e.resetAt) {
      e = { count: 0, resetAt: now + WINDOW_MS };
      this._map.set(ip, e);
    }
    return e;
  }

  increment(ip) {
    const e = this._entry(ip);
    e.count += 1;
    return { count: e.count, resetAt: e.resetAt };
  }

  get(ip) {
    const now = Date.now();
    const e = this._map.get(ip);
    if (!e || now >= e.resetAt) return { count: 0, resetAt: now + WINDOW_MS };
    return { count: e.count, resetAt: e.resetAt };
  }

  reset(ip) {
    this._map.delete(ip);
  }

  clear() {
    this._map.clear();
  }
}

const store = new InProcessStore();

/**
 * Express middleware: check whether the IP is currently rate-limited.
 * Must run BEFORE any credential lookup.
 */
function checkRateLimit(req, res, next) {
  try {
    const ip = req.ip;
    const { count, resetAt } = store.get(ip);

    if (count >= MAX_FAILURES) {
      const retryAfterSec = Math.ceil((resetAt - Date.now()) / 1000);
      logger.warn('auth.rate_limited', { ip });
      return res
        .status(429)
        .set('Retry-After', String(retryAfterSec))
        .json({ error: 'too_many_requests' });
    }

    next();
  } catch (err) {
    // Fail-closed: if the store is broken, reject the request.
    logger.error('rate_limit_store_error', { message: err.message });
    return res.status(503).json({ error: 'service_unavailable' });
  }
}

/**
 * Record a failed attempt for the given IP.
 * @param {string} ip
 */
function recordFailure(ip) {
  store.increment(ip);
}

/**
 * Reset the counter for the given IP after a successful login.
 * @param {string} ip
 */
function recordSuccess(ip) {
  store.reset(ip);
}

/**
 * Expose the store for testing.
 */
function _clearStore() {
  store.clear();
}

module.exports = { checkRateLimit, recordFailure, recordSuccess, _clearStore };
