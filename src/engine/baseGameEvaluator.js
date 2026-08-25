/**
 * baseGameEvaluator.js
 * ====================
 * Evaluates a base-game spin result.
 *
 * Responsibilities:
 *   - Evaluate all 20 paylines for line wins (left-to-right from reel 1).
 *   - WILD substitutes for every symbol except SCATTER.
 *   - Only the highest win per payline counts (longest unbroken run from reel 1).
 *   - Evaluate scatter pays (anywhere in window, pays on total bet).
 *   - Detect free-spins trigger (scatter_count >= 3).
 *   - The 2× multiplier is NEVER applied here.
 *
 * Pure function – no side effects, no state.
 */

'use strict';

const { SYM, PAYTABLE, SCATTER_PAYS, PAYLINES, FEATURE } = require('../maths/mathsSheet');

// ---------------------------------------------------------------------------
// Payline evaluation helpers
// ---------------------------------------------------------------------------

/**
 * Evaluate a single payline.
 * Returns the best (highest) win for the line.
 *
 * @param {string[][]} window  – window[reel][row]
 * @param {number[]}   payline – array of 5 row indices
 * @returns {{ symbol: string, count: number, rawWin: number }}
 */
function evaluatePayline(window, payline) {
  // Collect the 5 symbols on this payline
  const symbols = payline.map((row, reel) => window[reel][row]);

  // Determine the "effective" symbol for reel 0 (wilds are transparent)
  // A run must start from reel 0.
  // Find the first non-WILD symbol to determine what the wild substitutes for.
  let baseSymbol = null;
  for (let i = 0; i < symbols.length; i++) {
    if (symbols[i] !== SYM.WILD && symbols[i] !== SYM.SCATTER) {
      baseSymbol = symbols[i];
      break;
    }
    if (symbols[i] === SYM.SCATTER) {
      // SCATTER breaks the run (wilds don't substitute for scatter)
      break;
    }
  }

  // If all symbols are WILD (no scatter), evaluate as WILD line
  const allWild = symbols.every(s => s === SYM.WILD);

  let bestWin = 0;
  let bestSymbol = null;
  let bestCount = 0;

  // Try evaluating as WILD (if leading wilds exist)
  {
    let count = 0;
    for (let i = 0; i < symbols.length; i++) {
      if (symbols[i] === SYM.WILD) {
        count++;
      } else {
        break;
      }
    }
    if (count >= 3) {
      const pay = (PAYTABLE[SYM.WILD][count] || 0) * FEATURE.LINE_BET;
      if (pay > bestWin) {
        bestWin = pay;
        bestSymbol = SYM.WILD;
        bestCount = count;
      }
    }
  }

  // Try evaluating as baseSymbol (wilds substitute)
  if (baseSymbol && PAYTABLE[baseSymbol]) {
    let count = 0;
    for (let i = 0; i < symbols.length; i++) {
      const s = symbols[i];
      if (s === SYM.WILD || s === baseSymbol) {
        count++;
      } else {
        break;
      }
    }
    if (count >= 3) {
      const pay = (PAYTABLE[baseSymbol][count] || 0) * FEATURE.LINE_BET;
      if (pay > bestWin) {
        bestWin = pay;
        bestSymbol = baseSymbol;
        bestCount = count;
      }
    }
  }

  return { symbol: bestSymbol, count: bestCount, rawWin: bestWin };
}

// ---------------------------------------------------------------------------
// Scatter evaluation
// ---------------------------------------------------------------------------

/**
 * Count scatter symbols anywhere in the 5×3 window.
 * @param {string[][]} window
 * @returns {number}
 */
function countScatters(window) {
  let count = 0;
  for (let reel = 0; reel < window.length; reel++) {
    for (let row = 0; row < window[reel].length; row++) {
      if (window[reel][row] === SYM.SCATTER) count++;
    }
  }
  return count;
}

/**
 * Evaluate scatter pay.
 * Scatter pays on TOTAL BET (not line bet).
 * @param {number} scatterCount
 * @returns {number} raw scatter win in credits
 */
function evaluateScatterPay(scatterCount) {
  const multiplier = SCATTER_PAYS[scatterCount] || 0;
  return multiplier * FEATURE.TOTAL_BET;
}

// ---------------------------------------------------------------------------
// Main evaluator
// ---------------------------------------------------------------------------

/**
 * Evaluate a complete base-game spin.
 *
 * @param {string[][]} window – window[reel][row]
 * @returns {BaseGameResult}
 *
 * BaseGameResult:
 * {
 *   lineWins: [{ paylineIndex, symbol, count, rawWin }],
 *   scatterCount: number,
 *   scatterPay: number,
 *   totalRawWin: number,
 *   triggerFreeSpins: { triggered: boolean, scatterCount: number, spinsAwarded: number } | null
 * }
 */
function evaluateBaseGame(window) {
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
      });
    }
  }

  // Scatter
  const scatterCount = countScatters(window);
  const scatterPay = evaluateScatterPay(scatterCount);

  // Total
  const lineWinTotal = lineWins.reduce((sum, w) => sum + w.rawWin, 0);
  const totalRawWin = lineWinTotal + scatterPay;

  // Trigger detection
  const triggered = scatterCount >= 3;
  const triggerFreeSpins = triggered
    ? { triggered: true, scatterCount, spinsAwarded: FEATURE.INITIAL_AWARD }
    : null;

  return {
    lineWins,
    scatterCount,
    scatterPay,
    totalRawWin,
    triggerFreeSpins,
  };
}

module.exports = { evaluateBaseGame, evaluatePayline, countScatters, evaluateScatterPay };
