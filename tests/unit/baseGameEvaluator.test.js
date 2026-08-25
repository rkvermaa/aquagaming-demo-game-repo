/**
 * tests/unit/baseGameEvaluator.test.js
 * Unit tests for the base-game evaluator.
 *
 * Tests use hand-computed windows to verify:
 *   - Left-to-right payline direction
 *   - Wild substitution (pays higher of wild-as-wild vs wild-as-symbol)
 *   - Scatter counting (anywhere in window)
 *   - Scatter pays on TOTAL BET (not line bet)
 *   - Free-spins trigger detection (3+ scatters)
 *   - No multiplier applied
 */

'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const { evaluateBaseGame, evaluatePayline, countScatters, evaluateScatterPay } = require('../../src/engine/baseGameEvaluator');
const { SYM, PAYTABLE, FEATURE, PAYLINES } = require('../../src/maths/mathsSheet');

// Helper: build a 5×3 window filled with a given symbol
function fillWindow(sym) {
  return Array.from({ length: 5 }, () => [sym, sym, sym]);
}

// Helper: build a window from a 2D array [reel][row]
function makeWindow(grid) {
  return grid;
}

describe('evaluatePayline', () => {
  it('pays 5-of-a-kind JAGUAR on middle row', () => {
    const window = fillWindow(SYM.JAGUAR);
    const payline = [1, 1, 1, 1, 1]; // middle row
    const result = evaluatePayline(window, payline);
    assert.equal(result.symbol, SYM.JAGUAR);
    assert.equal(result.count, 5);
    assert.equal(result.rawWin, PAYTABLE[SYM.JAGUAR][5] * FEATURE.LINE_BET);
  });

  it('pays 3-of-a-kind JAGUAR when reels 4 and 5 differ', () => {
    const window = [
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
      [SYM.STONE, SYM.STONE,  SYM.STONE],
      [SYM.STONE, SYM.STONE,  SYM.STONE],
    ];
    const payline = [1, 1, 1, 1, 1];
    const result = evaluatePayline(window, payline);
    assert.equal(result.symbol, SYM.JAGUAR);
    assert.equal(result.count, 3);
    assert.equal(result.rawWin, PAYTABLE[SYM.JAGUAR][3] * FEATURE.LINE_BET);
  });

  it('does NOT pay when run starts on reel 2 (not reel 1)', () => {
    const window = [
      [SYM.STONE, SYM.STONE,  SYM.STONE],
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
    ];
    const payline = [1, 1, 1, 1, 1];
    const result = evaluatePayline(window, payline);
    assert.equal(result.rawWin, 0);
  });

  it('wild substitutes for JAGUAR and pays the higher win', () => {
    // 3 wilds on reels 1-3, then JAGUAR on reels 4-5
    // Wild-as-wild: PAYTABLE[WILD][3]
    // Wild-as-JAGUAR: PAYTABLE[JAGUAR][5] (all 5 count as JAGUAR via wild sub)
    // Should pay whichever is higher
    const window = [
      [SYM.STONE, SYM.WILD,   SYM.STONE],
      [SYM.STONE, SYM.WILD,   SYM.STONE],
      [SYM.STONE, SYM.WILD,   SYM.STONE],
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
    ];
    const payline = [1, 1, 1, 1, 1];
    const result = evaluatePayline(window, payline);
    const wildPay   = PAYTABLE[SYM.WILD][3]   * FEATURE.LINE_BET;
    const jaguarPay = PAYTABLE[SYM.JAGUAR][5] * FEATURE.LINE_BET;
    assert.equal(result.rawWin, Math.max(wildPay, jaguarPay));
  });

  it('wild does NOT substitute for SCATTER', () => {
    // WILD on reel 1, SCATTER on reels 2-5 – should not form a SCATTER line
    const window = [
      [SYM.STONE, SYM.WILD,    SYM.STONE],
      [SYM.STONE, SYM.SCATTER, SYM.STONE],
      [SYM.STONE, SYM.SCATTER, SYM.STONE],
      [SYM.STONE, SYM.SCATTER, SYM.STONE],
      [SYM.STONE, SYM.SCATTER, SYM.STONE],
    ];
    const payline = [1, 1, 1, 1, 1];
    const result = evaluatePayline(window, payline);
    // SCATTER breaks the run; WILD alone (count=1) doesn't pay
    assert.equal(result.rawWin, 0);
  });

  it('pays 0 for 2-of-a-kind', () => {
    const window = [
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
      [SYM.STONE, SYM.STONE,  SYM.STONE],
      [SYM.STONE, SYM.STONE,  SYM.STONE],
      [SYM.STONE, SYM.STONE,  SYM.STONE],
    ];
    const payline = [1, 1, 1, 1, 1];
    const result = evaluatePayline(window, payline);
    assert.equal(result.rawWin, 0);
  });

  it('all-WILD line pays WILD 5-of-a-kind', () => {
    const window = fillWindow(SYM.WILD);
    const payline = [1, 1, 1, 1, 1];
    const result = evaluatePayline(window, payline);
    assert.equal(result.symbol, SYM.WILD);
    assert.equal(result.count, 5);
    assert.equal(result.rawWin, PAYTABLE[SYM.WILD][5] * FEATURE.LINE_BET);
  });
});

