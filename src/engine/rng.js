/**
 * rng.js
 * ======
 * RNG sampling layer.
 *
 * Responsibilities:
 *   - Draw one stop index per reel from the declared strip (uniform over stop indices).
 *   - Expose a seeded PRNG so that every draw is deterministic and reproducible.
 *   - The chi-square test calls drawStop() in isolation against the declared distribution.
 *
 * The PRNG is a 64-bit xoshiro128** implemented in 32-bit arithmetic (pure JS,
 * no native dependencies). It is seeded with a 32-bit integer; for production
 * use a CSPRNG-seeded 128-bit state. The algorithm is used here because it is
 * fast, statistically excellent, and fully deterministic from a stored seed.
 *
 * NOTE: This module does NOT do I/O and holds no game state. It is a pure
 * function of its inputs so the chi-square harness can call it in isolation.
 */

'use strict';

// ---------------------------------------------------------------------------
// xoshiro128** PRNG
// State: four 32-bit unsigned integers [s0, s1, s2, s3]
// ---------------------------------------------------------------------------

function rotl(x, k) {
  return ((x << k) | (x >>> (32 - k))) >>> 0;
}

/**
 * Create a seeded PRNG instance.
 * @param {number} seed – 32-bit unsigned integer seed
 * @returns {{ next: () => number, clone: () => object }}
 */
function createRng(seed) {
  // Splitmix32 to expand a single 32-bit seed into 128-bit state
  function splitmix32(s) {
    s = (s + 0x9e3779b9) >>> 0;
    s = Math.imul(s ^ (s >>> 16), 0x85ebca6b) >>> 0;
    s = Math.imul(s ^ (s >>> 13), 0xc2b2ae35) >>> 0;
    return (s ^ (s >>> 16)) >>> 0;
  }

  let s0 = splitmix32(seed >>> 0);
  let s1 = splitmix32(s0);
  let s2 = splitmix32(s1);
  let s3 = splitmix32(s2);

  // Ensure non-zero state
  if (s0 === 0 && s1 === 0 && s2 === 0 && s3 === 0) s0 = 1;

  /**
   * Returns the next 32-bit unsigned integer.
   */
  function next() {
    const result = Math.imul(rotl(Math.imul(s1, 5) >>> 0, 7), 9) >>> 0;
    const t = (s1 << 9) >>> 0;
    s2 = (s2 ^ s0) >>> 0;
    s3 = (s3 ^ s1) >>> 0;
    s1 = (s1 ^ s2) >>> 0;
    s0 = (s0 ^ s3) >>> 0;
    s2 = (s2 ^ t) >>> 0;
    s3 = rotl(s3, 11);
    return result;
  }

  /**
   * Returns a float in [0, 1).
   */
  function nextFloat() {
    return (next() >>> 0) / 4294967296;
  }

  /**
   * Returns an integer in [0, n).
   * Uses rejection sampling to avoid modulo bias.
   * @param {number} n – exclusive upper bound (must be > 0)
   */
  function nextInt(n) {
    if (n <= 0) throw new RangeError('n must be > 0');
    if (n === 1) return 0;
    // Rejection sampling: threshold = 2^32 - (2^32 % n)
    const threshold = ((-n >>> 0) % n) >>> 0; // = (2^32 % n)
    let r;
    do {
      r = next();
    } while (r < threshold);
    return (r % n) >>> 0;
  }

  /**
   * Snapshot the current state for serialisation / replay.
   */
  function getState() {
    return { s0, s1, s2, s3 };
  }

  /**
   * Restore state from a snapshot.
   */
  function setState(state) {
    s0 = state.s0 >>> 0;
    s1 = state.s1 >>> 0;
    s2 = state.s2 >>> 0;
    s3 = state.s3 >>> 0;
  }

  return { next, nextFloat, nextInt, getState, setState };
}

// ---------------------------------------------------------------------------
// Stop drawing
// ---------------------------------------------------------------------------

/**
 * Draw one stop index for a single reel.
 * The stop index is drawn uniformly from [0, strip.length).
 * The chi-square test is run against this uniform-over-stops distribution.
 *
 * @param {object} rng   – PRNG instance from createRng()
 * @param {Array}  strip – the reel strip array (from mathsSheet)
 * @returns {number} stop index in [0, strip.length)
 */
function drawStop(rng, strip) {
  return rng.nextInt(strip.length);
}

/**
 * Draw stop indices for all 5 reels.
 * @param {object} rng    – PRNG instance
 * @param {Array}  strips – array of 5 strip arrays
 * @returns {number[]} array of 5 stop indices
 */
function drawStops(rng, strips) {
  return strips.map(strip => drawStop(rng, strip));
}

module.exports = { createRng, drawStop, drawStops };
