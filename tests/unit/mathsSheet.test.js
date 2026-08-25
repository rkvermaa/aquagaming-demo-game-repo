/**
 * tests/unit/mathsSheet.test.js
 * Unit tests for the maths sheet declarations.
 */

'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const {
  SYM, BASE_STRIPS, FREE_STRIPS, PAYTABLE, SCATTER_PAYS, FEATURE, PAYLINES, MATHS_VERSION,
} = require('../../src/maths/mathsSheet');

describe('mathsSheet', () => {
  it('declares exactly 5 base reel strips', () => {
    assert.equal(BASE_STRIPS.length, 5);
  });

  it('declares exactly 5 free reel strips', () => {
    assert.equal(FREE_STRIPS.length, 5);
  });

  it('each base strip has at least 10 stops', () => {
    for (const strip of BASE_STRIPS) {
      assert.ok(strip.length >= 10, `strip too short: ${strip.length}`);
    }
  });

  it('each free strip has at least 10 stops', () => {
    for (const strip of FREE_STRIPS) {
      assert.ok(strip.length >= 10, `strip too short: ${strip.length}`);
    }
  });

  it('SCATTER appears on all 5 base reels', () => {
    for (let r = 0; r < 5; r++) {
      assert.ok(
        BASE_STRIPS[r].includes(SYM.SCATTER),
        `SCATTER missing from base reel ${r + 1}`
      );
    }
  });

  it('SCATTER appears on all 5 free reels', () => {
    for (let r = 0; r < 5; r++) {
      assert.ok(
        FREE_STRIPS[r].includes(SYM.SCATTER),
        `SCATTER missing from free reel ${r + 1}`
      );
    }
  });

  it('WILD appears on all 5 base reels', () => {
    for (let r = 0; r < 5; r++) {
      assert.ok(
        BASE_STRIPS[r].includes(SYM.WILD),
        `WILD missing from base reel ${r + 1}`
      );
    }
  });

  it('paytable has entries for all non-scatter, non-wild symbols', () => {
    // STONE is a filler symbol with no paytable entry (by design)
    const expected = [SYM.WILD, SYM.JAGUAR, SYM.EAGLE, SYM.SERPENT, SYM.MASK, SYM.COIN, SYM.GEM];
    for (const sym of expected) {
      assert.ok(PAYTABLE[sym], `missing paytable entry for ${sym}`);
      assert.ok(PAYTABLE[sym][3] > 0, `${sym} 3-of-a-kind pay must be > 0`);
      assert.ok(PAYTABLE[sym][4] > PAYTABLE[sym][3], `${sym} 4-of-a-kind must pay more than 3`);
      assert.ok(PAYTABLE[sym][5] > PAYTABLE[sym][4], `${sym} 5-of-a-kind must pay more than 4`);
    }
    // STONE is intentionally absent from the paytable (filler symbol)
    assert.equal(PAYTABLE[SYM.STONE], undefined, 'STONE must not have a paytable entry');
  });

  it('scatter pays are defined for 3, 4, 5', () => {
    assert.ok(SCATTER_PAYS[3] > 0);
    assert.ok(SCATTER_PAYS[4] > SCATTER_PAYS[3]);
    assert.ok(SCATTER_PAYS[5] > SCATTER_PAYS[4]);
  });

  it('feature constants are correct', () => {
    assert.equal(FEATURE.INITIAL_AWARD,   10);
    assert.equal(FEATURE.RETRIGGER_AWARD, 5);
    assert.equal(FEATURE.CAP_TOTAL,       30);
    assert.equal(FEATURE.MULTIPLIER,      2);
    assert.equal(FEATURE.PAYLINES,        20);
    assert.equal(FEATURE.REELS,           5);
    assert.equal(FEATURE.ROWS,            3);
    assert.equal(FEATURE.TOTAL_BET,       FEATURE.LINE_BET * FEATURE.PAYLINES);
  });

  it('declares exactly 20 paylines', () => {
    assert.equal(PAYLINES.length, 20);
  });

  it('each payline has exactly 5 row indices in [0,2]', () => {
    for (const pl of PAYLINES) {
      assert.equal(pl.length, 5);
      for (const row of pl) {
        assert.ok(row >= 0 && row <= 2, `row index out of range: ${row}`);
      }
    }
  });

  it('maths version is a semver string', () => {
    assert.match(MATHS_VERSION, /^\d+\.\d+\.\d+$/);
  });
});
