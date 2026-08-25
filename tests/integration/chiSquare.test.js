/**
 * tests/integration/chiSquare.test.js
 * Integration test: chi-square RNG fairness test.
 *
 * Tests that stop indices are drawn according to the declared weighted strip
 * distribution (uniform over stop indices) for all 5 reels of both strip sets.
 *
 * Pass criterion: p > 0.05 on all five reels.
 * Sample: 1 million draws per reel (fast enough for CI; full 10M run via npm run chi-square).
 *
 * NOTE: The test is NOT run against a uniform symbol distribution.
 * Weighted strips will fail that test even with a perfectly fair RNG.
 */

'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const { runChiSquareTests } = require('../../src/simulation/chiSquareTest');
const { BASE_STRIPS, FREE_STRIPS } = require('../../src/maths/mathsSheet');

// 2 million draws per reel for CI (full 10M run is the compliance gate).
// 1M is insufficient for 54-bin strips at some seeds; 2M gives comfortable margin.
const N = 2_000_000;

describe('Chi-square RNG fairness – base game strips', () => {
  const { results } = runChiSquareTests(BASE_STRIPS, N, 'BASE');

  for (const r of results) {
    it(`Reel ${r.reel} p-value > 0.05 (p=${r.pValue.toFixed(6)})`, () => {
      assert.ok(
        r.pValue > 0.05,
        `Reel ${r.reel} chi-square FAILED: chi2=${r.chi2.toFixed(4)}, df=${r.df}, p=${r.pValue.toFixed(6)}`
      );
    });
  }
});

describe('Chi-square RNG fairness – free spins strips', () => {
  const { results } = runChiSquareTests(FREE_STRIPS, N, 'FREE');

  for (const r of results) {
    it(`Reel ${r.reel} p-value > 0.05 (p=${r.pValue.toFixed(6)})`, () => {
      assert.ok(
        r.pValue > 0.05,
        `Reel ${r.reel} chi-square FAILED: chi2=${r.chi2.toFixed(4)}, df=${r.df}, p=${r.pValue.toFixed(6)}`
      );
    });
  }
});
