/**
 * tests/integration/sessionRepository.test.js
 * Integration tests for session persistence and reconnect.
 */

'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const { SessionRepository } = require('../../src/persistence/sessionRepository');
const { FreeSpinsSession, STATUS } = require('../../src/engine/freeSpinsSession');

function makeSession(seed = 42) {
  return new FreeSpinsSession({
    sessionId:    `session-${seed}`,
    gameRoundId:  `round-${seed}`,
    playerId:     'player-1',
    jurisdiction: 'UKGC',
    rngSeed:      seed,
  });
}

describe('SessionRepository', () => {
  it('save and load round-trips a session', () => {
    const repo = new SessionRepository();
    const s = makeSession(1);
    s.playFreeSpin(0);
    repo.save(s);

    const loaded = repo.load(s.sessionId);
    assert.ok(loaded);
    assert.equal(loaded.sessionId,         s.sessionId);
    assert.equal(loaded.spinsRemaining,    s.spinsRemaining);
    assert.equal(loaded.totalSpinsAwarded, s.totalSpinsAwarded);
    assert.equal(loaded.accumulatedWin,    s.accumulatedWin);
    assert.equal(loaded.status,            s.status);
  });

  it('load returns null for unknown sessionId', () => {
    const repo = new SessionRepository();
    assert.equal(repo.load('nonexistent'), null);
  });

  it('has() returns true after save, false before', () => {
    const repo = new SessionRepository();
    const s = makeSession(2);
    assert.equal(repo.has(s.sessionId), false);
    repo.save(s);
    assert.equal(repo.has(s.sessionId), true);
  });

  it('remove() deletes the session', () => {
    const repo = new SessionRepository();
    const s = makeSession(3);
    repo.save(s);
    repo.remove(s.sessionId);
    assert.equal(repo.has(s.sessionId), false);
    assert.equal(repo.load(s.sessionId), null);
  });

  it('loaded session continues play correctly (reconnect scenario)', () => {
    const repo = new SessionRepository();
    const s = makeSession(10);

    // Play 3 spins
    s.playFreeSpin(0);
    s.playFreeSpin(1);
    s.playFreeSpin(2);
    repo.save(s);

    // Simulate reconnect: load from repo
    const reconnected = repo.load(s.sessionId);
    assert.equal(reconnected.spinsRemaining,    s.spinsRemaining);
    assert.equal(reconnected.totalSpinsAwarded, s.totalSpinsAwarded);
    assert.equal(reconnected.accumulatedWin,    s.accumulatedWin);

    // Continue play from spin 3
    const r = reconnected.playFreeSpin(3);
    assert.equal(r.spinIndex, 3);
  });

  it('reconnected session produces identical results to original', () => {
    const repo = new SessionRepository();
    const s1 = makeSession(20);
    s1.playFreeSpin(0);
    s1.playFreeSpin(1);
    repo.save(s1);

    const s2 = repo.load(s1.sessionId);
    const r1 = s1.playFreeSpin(2);
    const r2 = s2.playFreeSpin(2);

    assert.deepEqual(r1.stops, r2.stops);
    assert.equal(r1.totalMultipliedWin, r2.totalMultipliedWin);
    assert.equal(r1.spinsRemaining,     r2.spinsRemaining);
  });

  it('save is idempotent: overwriting with same state is safe', () => {
    const repo = new SessionRepository();
    const s = makeSession(5);
    repo.save(s);
    repo.save(s); // overwrite
    const loaded = repo.load(s.sessionId);
    assert.equal(loaded.sessionId, s.sessionId);
  });
});
