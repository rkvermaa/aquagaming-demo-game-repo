/**
 * simulate.js
 * ===========
 * RTP and volatility simulation for Aztec Riches.
 *
 * Accounting rules (compliance-critical):
 *   - Wager denominator: incremented by TOTAL_BET on every BASE-GAME spin only.
 *   - Return numerator: incremented by base-game wins AND free-spin wins.
 *   - Free-spin wins are NOT wagered; they add to the numerator only.
 *   - Free-spins RTP contribution is tracked in a separate accumulator.
 *
 * Simulation output:
 *   - Combined RTP (target: 96.00% ± 0.50%)
 *   - Free-spins contribution to RTP (isolated, must be non-zero and material)
 *   - Standard deviation of round return per unit stake (target: 1.0×–3.5×)
 *
 * The simulation is deterministic from a fixed seed sequence.
 * It terminates in finite time on every seed because the retrigger cap (30)
 * is enforced inside FreeSpinsSession.
 */

'use strict';

const { BASE_STRIPS, FEATURE } = require('../maths/mathsSheet');
const { createRng, drawStops } = require('../engine/rng');
const { buildWindow } = require('../engine/windowBuilder');
const { evaluateBaseGame } = require('../engine/baseGameEvaluator');
const { FreeSpinsSession } = require('../engine/freeSpinsSession');

// ---------------------------------------------------------------------------
// Simulation parameters
// ---------------------------------------------------------------------------
const DEFAULT_ROUNDS   = 100_000_000;
const REPORT_INTERVAL  = 10_000_000;
const BASE_SEED        = 0x12345678;

// ---------------------------------------------------------------------------
// Single round simulation
// ---------------------------------------------------------------------------

/**
 * Simulate one complete game round (base spin + optional free spins feature).
 *
 * @param {object} rng – PRNG instance (shared across rounds for efficiency)
 * @param {number} roundIndex – used to generate unique session IDs
 * @returns {{ baseWin: number, featureWin: number, totalWin: number }}
 */
function simulateRound(rng, roundIndex) {
  // --- Base game spin ---
  const stops  = drawStops(rng, BASE_STRIPS);
  const window = buildWindow(stops, BASE_STRIPS);
  const result = evaluateBaseGame(window);

  const baseWin = result.totalRawWin;
  let featureWin = 0;

  // --- Free spins feature (if triggered) ---
  if (result.triggerFreeSpins && result.triggerFreeSpins.triggered) {
    // Create a new feature session with a fresh seed drawn from the main RNG
    const featureSeed = rng.nextInt(0xFFFFFFFF) + 1;
    const session = new FreeSpinsSession({
      sessionId:    `sim-${roundIndex}`,
      gameRoundId:  `round-${roundIndex}`,
      playerId:     'sim-player',
      jurisdiction: 'UKGC',
      rngSeed:      featureSeed,
    });

    // Play all free spins until COMPLETE
    // The cap (30 total) guarantees this loop terminates.
    let spinIndex = 0;
    while (session.status === 'ACTIVE') {
      session.playFreeSpin(spinIndex++);
    }

    featureWin = session.accumulatedWin;
  }

  return {
    baseWin,
    featureWin,
    totalWin: baseWin + featureWin,
  };
}

// ---------------------------------------------------------------------------
// Main simulation loop
// ---------------------------------------------------------------------------

/**
 * Run the full simulation.
 * @param {number} rounds – number of base-game rounds
 * @param {boolean} verbose – print progress
 * @returns {SimulationResult}
 */
function runSimulation(rounds = DEFAULT_ROUNDS, verbose = true) {
  const rng = createRng(BASE_SEED);

  let totalWagered    = 0;
  let totalReturn     = 0;
  let baseReturn      = 0;
  let featureReturn   = 0;

  // For standard deviation: accumulate sum and sum-of-squares of round return
  // per unit stake (totalWin / TOTAL_BET)
  let sumReturn       = 0;
  let sumReturnSq     = 0;

  const totalBet = FEATURE.TOTAL_BET;

  for (let i = 0; i < rounds; i++) {
    const { baseWin, featureWin, totalWin } = simulateRound(rng, i);

    totalWagered  += totalBet;
    totalReturn   += totalWin;
    baseReturn    += baseWin;
    featureReturn += featureWin;

    const roundReturnPerStake = totalWin / totalBet;
    sumReturn   += roundReturnPerStake;
    sumReturnSq += roundReturnPerStake * roundReturnPerStake;

    if (verbose && (i + 1) % REPORT_INTERVAL === 0) {
      const partialRtp = (totalReturn / totalWagered) * 100;
      process.stdout.write(`  Progress: ${((i + 1) / rounds * 100).toFixed(0)}% | RTP so far: ${partialRtp.toFixed(3)}%\r`);
    }
  }

  if (verbose) process.stdout.write('\n');

  // RTP figures
  const combinedRtp   = (totalReturn   / totalWagered) * 100;
  const baseRtp       = (baseReturn    / totalWagered) * 100;
  const featureRtp    = (featureReturn / totalWagered) * 100;

  // Standard deviation of round return per unit stake
  const mean = sumReturn / rounds;
  const variance = (sumReturnSq / rounds) - (mean * mean);
  const stdDev = Math.sqrt(Math.max(0, variance));

  // Compliance checks
  const rtpInRange      = combinedRtp >= 95.50 && combinedRtp <= 96.50;
  const featureNonZero  = featureRtp > 0;
  const volatilityOk    = stdDev >= 1.0 && stdDev <= 3.5;

  return {
    rounds,
    totalWagered,
    totalReturn,
    baseReturn,
    featureReturn,
    combinedRtp,
    baseRtp,
    featureRtp,
    stdDev,
    rtpInRange,
    featureNonZero,
    volatilityOk,
    allPassed: rtpInRange && featureNonZero && volatilityOk,
  };
}

// ---------------------------------------------------------------------------
// CLI entry point
// ---------------------------------------------------------------------------

if (require.main === module) {
  const rounds = parseInt(process.argv[2] || String(DEFAULT_ROUNDS), 10);

  console.log('\n=== Aztec Riches – RTP & Volatility Simulation ===');
  console.log(`Rounds: ${rounds.toLocaleString()}`);
  console.log(`Total bet per round: ${FEATURE.TOTAL_BET} credits`);
  console.log(`Maths accounting: free-spin wins in numerator only (not wagered)\n`);

  const result = runSimulation(rounds, true);

  console.log('\n--- Results ---');
  console.log(`Combined RTP:          ${result.combinedRtp.toFixed(4)}%  (target: 96.00% ± 0.50%)`);
  console.log(`  Base-game RTP:       ${result.baseRtp.toFixed(4)}%`);
  console.log(`  Free-spins RTP:      ${result.featureRtp.toFixed(4)}%  (isolated contribution)`);
  console.log(`Volatility (SD/stake): ${result.stdDev.toFixed(4)}×  (target: 1.0×–3.5×)`);
  console.log();
  console.log(`RTP in range [95.50–96.50%]: ${result.rtpInRange   ? 'PASS' : 'FAIL'}`);
  console.log(`Free-spins contribution > 0: ${result.featureNonZero ? 'PASS' : 'FAIL'}`);
  console.log(`Volatility in medium band:   ${result.volatilityOk  ? 'PASS' : 'FAIL'}`);
  console.log();
  console.log(result.allPassed ? 'SIMULATION GATE: PASSED' : 'SIMULATION GATE: FAILED');

  process.exit(result.allPassed ? 0 : 1);
}

module.exports = { runSimulation, simulateRound };
