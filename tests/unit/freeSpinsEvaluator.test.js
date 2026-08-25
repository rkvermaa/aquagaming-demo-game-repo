/**
 * tests/unit/freeSpinsEvaluator.test.js
 * Unit tests for the free-spins evaluator.
 *
 * Verifies:
 *   - 2× multiplier applied to all wins (line wins and scatter pays)
 *   - multipliedWin == rawWin × 2 for every win
 *   - Retrigger signal emitted when scatter_count >= 3
 *   - applyMultiplier is the single application point
 */

'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const { evaluateFreeSpin, applyMultiplier } = require('../../src/engine/freeSpinsEvaluator');
const { createRng } = require('../../src/engine/rng');
const { FEATURE } = require('../../src/maths/mathsSheet');

describe('applyMultiplier', () => {
  it('multiplies by exactly 2', () => {
    assert.equal(applyMultiplier(0),   0);
    assert.equal(applyMultiplier(10),  20);
    assert.equal(applyMultiplier(100), 200);
    assert.equal(applyMultiplier(1),   2);
  });

  it('multiplier constant is 2', () => {
    assert.equal(FEATURE.MULTIPLIER, 2);
  });
});

describe('evaluateFreeSpin', () => {
  it('returns a result with the expected shape', () => {
    const rng = createRng(42);
    const result = evaluateFreeSpin(rng);
    assert.ok(Array.isArray(result.stops));
    assert.equal(result.stops.length, 5);
    assert.ok(Array.isArray(result.window));
    assert.equal(result.window.length, 5);
    assert.ok(Array.isArray(result.lineWins));
    assert.ok(typeof result.scatterPay === 'object');
    assert.ok(typeof result.totalRawWin === 'number');
    assert.ok(typeof result.totalMultipliedWin === 'number');
  });

  it('totalMultipliedWin === totalRawWin × 2', () => {
    const rng = createRng(42);
    for (let i = 0; i < 200; i++) {
      const result = evaluateFreeSpin(rng);
      assert.equal(
        result.totalMultipliedWin,
        result.totalRawWin * 2,
        `spin ${i}: multiplied win mismatch`
      );
    }
  });

  it('each line win has multipliedWin === rawWin × 2', () => {
    const rng = createRng(99);
    for (let i = 0; i < 500; i++) {
      const result = evaluateFreeSpin(rng);
      for (const lw of result.lineWins) {
        assert.equal(lw.multipliedWin, lw.rawWin * 2, `line win multiplier mismatch on spin ${i}`);
      }
    }
  });

  it('scatter pay has multipliedWin === rawWin × 2', () => {
    const rng = createRng(55);
    for (let i = 0; i < 500; i++) {
      const result = evaluateFreeSpin(rng);
      assert.equal(
        result.scatterPay.multipliedWin,
        result.scatterPay.rawWin * 2,
        `scatter pay multiplier mismatch on spin ${i}`
      );
    }
  });

  it('emits retriggerSignal when scatter_count >= 3', () => {
    // Run many spins and verify retriggerSignal is consistent with scatterCount
    const rng = createRng(1234);
    let foundRetrigger = false;
    for (let i = 0; i < 5000; i++) {
      const result = evaluateFreeSpin(rng);
      if (result.scatterCount >= 3) {
        assert.ok(result.retriggerSignal, `expected retriggerSignal for scatterCount=${result.scatterCount}`);
        assert.equal(result.retriggerSignal.scatterCount, result.scatterCount);
        foundRetrigger = true;
      } else {
        assert.equal(result.retriggerSignal, null, `unexpected retriggerSignal for scatterCount=${result.scatterCount}`);
      }
    }
    // With 5000 spins we should see at least one retrigger
    assert.ok(foundRetrigger, 'no retrigger observed in 5000 spins – check scatter frequency');
  });

  it('is deterministic from the same RNG state', () => {
    const rng1 = createRng(777);
    const rng2 = createRng(777);
    const r1 = evaluateFreeSpin(rng1);
    const r2 = evaluateFreeSpin(rng2);
    assert.deepEqual(r1.stops, r2.stops);
    assert.equal(r1.totalMultipliedWin, r2.totalMultipliedWin);
  });
});
