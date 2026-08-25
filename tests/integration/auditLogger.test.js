/**
 * tests/integration/auditLogger.test.js
 * Integration tests for the audit logger.
 *
 * Verifies:
 *   - All event types are written
 *   - Fields are correct per event type
 *   - Deterministic replay from stored seeds
 */

'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const { AuditLogger, EVENT_TYPES } = require('../../src/audit/auditLogger');
const { FreeSpinsSession, STATUS } = require('../../src/engine/freeSpinsSession');

function makeSession(seed = 42) {
  return new FreeSpinsSession({
    sessionId:    `audit-session-${seed}`,
    gameRoundId:  `audit-round-${seed}`,
    playerId:     'player-audit',
    jurisdiction: 'UKGC',
    rngSeed:      seed,
  });
}

describe('AuditLogger – event writing', () => {
  it('logs FEATURE_TRIGGERED with required fields', () => {
    const logger = new AuditLogger({ silent: true });
    logger.logFeatureTriggered({
      gameRoundId:  'r1',
      sessionId:    's1',
      playerId:     'p1',
      jurisdiction: 'UKGC',
      triggerStops: [1, 2, 3, 4, 5],
      scatterCount: 3,
      spinsAwarded: 10,
      rngSeed:      12345,
    });
    const records = logger.getRecordsByEvent(EVENT_TYPES.FEATURE_TRIGGERED);
    assert.equal(records.length, 1);
    const r = records[0];
    assert.equal(r.scatterCount, 3);
    assert.equal(r.spinsAwarded, 10);
    assert.ok(r.timestamp);
  });

  it('logs FREE_SPIN_PLAYED with required fields', () => {
    const logger = new AuditLogger({ silent: true });
    logger.logFreeSpinPlayed({
      gameRoundId:        'r1',
      sessionId:          's1',
      playerId:           'p1',
      jurisdiction:       'UKGC',
      spinIndex:          0,
      stops:              [1, 2, 3, 4, 5],
      lineWins:           [],
      scatterPays:        { count: 0, rawWin: 0, multipliedWin: 0 },
      rawWin:             0,
      multipliedWin:      0,
      spinsRemainingAfter: 9,
    });
    const records = logger.getRecordsByEvent(EVENT_TYPES.FREE_SPIN_PLAYED);
    assert.equal(records.length, 1);
    assert.equal(records[0].spinIndex, 0);
    assert.equal(records[0].spinsRemainingAfter, 9);
  });

  it('logs RETRIGGER with required fields', () => {
    const logger = new AuditLogger({ silent: true });
    logger.logRetrigger({
      gameRoundId:          'r1',
      sessionId:            's1',
      playerId:             'p1',
      jurisdiction:         'UKGC',
      spinIndex:            3,
      scatterCount:         3,
      spinsAdded:           5,
      newSpinsRemaining:    12,
      newTotalSpinsAwarded: 15,
    });
    const records = logger.getRecordsByEvent(EVENT_TYPES.RETRIGGER);
    assert.equal(records.length, 1);
    assert.equal(records[0].spinsAdded, 5);
  });

  it('logs RETRIGGER_BLOCKED with reason CAP_REACHED', () => {
    const logger = new AuditLogger({ silent: true });
    logger.logRetriggerBlocked({
      gameRoundId:  'r1',
      sessionId:    's1',
      playerId:     'p1',
      jurisdiction: 'UKGC',
      spinIndex:    5,
      scatterCount: 3,
      reason:       'CAP_REACHED',
    });
    const records = logger.getRecordsByEvent(EVENT_TYPES.RETRIGGER_BLOCKED);
    assert.equal(records.length, 1);
    assert.equal(records[0].reason, 'CAP_REACHED');
  });

  it('logs FEATURE_COMPLETE with required fields', () => {
    const logger = new AuditLogger({ silent: true });
    logger.logFeatureComplete({
      gameRoundId:         'r1',
      sessionId:           's1',
      playerId:            'p1',
      jurisdiction:        'UKGC',
      totalSpinsPlayed:    10,
      totalFeatureWin:     200,
      finalAccumulatedWin: 200,
    });
    const records = logger.getRecordsByEvent(EVENT_TYPES.FEATURE_COMPLETE);
    assert.equal(records.length, 1);
    assert.equal(records[0].totalSpinsPlayed, 10);
  });

  it('clear() removes all records', () => {
    const logger = new AuditLogger({ silent: true });
    logger.logFeatureComplete({
      gameRoundId: 'r1', sessionId: 's1', playerId: 'p1', jurisdiction: 'UKGC',
      totalSpinsPlayed: 10, totalFeatureWin: 0, finalAccumulatedWin: 0,
    });
    logger.clear();
    assert.equal(logger.getRecords().length, 0);
  });
});

describe('AuditLogger – deterministic replay', () => {
  it('replaying from stored RNG seed sequence produces identical stops', () => {
    const { createRng } = require('../../src/engine/rng');
    const { evaluateFreeSpin } = require('../../src/engine/freeSpinsEvaluator');

    const seed = 0xABCD1234;
    const session = makeSession(seed);

    // Play 5 spins and record stops
    const originalStops = [];
    for (let i = 0; i < 5 && session.status === STATUS.ACTIVE; i++) {
      const r = session.playFreeSpin(i);
      originalStops.push(r.stops);
    }

    // Replay from stored RNG seed sequence
    // The first entry in rngSeedSequence is the initial seed
    const initialSeed = session.rngSeedSequence[0];
    const replayRng = createRng(initialSeed);

    // Skip the initial seed expansion (same as session constructor does)
    // Then replay each spin using the stored RNG states
    const replayStops = [];
    for (let i = 1; i <= originalStops.length; i++) {
      const state = session.rngSeedSequence[i];
      if (state && typeof state === 'object' && 's0' in state) {
        replayRng.setState(state);
        const result = evaluateFreeSpin(replayRng);
        replayStops.push(result.stops);
      }
    }

    // Verify replay matches original
    for (let i = 0; i < replayStops.length; i++) {
      assert.deepEqual(replayStops[i], originalStops[i], `spin ${i} stops mismatch`);
    }
  });
});
