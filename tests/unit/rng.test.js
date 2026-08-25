/**
 * tests/unit/rng.test.js
 * Unit tests for the RNG module.
 */

'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const { createRng, drawStop, drawStops } = require('../../src/engine/rng');
const { BASE_STRIPS } = require('../../src/maths/mathsSheet');

describe('createRng', () => {
  it('produces deterministic output from the same seed', () => {
    const rng1 = createRng(42);
    const rng2 = createRng(42);
    for (let i = 0; i < 100; i++) {
      assert.equal(rng1.next(), rng2.next());
    }
  });

  it('produces different output from different seeds', () => {
    const rng1 = createRng(1);
    const rng2 = createRng(2);
    let same = 0;
    for (let i = 0; i < 100; i++) {
      if (rng1.next() === rng2.next()) same++;
    }
    assert.ok(same < 10, 'too many collisions between different seeds');
  });

  it('nextInt returns values in [0, n)', () => {
    const rng = createRng(99);
    for (let n = 1; n <= 100; n++) {
      for (let i = 0; i < 20; i++) {
        const v = rng.nextInt(n);
        assert.ok(v >= 0 && v < n, `nextInt(${n}) returned ${v}`);
      }
    }
  });

  it('nextInt(1) always returns 0', () => {
    const rng = createRng(7);
    for (let i = 0; i < 10; i++) {
      assert.equal(rng.nextInt(1), 0);
    }
  });

  it('getState / setState enables exact replay', () => {
    const rng = createRng(12345);
    // Advance a bit
    for (let i = 0; i < 50; i++) rng.next();
    const state = rng.getState();
    const seq1 = Array.from({ length: 20 }, () => rng.next());
    // Restore and replay
    rng.setState(state);
    const seq2 = Array.from({ length: 20 }, () => rng.next());
    assert.deepEqual(seq1, seq2);
  });
});

describe('drawStop', () => {
  it('returns a valid stop index for each reel', () => {
    const rng = createRng(0);
    for (const strip of BASE_STRIPS) {
      for (let i = 0; i < 100; i++) {
        const stop = drawStop(rng, strip);
        assert.ok(stop >= 0 && stop < strip.length, `stop ${stop} out of range [0, ${strip.length})`);
      }
    }
  });
});

describe('drawStops', () => {
  it('returns 5 stop indices for 5 strips', () => {
    const rng = createRng(0);
    const stops = drawStops(rng, BASE_STRIPS);
    assert.equal(stops.length, 5);
    for (let r = 0; r < 5; r++) {
      assert.ok(stops[r] >= 0 && stops[r] < BASE_STRIPS[r].length);
    }
  });

  it('is deterministic from the same RNG state', () => {
    const rng1 = createRng(777);
    const rng2 = createRng(777);
    assert.deepEqual(drawStops(rng1, BASE_STRIPS), drawStops(rng2, BASE_STRIPS));
  });
});
