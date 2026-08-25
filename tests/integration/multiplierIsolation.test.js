/**
 * tests/integration/multiplierIsolation.test.js
 * Integration test: verifies the 2× multiplier is NEVER applied to base-game wins.
 *
 * This is the R3 mitigation test from the architecture plan.
 */

'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const { evaluateBaseGame } = require('../../src/engine/baseGameEvaluator');
const { FreeSpinsSession, STATUS } = require('../../src/engine/freeSpinsSession');
const { SYM, PAYTABLE, FEATURE } = require('../../src/maths/mathsSheet');

describe('Multiplier isolation – base game is never multiplied', () => {
  it('base-game result has no multiplier or multipliedWin fields', () => {
    const window = [
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
      [SYM.STONE, SYM.STONE,  SYM.STONE],
      [SYM.STONE, SYM.STONE,  SYM.STONE],
    ];
    const result = evaluateBaseGame(window);
    assert.equal(result.multiplier,   undefined, 'base game must not have multiplier field');
    assert.equal(result.multipliedWin, undefined, 'base game must not have multipliedWin field');
    // Line wins also must not have multipliedWin
    for (const lw of result.lineWins) {
      assert.equal(lw.multipliedWin, undefined, 'base-game line win must not have multipliedWin');
    }
  });

  it('base-game totalRawWin equals the expected pay (no 2× inflation)', () => {
    // Hand-compute: 3× JAGUAR on middle row = PAYTABLE[JAGUAR][3] × LINE_BET
    const window = [
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
      [SYM.STONE, SYM.JAGUAR, SYM.STONE],
      [SYM.STONE, SYM.STONE,  SYM.STONE],
      [SYM.STONE, SYM.STONE,  SYM.STONE],
    ];
    const result = evaluateBaseGame(window);
    // Find the middle-row payline win
    const middleWin = result.lineWins.find(w => w.symbol === SYM.JAGUAR && w.count === 3);
    assert.ok(middleWin, 'expected a 3× JAGUAR win');
    assert.equal(middleWin.rawWin, PAYTABLE[SYM.JAGUAR][3] * FEATURE.LINE_BET);
    // Confirm it's NOT doubled
    assert.notEqual(middleWin.rawWin, PAYTABLE[SYM.JAGUAR][3] * FEATURE.LINE_BET * 2);
  });

  it('a session that previously had free spins does not multiply subsequent base-game wins', () => {
    // Run a free-spins session to completion
    const session = new FreeSpinsSession({
      sessionId:    'isolation-test',
      gameRoundId:  'isolation-round',
      playerId:     'player-1',
      jurisdiction: 'UKGC',
      rngSeed:      42,
    });
    let spinIndex = 0;
    while (session.status === STATUS.ACTIVE) {
      session.playFreeSpin(spinIndex++);
    }

    // Now evaluate a base-game spin – must not be multiplied
    const window = [
      [SYM.STONE, SYM.EAGLE, SYM.STONE],
      [SYM.STONE, SYM.EAGLE, SYM.STONE],
      [SYM.STONE, SYM.EAGLE, SYM.STONE],
      [SYM.STONE, SYM.STONE, SYM.STONE],
      [SYM.STONE, SYM.STONE, SYM.STONE],
    ];
    const result = evaluateBaseGame(window);
    const eagleWin = result.lineWins.find(w => w.symbol === SYM.EAGLE && w.count === 3);
    assert.ok(eagleWin);
    assert.equal(eagleWin.rawWin, PAYTABLE[SYM.EAGLE][3] * FEATURE.LINE_BET);
    assert.equal(eagleWin.multipliedWin, undefined);
  });
});
