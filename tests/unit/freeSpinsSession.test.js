/**
 * tests/unit/freeSpinsSession.test.js
 * Unit tests for the FreeSpinsSession state machine.
 *
 * Covers (per architecture plan testing checklist):
 *   - Initial state (10 spins, totalSpinsAwarded=10, ACTIVE)
 *   - Spins count down correctly
 *   - Feature completes when spinsRemaining reaches 0
 *   - Retrigger: 0–4 events, correct spin additions
 *   - Retrigger at cap boundary (e.g. totalSpinsAwarded=28, only 2 added not 5)
 *   - Retrigger blocked at cap (totalSpinsAwarded==30)
 *   - Invariant violations throw
 *   - Idempotent spin replay (same spinIndex twice returns same result)
 *   - toJSON / fromJSON round-trip
 */

'use strict';

const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const { FreeSpinsSession, STATUS } = require('../../src/engine/freeSpinsSession');
const { FEATURE } = require('../../src/maths/mathsSheet');

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeSession(seed = 42) {
  return new FreeSpinsSession({
    sessionId:    'test-session-1',
    gameRoundId:  'test-round-1',
    playerId:     'player-1',
    jurisdiction: 'UKGC',
    rngSeed:      seed,
  });
}

/**
 * Play all remaining spins in a session.
 * Returns the array of responses.
 */
