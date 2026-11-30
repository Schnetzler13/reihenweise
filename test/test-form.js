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
// Wiederholung in der Breite: A.6 ist 3 M breit gezeichnet, wiederholt sich aber alle 2 M
const pat = rows => ({ w: rows[0].length, h: rows.length, sym: rows.map(r => [...r]), col: rows.map(r => [...r].map(() => -1)) });
const a6 = pat(['pkp', 'pkp', 'kpk', 'kpk']);
eq([F.period(a6), F.period(pat(['kkk'])), F.period(pat(['pkkp'])), F.period(pat(['pk', 'kp'])), F.period(pat(['p']))], [2, 1, 3, 2, 1]);
for (const w of [2, 3, 4, 5]) for (const p of [1, 2]) { if (p > w) continue; for (let j = -9; j < 0; j++) eq(F.growCol(w, p, j) % p, ((j % p) + p) % p); for (let j = w; j < w + 9; j++) eq(F.growCol(w, p, j) % p, j % p); }
for (let j = -8; j < 10; j++) for (let r = 0; r < 4; r++) { n++; assert.notStrictEqual(a6.sym[r][F.growCol(3, 2, j)], a6.sym[r][F.growCol(3, 2, j + 1)]); }
for (let j = 0; j < 3; j++) eq(F.growCol(3, 2, j), j);
// Lektion 2: 104 → 108, 2 x alle 2 Reihen, Strickschrift nur 104 breit
const inc = (o = {}) => ({ on: true, start: 104, edge: 3, steps: [{ a: 'inc', side: 'both', times: 2, every: 2, n: 1 }], ...o }), both = { L: true, R: true };
for (const f of [inc(), inc({ at: 0 })]) { const s = F.shape(f, 104, both); eq([s.err, s.eL, s.eR], ['', 2, 2]); eq([0, 1, 2, 3, 4, 9].map(i => s.hi(i) - s.lo(i)), [104, 106, 106, 108, 108, 108]); eq([s.lo(0), s.hi(0), s.lo(9), s.hi(9)], [2, 106, 0, 108]); }
for (const g of [undefined, {}, { L: true }, { R: true }]) { n++; assert(F.shape(inc(), 104, g).err); n++; assert(F.shape(inc({ at: 0 }), 104, g).err); }
{ const s = F.shape(inc({ steps: [{ a: 'inc', side: 'L', times: 3, every: 1, n: 1 }] }), 104, { L: true }); eq([s.err, s.eL, s.eR, s.lo(0), s.hi(9)], ['', 3, 0, 3, 107]); }
{ const s = F.shape({ on: true, start: 44, edge: 3, steps: [{ a: 'inc', side: 'both', times: 32, every: 1, n: 1 }] }, 104, both); eq([s.eL, s.eR, s.lo(0), s.hi(0), s.lo(32), s.hi(32)], [2, 2, 32, 76, 0, 108]); }
for (let W = 10; W < 40; W++) for (let st = 4; st < 30; st += 3) for (const side of ['both', 'L', 'R']) { const s = F.shape({ on: true, start: st, steps: [{ a: 'inc', side, times: 5, every: 1, n: 1 }] }, W, both), k = side === 'both' ? 10 : 5; eq([s.err, s.hi(99) - s.lo(99)], ['', st + k]); n++; assert(s.eL >= 0 && s.eR >= 0 && s.lo(99) >= 0 && s.hi(99) <= W + s.eL + s.eR); eq(W + s.eL + s.eR, Math.max(W, st + k)); }
eq([F.shape(inc({ steps: [] }), 104, {}).on, F.shape({ on: true, start: 90, at: 4, steps: [] }, 104).lo(0)], [true, 4]);
eq(F.shape({ on: true, start: 100, at: -2, steps: [{ a: 'dec', side: 'both', times: 2, every: 1, n: 1 }] }, 104, both).eL, 2);
// Messen ab dem Markierer der Lektion davor: 31 Reihen darunter, 13 cm bei 28 Reihen, Ende Rückreihe → Reihe 6
{ const s = F.stop({ mode: 'cm', from: 'cont', k: 31, cm: 13, last: 'R' }, [], false, false, 28); eq([s.i, s.rows, s.cm, s.mp1], [5, 37, 13.2, -32]); }
{ const s = F.stop({ mode: 'cm', from: 'start', cm: 13, last: 'R' }, [], false, false, 28); eq([s.i, s.rows], [35, 36]); }
for (const k of [null, undefined]) { n++; assert(/Messpunkt/.test(F.stop({ mode: 'cm', from: 'cont', k, cm: 13 }, [], false, false, 28).err)); }
n++; assert(/erreicht/.test(F.stop({ mode: 'cm', from: 'cont', k: 60, cm: 13 }, [], false, false, 28).err));
eq(F.stop({ mode: 'cm', from: 'cont', k: 0, cm: 2 }, [], false, false, 20).i, 3);
eq(F.stop({ mode: 'cm', from: 'cont', k: 31, cm: 13, last: 'R', extra: 2 }, [], false, false, 28).i, 7);
console.log('ALLES OK', n);
