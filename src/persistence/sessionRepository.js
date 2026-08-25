/**
 * sessionRepository.js
 * ====================
 * Server-side persistence for FreeSpinsSession.
 *
 * In production this would write to a durable store (PostgreSQL / Redis AOF).
 * This implementation uses an in-memory Map, which is sufficient for the
 * simulation, unit tests, and the reconnect integration test.
 *
 * Contract:
 *   - save() is synchronous from the game-round perspective: the response is
 *     not sent until the write is acknowledged.
 *   - load() returns the session or null if not found.
 *   - Idempotency: saving the same sessionId twice overwrites the previous state.
 */

'use strict';

const { FreeSpinsSession } = require('../engine/freeSpinsSession');

class SessionRepository {
  constructor() {
    /** @type {Map<string, object>} sessionId → serialised snapshot */
    this._store = new Map();
  }

  /**
   * Persist a FreeSpinsSession.
   * @param {FreeSpinsSession} session
   */
  save(session) {
    const snapshot = session.toJSON();
    this._store.set(session.sessionId, JSON.parse(JSON.stringify(snapshot)));
  }

  /**
   * Load a FreeSpinsSession by sessionId.
   * @param {string} sessionId
   * @returns {FreeSpinsSession | null}
   */
  load(sessionId) {
    const snapshot = this._store.get(sessionId);
    if (!snapshot) return null;
    return FreeSpinsSession.fromJSON(JSON.parse(JSON.stringify(snapshot)));
  }

  /**
   * Check whether a session exists.
   * @param {string} sessionId
   * @returns {boolean}
   */
  has(sessionId) {
    return this._store.has(sessionId);
  }

  /**
   * Remove a session (called after FEATURE_COMPLETE and win credit).
   * @param {string} sessionId
   */
  remove(sessionId) {
    this._store.delete(sessionId);
  }
}

// Singleton for the process (tests can create their own instances)
const defaultRepository = new SessionRepository();

module.exports = { SessionRepository, defaultRepository };