describe('countScatters', () => {
  it('counts 0 scatters in a window with no scatters', () => {
    assert.equal(countScatters(fillWindow(SYM.STONE)), 0);
  });

  it('counts scatters anywhere in the window', () => {
    const window = [
      [SYM.SCATTER, SYM.STONE,   SYM.STONE],
      [SYM.STONE,   SYM.SCATTER, SYM.STONE],
      [SYM.STONE,   SYM.STONE,   SYM.SCATTER],
      [SYM.STONE,   SYM.STONE,   SYM.STONE],
      [SYM.STONE,   SYM.STONE,   SYM.STONE],
    ];
    assert.equal(countScatters(window), 3);
  });

  it('counts up to 15 scatters (5 reels × 3 rows)', () => {
    assert.equal(countScatters(fillWindow(SYM.SCATTER)), 15);
  });
});

describe('evaluateScatterPay', () => {
  it('pays 0 for fewer than 3 scatters', () => {
    assert.equal(evaluateScatterPay(0), 0);
    assert.equal(evaluateScatterPay(1), 0);
    assert.equal(evaluateScatterPay(2), 0);
  });

  it('pays on TOTAL BET (not line bet) for 3+ scatters', () => {
    const { SCATTER_PAYS, FEATURE } = require('../../src/maths/mathsSheet');
    assert.equal(evaluateScatterPay(3), SCATTER_PAYS[3] * FEATURE.TOTAL_BET);
    assert.equal(evaluateScatterPay(4), SCATTER_PAYS[4] * FEATURE.TOTAL_BET);
    assert.equal(evaluateScatterPay(5), SCATTER_PAYS[5] * FEATURE.TOTAL_BET);
  });
});

describe('evaluateBaseGame – trigger detection', () => {
  function windowWithScatters(n) {
    // Place n scatters in the window (one per reel, middle row)
    const window = Array.from({ length: 5 }, () => [SYM.STONE, SYM.STONE, SYM.STONE]);
    for (let i = 0; i < n; i++) {
      window[i][1] = SYM.SCATTER;
    }
    return window;
  }

  it('does NOT trigger free spins for 0 scatters', () => {
    const result = evaluateBaseGame(windowWithScatters(0));
    assert.equal(result.triggerFreeSpins, null);
  });

  it('does NOT trigger free spins for 1 scatter', () => {
    const result = evaluateBaseGame(windowWithScatters(1));
    assert.equal(result.triggerFreeSpins, null);
  });

  it('does NOT trigger free spins for 2 scatters', () => {
    const result = evaluateBaseGame(windowWithScatters(2));
    assert.equal(result.triggerFreeSpins, null);
  });

  it('triggers free spins for exactly 3 scatters, awards 10 spins', () => {
    const result = evaluateBaseGame(windowWithScatters(3));
    assert.ok(result.triggerFreeSpins);
    assert.equal(result.triggerFreeSpins.triggered, true);
    assert.equal(result.triggerFreeSpins.scatterCount, 3);
    assert.equal(result.triggerFreeSpins.spinsAwarded, 10);
  });

  it('triggers free spins for 4 scatters, awards 10 spins', () => {
    const result = evaluateBaseGame(windowWithScatters(4));
    assert.ok(result.triggerFreeSpins);
    assert.equal(result.triggerFreeSpins.spinsAwarded, 10);
  });

  it('triggers free spins for 5 scatters, awards 10 spins', () => {
    const result = evaluateBaseGame(windowWithScatters(5));
    assert.ok(result.triggerFreeSpins);
    assert.equal(result.triggerFreeSpins.spinsAwarded, 10);
  });

  it('base-game result has no multiplier field', () => {
    const result = evaluateBaseGame(windowWithScatters(0));
    assert.equal(result.multiplier, undefined);
    assert.equal(result.multipliedWin, undefined);
  });
});

describe('evaluateBaseGame – win totals', () => {
  it('totalRawWin equals sum of line wins plus scatter pay', () => {
    const window = [
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
      [SYM.STONE, SYM.STONE,  SYM.STONE],
      [SYM.STONE, SYM.STONE,  SYM.STONE],
    ];
    const result = evaluateBaseGame(window);
    const lineTotal = result.lineWins.reduce((s, w) => s + w.rawWin, 0);
    assert.equal(result.totalRawWin, lineTotal + result.scatterPay);
  });
});
