'use strict';
// Aufruf: node test/test-form.js
const F = require('../form-core.js'), assert = require('assert'); let n = 0;
const eq = (a, b, m) => { n++; assert.deepStrictEqual(a, b, m); };
const pre = [{ t: 'Anschlag', k: '' }, { t: 'links', k: 'R' }];
// Reihen vor dem Muster: Anschlag = 0, linke Rückreihe = 1, Muster ab Reihe 2 (Hinreihe)
eq([F.start(pre), F.rowNo(pre, -2), F.rowNo(pre, -1), F.rowNo(pre, 0), F.rowNo(pre, 85)], [-2, 0, 1, 2, 87]);
eq([F.index(pre, 2), F.index(pre, 87), F.index([], 1)], [0, 85, 0]);
eq([F.isWS(pre, false, false, -1), F.isWS(pre, false, false, 0), F.isWS(pre, false, false, 1), F.isWS(pre, true, false, 0)], [true, false, true, false]);
eq([F.isWS([{ k: 'H' }], false, false, -1), F.isWS([{ k: 'H' }], false, false, 0)], [false, true]);
eq([F.isWS([{ k: 'H' }, { k: 'R' }, { k: '' }], false, false, 0), F.isWS([{ k: '' }], true, false, 0), F.isWS([], false, true, 1)], [false, true, false]);
// Ohne Vorreihen genau wie bisher
for (const ws of [false, true]) for (let i = 0; i < 20; i++) eq(F.isWS(undefined, ws, false, i), (i + (ws ? 1 : 0)) % 2 === 1);
eq([F.start(undefined), Object.is(F.start([]), 0), F.rowNo(undefined, 4), F.counted(null)], [0, true, 5, 0]);
// Rückenteil: 44 → 104
const back = { on: true, start: 44, edge: 3, steps: [{ a: 'inc', side: 'both', times: 30, every: 1, n: 1 }] };
{ const s = F.shape(back, 104); eq([s.on, s.err, s.warn, s.lo(0), s.hi(0), s.lo(30), s.hi(30), s.lo(999), s.hi(999)], [true, '', '', 30, 74, 0, 104, 0, 104]); for (let i = 0; i < 60; i++) eq(s.hi(i) - s.lo(i), 44 + 2 * Math.min(i, 30)); eq([s.ev(0), s.ev(29), s.ev(30), s.ev(-1)], [{ l: 1, r: 1 }, { l: 1, r: 1 }, null, null]); eq(s.marks, [{ i: 30, n: 104 }]); eq(s.lo(-2), 30); }
eq(F.shape(back, 103).on, false); n++; assert(/104/.test(F.shape(back, 103).err)); n++; assert(/110/.test(F.shape(back, 110).warn)); eq(F.shape(back, 110).lo(30), 3);
// Nur eine Seite, jede 2. Reihe, gerade, abnehmen
{ const s = F.shape({ on: true, start: 10, steps: [{ a: 'inc', side: 'L', times: 3, every: 2, n: 1 }, { a: 'even', times: 4 }, { a: 'dec', side: 'R', times: 2, every: 1, n: 2 }] }, 13); eq(Array.from({ length: 14 }, (_, i) => [s.lo(i), s.hi(i)].join('-')), ['3-13', '2-13', '2-13', '1-13', '1-13', '0-13', '0-13', '0-13', '0-13', '0-13', '0-13', '0-11', '0-9', '0-9']); eq(s.marks.map(m => m.n), [13, 13, 9]); }
for (const f of [null, undefined, { on: false, start: 5 }]) { const s = F.shape(f, 20); eq([s.on, s.lo(3), s.hi(3), s.err], [false, 0, 20, '']); }
for (const f of [{ on: true, start: '' }, { on: true, start: 10, steps: [{ a: 'inc', times: '' }] }, { on: true, start: 4, steps: [{ a: 'dec', side: 'both', times: 2, every: 1, n: 1 }] }, { on: true, start: 5, steps: [{ a: 'even', times: 99999 }] }]) { const s = F.shape(f, 20); eq([s.on, s.hi(0)], [false, 20]); n++; assert(s.err); }
// Ende
eq(F.stop(null), { on: false, err: '' }); eq(F.stop({ mode: '' }, pre), { on: false, err: '' });
eq(F.stop({ mode: 'row', row: 87 }, pre).i, 85); eq(F.stop({ mode: 'row', row: 87 }, []).i, 86); eq(F.stop({ mode: 'row', row: 1 }, pre).on, false);
{ const s = F.stop({ mode: 'cm', mp1: 32, cm: 11 }, pre, false, false, 28); eq([s.mp1, s.rows, s.cm, F.rowNo(pre, s.i)], [30, 31, 11.1, 63]); }
eq(F.stop({ mode: 'cm', mp1: 32, cm: 11, r: 20 }, pre, false, false, 28).rows, 22); eq(F.stop({ mode: 'cm', mp1: 32, cm: 11 }, pre, false, false, 0).on, false);
for (const last of ['H', 'R']) for (let cm = 1; cm < 40; cm += 0.5) for (const ws of [false, true]) { const s = F.stop({ mode: 'cm', mp1: 10, cm, last }, [], ws, false, 27); eq(F.isWS([], ws, false, s.i), last === 'R'); n++; assert(Math.abs(s.rows - cm * 2.7) <= 1.5 && s.rows >= 1); }
eq(F.stop({ mode: 'row', row: 87, last: 'H' }, pre).i, 86); eq(F.stop({ mode: 'row', row: 87, last: 'R' }, pre).i, 85); eq(F.stop({ mode: 'row', row: 87, last: 'H' }, pre, false, true).i, 85);
eq(F.stop({ mode: 'row', row: 87, extra: 2 }, pre).i, 87); eq(F.stop({ mode: 'cm', mp1: 5, cm: 2, extra: -99 }, [], false, false, 20).i, 5);
console.log('ALLES OK', n);
