// node build/check.mjs : the width axis fills the line, and the numbers drawn in the IGRI structure follow the real scoring rule.
import assert from 'node:assert/strict';
import { solve, inkWidth } from '../letters.js';
import { ROWS } from '../traces.js';
for (const [t, w, fs] of [['Gaurav', 1392, 354], ['Raj Gurjar', 1392, 354], ['राज गुर्जर', 1392, 330], ['Gurjar', 358, 152]]) assert.ok(Math.abs(inkWidth(t, solve(t, w, fs), fs) - w) < 1, t);
assert.equal(solve('Raj', 9999, 100), 125);
const shown = { Bravo: 47, Alpha: 39, Delta: 25, Charlie: 25 }; // assets/shots/igri/leaderboard.webp
for (const [team, , kills, , place, k] of ROWS) { assert.equal(place + k, shown[team]); assert.equal(kills, k); }
console.log('ok');
