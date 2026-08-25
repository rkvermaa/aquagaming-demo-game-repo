/**
 * tests/unit/windowBuilder.test.js
 * Unit tests for the window builder.
 */

'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const { buildWindow } = require('../../src/engine/windowBuilder');
const { BASE_STRIPS, SYM } = require('../../src/maths/mathsSheet');

describe('buildWindow', () => {
  it('returns a 5×3 grid', () => {
    const stops = [0, 0, 0, 0, 0];
    const window = buildWindow(stops, BASE_STRIPS);
    assert.equal(window.length, 5);
    for (const reel of window) {
      assert.equal(reel.length, 3);
    }
  });

  it('middle row matches the stop symbol', () => {
    for (let r = 0; r < 5; r++) {
      const strip = BASE_STRIPS[r];
      for (let stop = 0; stop < strip.length; stop++) {
        const stops = [0, 0, 0, 0, 0];
        stops[r] = stop;
        const window = buildWindow(stops, BASE_STRIPS);
        assert.equal(
          window[r][1],
          strip[stop],
          `reel ${r} stop ${stop}: middle row should be ${strip[stop]}`
        );
      }
    }
  });

  it('wraps correctly at strip boundaries', () => {
    // Stop 0: top = strip[last], middle = strip[0], bottom = strip[1]
    const strip = BASE_STRIPS[0];
    const window = buildWindow([0, 0, 0, 0, 0], BASE_STRIPS);
    assert.equal(window[0][0], strip[strip.length - 1]); // top wraps to last
    assert.equal(window[0][1], strip[0]);                // middle = stop 0
    assert.equal(window[0][2], strip[1]);                // bottom = stop 1
  });

  it('wraps correctly at the last stop', () => {
    const strip = BASE_STRIPS[0];
    const lastStop = strip.length - 1;
    const stops = [lastStop, 0, 0, 0, 0];
    const window = buildWindow(stops, BASE_STRIPS);
    assert.equal(window[0][0], strip[lastStop - 1]); // top = second-to-last
    assert.equal(window[0][1], strip[lastStop]);     // middle = last
    assert.equal(window[0][2], strip[0]);            // bottom wraps to first
  });

  it('throws if stops and strips lengths differ', () => {
    assert.throws(() => buildWindow([0, 0, 0], BASE_STRIPS), /same length/);
  });

  it('all symbols in window are valid symbol names', () => {
    const validSymbols = new Set(Object.values(SYM));
    const stops = [0, 0, 0, 0, 0];
    const window = buildWindow(stops, BASE_STRIPS);
    for (const reel of window) {
      for (const sym of reel) {
        assert.ok(validSymbols.has(sym), `unknown symbol: ${sym}`);
      }
    }
  });
});