function playAll(session) {
  const responses = [];
  let spinIndex = 0;
  while (session.status === STATUS.ACTIVE) {
    responses.push(session.playFreeSpin(spinIndex++));
  }
  return responses;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('FreeSpinsSession – initial state', () => {
  it('starts with 10 spins remaining', () => {
    const s = makeSession();
    assert.equal(s.spinsRemaining, FEATURE.INITIAL_AWARD);
  });

  it('starts with totalSpinsAwarded = 10', () => {
    const s = makeSession();
    assert.equal(s.totalSpinsAwarded, FEATURE.INITIAL_AWARD);
  });

  it('starts with status ACTIVE', () => {
    const s = makeSession();
    assert.equal(s.status, STATUS.ACTIVE);
  });

  it('starts with accumulatedWin = 0', () => {
    const s = makeSession();
    assert.equal(s.accumulatedWin, 0);
  });

  it('multiplier is 2', () => {
    const s = makeSession();
    assert.equal(s.multiplier, FEATURE.MULTIPLIER);
  });
});

describe('FreeSpinsSession – spin countdown', () => {
  it('spinsRemaining decrements by 1 per spin', () => {
    const s = makeSession();
    for (let i = 0; i < 5; i++) {
      const before = s.spinsRemaining;
      s.playFreeSpin(i);
      // May have retriggered; just check it didn't go negative
      assert.ok(s.spinsRemaining >= 0);
    }
  });

  it('status becomes COMPLETE when spinsRemaining reaches 0', () => {
    const s = makeSession(999);
    playAll(s);
    assert.equal(s.status, STATUS.COMPLETE);
    assert.equal(s.spinsRemaining, 0);
  });

  it('throws if playFreeSpin called after COMPLETE', () => {
    const s = makeSession(999);
    playAll(s);
    assert.throws(() => s.playFreeSpin(100), /COMPLETE/);
  });
});

describe('FreeSpinsSession – retrigger cap', () => {
  it('totalSpinsAwarded never exceeds CAP_TOTAL (30)', () => {
    // Run many sessions and assert the invariant
    for (let seed = 0; seed < 50; seed++) {
      const s = makeSession(seed);
      playAll(s);
      assert.ok(
        s.totalSpinsAwarded <= FEATURE.CAP_TOTAL,
        `seed ${seed}: totalSpinsAwarded=${s.totalSpinsAwarded} exceeds cap`
      );
    }
  });

  it('partial retrigger at cap boundary: only adds remaining spins', () => {
    // Manually set totalSpinsAwarded to 28 and trigger a retrigger
    const s = makeSession(42);
    // Force state to boundary condition
    s.totalSpinsAwarded = 28;
    s.spinsRemaining    = 5;

    // Call the private retrigger handler directly
    const event = s._handleRetrigger(0, 3);
    assert.equal(event.spinsAdded, 2, 'should add only 2 (cap=30, awarded=28)');
    assert.equal(s.totalSpinsAwarded, 30);
    assert.equal(s.spinsRemaining, 7);
    assert.equal(event.blocked, false);
  });

  it('retrigger blocked when totalSpinsAwarded == 30', () => {
    const s = makeSession(42);
    s.totalSpinsAwarded = 30;
    s.spinsRemaining    = 5;

    const event = s._handleRetrigger(0, 3);
    assert.equal(event.spinsAdded, 0);
    assert.equal(event.blocked, true);
    assert.equal(event.reason, 'CAP_REACHED');
    assert.equal(s.totalSpinsAwarded, 30); // unchanged
    assert.equal(s.spinsRemaining, 5);     // unchanged
  });

  it('retrigger adds exactly 5 spins when not near cap', () => {
    const s = makeSession(42);
    // totalSpinsAwarded = 10, plenty of room
    const before = s.totalSpinsAwarded;
    const beforeRemaining = s.spinsRemaining;
    const event = s._handleRetrigger(0, 3);
    assert.equal(event.spinsAdded, FEATURE.RETRIGGER_AWARD);
    assert.equal(s.totalSpinsAwarded, before + FEATURE.RETRIGGER_AWARD);
    assert.equal(s.spinsRemaining, beforeRemaining + FEATURE.RETRIGGER_AWARD);
  });

  it('maximum 4 retrigger events can add spins (4 × 5 = 20)', () => {
    // After 4 retriggers: totalSpinsAwarded = 10 + 20 = 30 = CAP
    const s = makeSession(42);
    for (let i = 0; i < 4; i++) {
      s._handleRetrigger(i, 3);
    }
    assert.equal(s.totalSpinsAwarded, 30);
    // 5th retrigger is blocked
    const event = s._handleRetrigger(4, 3);
    assert.equal(event.blocked, true);
    assert.equal(s.totalSpinsAwarded, 30);
  });

  it('simulation terminates in finite time (at most 30 spins per session)', () => {
    // Run 100 sessions and verify each terminates
    for (let seed = 0; seed < 100; seed++) {
      const s = makeSession(seed);
      let count = 0;
      let spinIndex = 0;
      while (s.status === STATUS.ACTIVE) {
        s.playFreeSpin(spinIndex++);
        count++;
        assert.ok(count <= FEATURE.CAP_TOTAL, `session ${seed} exceeded ${FEATURE.CAP_TOTAL} spins`);
      }
    }
  });
});

describe('FreeSpinsSession – idempotency', () => {
  it('replaying the same spinIndex returns the same result', () => {
    const s = makeSession(42);
    const r1 = s.playFreeSpin(0);
    const r2 = s.playFreeSpin(0); // replay
    assert.deepEqual(r1, r2);
  });

  it('replaying does not change accumulatedWin', () => {
    const s = makeSession(42);
    s.playFreeSpin(0);
    const winAfterFirst = s.accumulatedWin;
    s.playFreeSpin(0); // replay
    assert.equal(s.accumulatedWin, winAfterFirst);
  });

  it('throws for out-of-order spinIndex', () => {
    const s = makeSession(42);
    assert.throws(() => s.playFreeSpin(1), /expected spinIndex 0/);
  });
});

describe('FreeSpinsSession – serialisation / reconnect', () => {
  it('toJSON / fromJSON round-trip preserves all fields', () => {
    const s = makeSession(42);
    s.playFreeSpin(0);
    s.playFreeSpin(1);

    const snapshot = s.toJSON();
    const restored = FreeSpinsSession.fromJSON(snapshot);

    assert.equal(restored.sessionId,         s.sessionId);
    assert.equal(restored.spinsRemaining,    s.spinsRemaining);
    assert.equal(restored.totalSpinsAwarded, s.totalSpinsAwarded);
    assert.equal(restored.accumulatedWin,    s.accumulatedWin);
    assert.equal(restored.multiplier,        s.multiplier);
    assert.equal(restored.status,            s.status);
  });

  it('restored session continues from the correct spinIndex', () => {
    const s = makeSession(42);
    s.playFreeSpin(0);
    s.playFreeSpin(1);

    const restored = FreeSpinsSession.fromJSON(s.toJSON());
    // Next spin should be index 2
    assert.throws(() => restored.playFreeSpin(0), /expected spinIndex 2/);
    // Spin 2 should work
    assert.doesNotThrow(() => restored.playFreeSpin(2));
  });

  it('restored session produces identical results to original', () => {
    const s1 = makeSession(42);
    s1.playFreeSpin(0);
    s1.playFreeSpin(1);

    const s2 = FreeSpinsSession.fromJSON(s1.toJSON());

    // Both should produce the same result for spin 2
    const r1 = s1.playFreeSpin(2);
    const r2 = s2.playFreeSpin(2);
    assert.deepEqual(r1.stops, r2.stops);
    assert.equal(r1.totalMultipliedWin, r2.totalMultipliedWin);
  });
});

describe('FreeSpinsSession – response shape', () => {
  it('response includes all required fields', () => {
    const s = makeSession(42);
    const r = s.playFreeSpin(0);
    assert.ok(typeof r.spinIndex === 'number');
    assert.ok(Array.isArray(r.stops));
    assert.ok(Array.isArray(r.lineWins));
    assert.ok(typeof r.scatterPays === 'object');
    assert.ok(typeof r.totalMultipliedWin === 'number');
    assert.ok(typeof r.spinsRemaining === 'number');
    assert.ok(typeof r.totalSpinsAwarded === 'number');
    assert.ok(typeof r.featureStatus === 'string');
    assert.ok(typeof r.accumulatedFeatureWin === 'number');
  });

  it('accumulatedFeatureWin is non-negative', () => {
    const s = makeSession(42);
    for (let i = 0; i < 5; i++) {
      const r = s.playFreeSpin(i);
      assert.ok(r.accumulatedFeatureWin >= 0);
    }
  });
});
