/**
 * freeSpinsEvaluator.js
 * =====================
 * Stateless evaluator for a single free spin.
 *
 * Responsibilities:
 *   - Draw reel stops from the RNG using the FREE_STRIPS.
 *   - Build the 5×3 window.
 *   - Evaluate all 20 paylines for line wins.
 *   - Evaluate scatter pays.
 *   - Apply the 2× multiplier via applyMultiplier() – ONE place only.
 *   - Detect retrigger condition (scatter_count >= 3) and return a RetriggerSignal.
 *   - Return a FreeSpinResult value object.
 *
 * Does NOT mutate FreeSpinsSession.
 * The multiplier is NEVER passed to BaseGameEvaluator.
 */

'use strict';

const { SYM, FREE_STRIPS, PAYTABLE, SCATTER_PAYS, PAYLINES, FEATURE } = require('../maths/mathsSheet');
const { drawStops } = require('./rng');
const { buildWindow } = require('./windowBuilder');
const { evaluatePayline, countScatters, evaluateScatterPay } = require('./baseGameEvaluator');

// ---------------------------------------------------------------------------
// Multiplier – applied in exactly one place
// ---------------------------------------------------------------------------

/**
 * Apply the free-spins multiplier to a raw win value.
 * This is the ONLY place the multiplier is applied.
 * @param {number} rawWin
 * @returns {number} multiplied win
 */
function applyMultiplier(rawWin) {
  return rawWin * FEATURE.MULTIPLIER;
}

// ---------------------------------------------------------------------------
// Free spin evaluator
// ---------------------------------------------------------------------------

/**
 * Evaluate a single free spin.
 *
 * @param {object} rng – PRNG instance (from rng.js createRng)
 * @returns {FreeSpinResult}
 *
 * FreeSpinResult:
 * {
 *   stops: number[5],
 *   window: string[5][3],
 *   lineWins: [{ paylineIndex, symbol, count, rawWin, multipliedWin }],
 *   scatterCount: number,
 *   scatterPay: { rawWin, multipliedWin },
 *   totalRawWin: number,
 *   totalMultipliedWin: number,
 *   retriggerSignal: { scatterCount: number } | null
 * }
 */
function evaluateFreeSpin(rng) {
  // Draw stops using FREE_STRIPS
  const stops = drawStops(rng, FREE_STRIPS);
  const window = buildWindow(stops, FREE_STRIPS);

  // Line wins
  const lineWins = [];
  for (let i = 0; i < PAYLINES.length; i++) {
    const result = evaluatePayline(window, PAYLINES[i]);
    if (result.rawWin > 0) {
      lineWins.push({
        paylineIndex: i + 1,
        symbol: result.symbol,
        count: result.count,
        rawWin: result.rawWin,
        multipliedWin: applyMultiplier(result.rawWin),
      });
    }
  }

  // Scatter
  const scatterCount = countScatters(window);
  const scatterRawPay = evaluateScatterPay(scatterCount);
  const scatterPay = {
    count: scatterCount,
    rawWin: scatterRawPay,
    multipliedWin: applyMultiplier(scatterRawPay),
  };

  // Totals
  const lineWinRawTotal = lineWins.reduce((sum, w) => sum + w.rawWin, 0);
  const totalRawWin = lineWinRawTotal + scatterRawPay;
  const totalMultipliedWin = applyMultiplier(totalRawWin);

  // Retrigger signal
  const retriggerSignal = scatterCount >= 3 ? { scatterCount } : null;

  return {
    stops,
    window,
    lineWins,
    scatterCount,
    scatterPay,
    totalRawWin,
    totalMultipliedWin,
    retriggerSignal,
  };
}

module.exports = { evaluateFreeSpin, applyMultiplier };
