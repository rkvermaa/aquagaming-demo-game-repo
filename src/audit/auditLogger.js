/**
 * auditLogger.js
 * ==============
 * Structured, append-only audit log for UKGC/MGA compliance.
 *
 * Each record carries: gameRoundId, sessionId, timestamp, playerId,
 * regulatoryJurisdiction, and event-specific fields.
 *
 * In production, records would be written to a WORM store or hash-chained
 * append-only log. This implementation writes to an in-memory array and
 * optionally to stdout (JSON lines), which is sufficient for the simulation
 * and integration tests.
 *
 * Deterministic replay: the stored RNG seed sequence in FreeSpinsSession
 * reproduces every stop on every free spin exactly.
 *
 * Retention: UKGC/MGA minimum 5 years (enforced by the storage layer).
 */

'use strict';

const EVENT = {
  FEATURE_TRIGGERED:  'FEATURE_TRIGGERED',
  FREE_SPIN_PLAYED:   'FREE_SPIN_PLAYED',
  RETRIGGER:          'RETRIGGER',
  RETRIGGER_BLOCKED:  'RETRIGGER_BLOCKED',
  FEATURE_COMPLETE:   'FEATURE_COMPLETE',
};

class AuditLogger {
  /**
   * @param {object} opts
   * @param {boolean} [opts.silent=true] – suppress stdout in tests
   */
  constructor({ silent = true } = {}) {
    /** @type {object[]} */
    this._records = [];
    this._silent  = silent;
  }

  // -------------------------------------------------------------------------
  // Event writers
  // -------------------------------------------------------------------------

  /**
   * Log FEATURE_TRIGGERED (base-game spin that triggered free spins).
   */
  logFeatureTriggered({ gameRoundId, sessionId, playerId, jurisdiction,
                        triggerStops, scatterCount, spinsAwarded, rngSeed }) {
    this._write({
      event:        EVENT.FEATURE_TRIGGERED,
      gameRoundId,
      sessionId,
      playerId,
      jurisdiction,
      triggerStops,
      scatterCount,
      spinsAwarded,
      rngSeed,
    });
  }

  /**
   * Log FREE_SPIN_PLAYED.
   */
  logFreeSpinPlayed({ gameRoundId, sessionId, playerId, jurisdiction,
                      spinIndex, stops, lineWins, scatterPays,
                      rawWin, multipliedWin, spinsRemainingAfter }) {
    this._write({
      event:             EVENT.FREE_SPIN_PLAYED,
      gameRoundId,
      sessionId,
      playerId,
      jurisdiction,
      spinIndex,
      stops,
      lineWins,
      scatterPays,
      rawWin,
      multipliedWin,
      spinsRemainingAfter,
    });
  }

  /**
   * Log RETRIGGER.
   */
  logRetrigger({ gameRoundId, sessionId, playerId, jurisdiction,
                 spinIndex, scatterCount, spinsAdded,
                 newSpinsRemaining, newTotalSpinsAwarded }) {
    this._write({
      event:               EVENT.RETRIGGER,
      gameRoundId,
      sessionId,
      playerId,
      jurisdiction,
      spinIndex,
      scatterCount,
      spinsAdded,
      newSpinsRemaining,
      newTotalSpinsAwarded,
    });
  }

  /**
   * Log RETRIGGER_BLOCKED (cap reached).
   */
  logRetriggerBlocked({ gameRoundId, sessionId, playerId, jurisdiction,
                        spinIndex, scatterCount, reason }) {
    this._write({
      event:       EVENT.RETRIGGER_BLOCKED,
      gameRoundId,
      sessionId,
      playerId,
      jurisdiction,
      spinIndex,
      scatterCount,
      reason,
    });
  }

  /**
   * Log FEATURE_COMPLETE.
   */
  logFeatureComplete({ gameRoundId, sessionId, playerId, jurisdiction,
                       totalSpinsPlayed, totalFeatureWin, finalAccumulatedWin }) {
    this._write({
      event:              EVENT.FEATURE_COMPLETE,
      gameRoundId,
      sessionId,
      playerId,
      jurisdiction,
      totalSpinsPlayed,
      totalFeatureWin,
      finalAccumulatedWin,
    });
  }

  // -------------------------------------------------------------------------
  // Query (for tests and replay verification)
  // -------------------------------------------------------------------------

  /** @returns {object[]} all records */
  getRecords() {
    return this._records.slice();
  }

  /** @returns {object[]} records matching a given event type */
  getRecordsByEvent(eventType) {
    return this._records.filter(r => r.event === eventType);
  }

  /** Clear all records (for test isolation) */
  clear() {
    this._records = [];
  }

  // -------------------------------------------------------------------------
  // Internal
  // -------------------------------------------------------------------------

  _write(record) {
    const entry = {
      ...record,
      timestamp: new Date().toISOString(),
    };
    this._records.push(entry);
    if (!this._silent) {
      process.stdout.write(JSON.stringify(entry) + '\n');
    }
  }
}

const EVENT_TYPES = EVENT;
module.exports = { AuditLogger, EVENT_TYPES };
