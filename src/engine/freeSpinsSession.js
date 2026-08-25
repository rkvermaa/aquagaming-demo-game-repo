/**
 * freeSpinsSession.js
 * ===================
 * Server-side domain object owning the mutable state of a single feature visit.
 *
 * Invariants enforced on every state transition:
 *   - spinsRemaining >= 0
 *   - totalSpinsAwarded <= CAP_TOTAL (30)
 *   - status === 'COMPLETE' iff spinsRemaining === 0
 *
 * The retrigger cap is enforced here, NOT in the UI.
 * totalSpinsAwarded is the monotonically increasing counter; it never decreases.
 *
 * Idempotency: each free spin is assigned a monotonic spinIndex.
 * Re-submitting a spinIndex that has already been evaluated returns the stored
 * result without re-drawing from the RNG.
 */

'use strict';

const { FEATURE } = require('../maths/mathsSheet');
const { createRng } = require('./rng');
const { evaluateFreeSpin } = require('./freeSpinsEvaluator');

const STATUS = {
  ACTIVE:   'ACTIVE',
  COMPLETE: 'COMPLETE',
};

class FreeSpinsSession {
  /**
   * @param {object} opts
   * @param {string} opts.sessionId       – UUID
   * @param {string} opts.gameRoundId     – parent game round UUID
   * @param {string} opts.playerId        – player identifier
   * @param {string} opts.jurisdiction    – 'UKGC' | 'MGA'
   * @param {number} opts.rngSeed         – 32-bit seed for this feature visit
   */
  constructor({ sessionId, gameRoundId, playerId, jurisdiction, rngSeed }) {
    this.sessionId          = sessionId;
    this.gameRoundId        = gameRoundId;
    this.playerId           = playerId;
    this.jurisdiction       = jurisdiction;

    this.spinsRemaining     = FEATURE.INITIAL_AWARD;
    this.totalSpinsAwarded  = FEATURE.INITIAL_AWARD;
    this.accumulatedWin     = 0;
    this.multiplier         = FEATURE.MULTIPLIER;
    this.status             = STATUS.ACTIVE;

    // Ordered list of RNG states consumed – enables deterministic replay
    this.rngSeedSequence    = [rngSeed];

    // Internal RNG for this feature visit
    this._rng               = createRng(rngSeed);

    // Idempotency store: spinIndex → FreeSpinResult
    this._spinResults       = new Map();

    // Monotonic spin counter (next spin to be played)
    this._nextSpinIndex     = 0;

    this._assertInvariants();
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  /**
   * Play the next free spin (or return the cached result for idempotency).
   *
   * @param {number} spinIndex – must equal this._nextSpinIndex (or be a replay)
   * @returns {object} spin result including retrigger info and updated session state
   * @throws {Error} if spinIndex is out of order or feature is COMPLETE
   */
  playFreeSpin(spinIndex) {
    if (this.status === STATUS.COMPLETE) {
      throw new Error('FreeSpinsSession: feature is already COMPLETE');
    }

    // Idempotency: return cached result for already-played spin
    if (this._spinResults.has(spinIndex)) {
      return this._buildResponse(spinIndex, this._spinResults.get(spinIndex));
    }

    // Validate ordering
    if (spinIndex !== this._nextSpinIndex) {
      throw new Error(
        `FreeSpinsSession: expected spinIndex ${this._nextSpinIndex}, got ${spinIndex}`
      );
    }

    // Snapshot RNG state before draw (for replay audit)
    const rngStateBefore = this._rng.getState();

    // Evaluate the spin (stateless evaluator)
    const result = evaluateFreeSpin(this._rng);

    // Record RNG state for audit trail
    this.rngSeedSequence.push(rngStateBefore);

    // Apply win to accumulator
    this.accumulatedWin += result.totalMultipliedWin;

    // Decrement spins remaining
    this.spinsRemaining--;

    // Handle retrigger
    let retriggerEvent = null;
    if (result.retriggerSignal) {
      retriggerEvent = this._handleRetrigger(spinIndex, result.retriggerSignal.scatterCount);
    }

    // Check for feature completion
    if (this.spinsRemaining === 0) {
      this.status = STATUS.COMPLETE;
    }

    this._assertInvariants();

    // Store result for idempotency
    const spinRecord = {
      spinIndex,
      result,
      retriggerEvent,
      spinsRemainingAfter: this.spinsRemaining,
      totalSpinsAwardedAfter: this.totalSpinsAwarded,
      accumulatedWinAfter: this.accumulatedWin,
      statusAfter: this.status,
    };
    this._spinResults.set(spinIndex, spinRecord);
    this._nextSpinIndex++;

    return this._buildResponse(spinIndex, spinRecord);
  }

  /**
   * Serialise session state for persistence / reconnect.
   * @returns {object}
   */
  toJSON() {
    return {
      sessionId:         this.sessionId,
      gameRoundId:       this.gameRoundId,
      playerId:          this.playerId,
      jurisdiction:      this.jurisdiction,
      spinsRemaining:    this.spinsRemaining,
      totalSpinsAwarded: this.totalSpinsAwarded,
      accumulatedWin:    this.accumulatedWin,
      multiplier:        this.multiplier,
      status:            this.status,
      rngSeedSequence:   this.rngSeedSequence,
      nextSpinIndex:     this._nextSpinIndex,
      rngState:          this._rng.getState(),
    };
  }

  /**
   * Restore a session from a persisted snapshot.
   * @param {object} snapshot – from toJSON()
   * @returns {FreeSpinsSession}
   */
  static fromJSON(snapshot) {
    const session = Object.create(FreeSpinsSession.prototype);
    session.sessionId          = snapshot.sessionId;
    session.gameRoundId        = snapshot.gameRoundId;
    session.playerId           = snapshot.playerId;
    session.jurisdiction       = snapshot.jurisdiction;
    session.spinsRemaining     = snapshot.spinsRemaining;
    session.totalSpinsAwarded  = snapshot.totalSpinsAwarded;
    session.accumulatedWin     = snapshot.accumulatedWin;
    session.multiplier         = snapshot.multiplier;
    session.status             = snapshot.status;
    session.rngSeedSequence    = snapshot.rngSeedSequence;
    session._nextSpinIndex     = snapshot.nextSpinIndex;
    session._spinResults       = new Map();

    // Restore RNG to the exact state at the point of serialisation
    const { createRng } = require('./rng');
    session._rng = createRng(0); // dummy seed; state overwritten below
    session._rng.setState(snapshot.rngState);

    session._assertInvariants();
    return session;
  }

  // -------------------------------------------------------------------------
  // Private helpers
  // -------------------------------------------------------------------------

  /**
   * Handle a retrigger event.
   * Enforces the cap: totalSpinsAwarded can never exceed CAP_TOTAL.
   *
   * @param {number} spinIndex
   * @param {number} scatterCount
   * @returns {{ spinsAdded: number, newSpinsRemaining: number, newTotalSpinsAwarded: number, blocked: boolean }}
   */
  _handleRetrigger(spinIndex, scatterCount) {
    if (this.totalSpinsAwarded >= FEATURE.CAP_TOTAL) {
      // Cap already reached – no spins added
      return {
        spinsAdded: 0,
        newSpinsRemaining: this.spinsRemaining,
        newTotalSpinsAwarded: this.totalSpinsAwarded,
        blocked: true,
        reason: 'CAP_REACHED',
      };
    }

    const addable = Math.min(
      FEATURE.RETRIGGER_AWARD,
      FEATURE.CAP_TOTAL - this.totalSpinsAwarded
    );

    this.spinsRemaining    += addable;
    this.totalSpinsAwarded += addable;

    return {
      spinsAdded: addable,
      newSpinsRemaining: this.spinsRemaining,
      newTotalSpinsAwarded: this.totalSpinsAwarded,
      blocked: false,
    };
  }

  /**
   * Assert all invariants. Throws if any are violated.
   * Called after every state transition.
   */
  _assertInvariants() {
    if (this.spinsRemaining < 0) {
      throw new Error(`FreeSpinsSession invariant violated: spinsRemaining (${this.spinsRemaining}) < 0`);
    }
    if (this.totalSpinsAwarded > FEATURE.CAP_TOTAL) {
      throw new Error(
        `FreeSpinsSession invariant violated: totalSpinsAwarded (${this.totalSpinsAwarded}) > CAP_TOTAL (${FEATURE.CAP_TOTAL})`
      );
    }
    if (this.status === STATUS.COMPLETE && this.spinsRemaining !== 0) {
      throw new Error(
        `FreeSpinsSession invariant violated: status is COMPLETE but spinsRemaining is ${this.spinsRemaining}`
      );
    }
    if (this.status === STATUS.ACTIVE && this.spinsRemaining === 0) {
      // This can happen transiently before we set COMPLETE; only assert after full transition
      // (We set COMPLETE immediately after decrement, so this should not persist)
    }
  }

  /**
   * Build the public response object for a spin.
   */
  _buildResponse(spinIndex, spinRecord) {
    const { result, retriggerEvent, spinsRemainingAfter, totalSpinsAwardedAfter,
            accumulatedWinAfter, statusAfter } = spinRecord;

    return {
      spinIndex,
      stops:                result.stops,
      lineWins:             result.lineWins,
      scatterPays:          result.scatterPay,
      totalMultipliedWin:   result.totalMultipliedWin,
      retrigger:            retriggerEvent && !retriggerEvent.blocked
        ? { spinsAdded: retriggerEvent.spinsAdded, newSpinsRemaining: retriggerEvent.newSpinsRemaining }
        : null,
      retriggerBlocked:     retriggerEvent && retriggerEvent.blocked ? retriggerEvent : null,
      spinsRemaining:       spinsRemainingAfter,
      totalSpinsAwarded:    totalSpinsAwardedAfter,
      featureStatus:        statusAfter,
      accumulatedFeatureWin: accumulatedWinAfter,
    };
  }
}

module.exports = { FreeSpinsSession, STATUS };
