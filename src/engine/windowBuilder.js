/**
 * windowBuilder.js
 * ================
 * Maps an array of 5 stop indices to the visible 5×3 symbol grid.
 *
 * The window is a 2-D array: window[reelIndex][rowIndex].
 * Row 0 = top, row 1 = middle, row 2 = bottom.
 *
 * The strip wraps: stop index points to the middle row (row 1);
 * row 0 is stop-1 (mod strip.length), row 2 is stop+1 (mod strip.length).
 *
 * Pure function – no side effects, no state.
 */

'use strict';

/**
 * Build the 5×3 symbol window from stop indices and strips.
 *
 * @param {number[]} stops  – array of 5 stop indices (one per reel)
 * @param {Array[]}  strips – array of 5 strip arrays
 * @returns {string[][]} window[reel][row] – symbol names
 */
function buildWindow(stops, strips) {
  if (stops.length !== strips.length) {
    throw new Error('stops and strips must have the same length');
  }
  return stops.map((stop, reelIdx) => {
    const strip = strips[reelIdx];
    const len = strip.length;
    const top    = strip[((stop - 1) % len + len) % len];
    const middle = strip[stop % len];
    const bottom = strip[(stop + 1) % len];
    return [top, middle, bottom];
  });
}

module.exports = { buildWindow };
