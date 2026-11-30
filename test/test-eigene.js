'use strict';
// Aufruf: node test/test-eigene.js
const E = require('../eigene-core.js'), assert = require('assert'); let n = 0;
const eq = (a, b, m) => { n++; assert.deepStrictEqual(a, b, m); };
// Zeilen, Ordnen, Haken wandern mit dem Text
eq(E.lines(' a \n\n b\n'), ['a', 'b']); eq(E.lines(undefined), []);
const a = [1, 2, 3]; eq(E.move(a, 0, -1), false); eq(E.move(a, 2, 1), false); eq(E.move(a, 0, 1), true); eq(a, [2, 1, 3]);
const l = E.newLesson(1); E.setText(l, 'A\nB\nC'); l.ok = { 1: true }; E.setText(l, 'neu\nA\nB\nC'); eq(l.ok, { 2: true }); E.setText(l, 'A\nB geändert'); eq(l.ok, {}); eq(E.lessonDone(l), false); l.ok = { 0: true, 1: true }; eq(E.lessonDone(l), true);
E.setText(l, 'X\nX'); l.ok = { 0: true }; E.setText(l, 'X\nX\nX'); eq(Object.keys(l.ok).length, 1, 'doppelte Zeile hakt nicht alle ab'); E.setText(l, ''); eq(E.lessonDone(l), false); l.ok.all = true; eq(E.lessonDone(l), true);
// Kästchen: Gezeichnetes bleibt beim Wachsen an allen Seiten stehen
for (const side of ['left', 'right', 'top', 'bottom']) { const g = E.newGrid(5, 4); g.sym[1][2] = 'p'; g.col[1][2] = '#ff0000'; E.resize(g, side, 1); const r = side === 'bottom' ? 2 : 1, c = side === 'left' ? 3 : 2; eq(g.sym[r][c], 'p', side); eq(g.col[r][c], '#ff0000', side); eq([g.sym.length, g.col.length], [g.h, g.h]); for (const m of [...g.sym, ...g.col]) eq(m.length, g.w); E.resize(g, side, -1); eq([g.w, g.h, g.sym[1][2]], [5, 4, 'p'], side + ' zurück'); }
{ const g = E.newGrid(1, 1); eq(E.resize(g, 'left', -1), false); eq(E.resize(g, 'top', -1), false); const b = E.newGrid(E.MAX, 1); eq(E.resize(b, 'right', 1), false); const x = E.newGrid(2, 2); x.sym[0][0] = 'p'; eq(x.sym[1][0], 'k', 'Reihen teilen sich keinen Speicher'); }
// Rückreihe
const SYM = { k: { ws: 'p' }, p: { ws: 'k' }, cdd: { ws: 'p3tog' }, p3tog: { ws: 'cdd' } }; eq(['k', 'p', 'cdd', 'p3tog', 'fremd'].map(s => E.wsSym(s, SYM)), ['p', 'k', 'cdd', 'p3tog', 'fremd']);
{ const g = E.newGrid(3, 3); eq(E.rowInfo(g, 0), { r: 0, sat: 1, ws: false }); eq(E.rowInfo(g, 4), { r: 1, sat: 2, ws: false }); eq(E.rowInfo(g, 3), { r: 0, sat: 2, ws: true }, 'ungerade Höhe: Seite richtet sich nach gestrickten Reihen'); g.round = true; eq(E.rowInfo(g, 3).ws, false); }
// Skizze
const s = { p: [] }; eq(E.addPoint(s, 10, 10), true); eq(E.addPoint(s, 11, 10), false); eq(E.addPoint(s, 5000, -50), true); eq(s.p, [10, 10, 1000, 0]);
const L = [{ k: 'pen', w: 4, p: [0, 0, 100, 0] }, { k: 'pen', w: 4, p: [50, -50, 50, 50] }, { k: 'text', t: 'Hallo', p: [500, 300] }, { k: 'pen', w: 8, p: [800, 600] }];
eq(E.hit(L, 50, 0), 1, 'oberster zuerst'); eq(E.hit(L, 10, 5), 0); eq(E.hit(L, 500, 310), 2); eq(E.hit(L, 803, 602), 3); eq(E.hit(L, 300, 650), -1); eq(E.hit([], 1, 1), -1); eq(E.hit([{ w: 4, p: [10, 10, 10, 10] }], 11, 11), 0, 'Strich ohne Länge'); eq(E.snap(38), 50);
// Nichts Fremdes gelangt in die Zeichnung
for (const st of [{ k: 'text', t: '<script>x</script>', p: [1, 1], c: '"><script>' }, { k: 'dim', t: '"&<', p: [0, 0, 5, 5], c: 'red' }, { k: 'pen', p: ['"><x', 2, 3, 4], w: '"' }, { k: 'dim', t: '', p: [1, 1, 1, 1] }]) { const o = E.strokeSvg(st); n++; assert(!/<script|<x|undefined/.test(o) && !/(?:stroke|fill)="(?!#[0-9a-f]{6}"|none")/i.test(o), o); }
for (const p of [[0, 0, 100, 0], [100, 0, 0, 0], [0, 0, 0, 100], [0, 100, 0, 0], [0, 0, 80, 60]]) { n++; assert(!/NaN/.test(E.strokeSvg({ k: 'dim', t: '5', p, c: '#000000' }))); }
const g = E.newGuide('T'); eq([g.own, g.lessons.length, g.lessons[0].text], [true, 1, '']); eq(JSON.parse(JSON.stringify(g)), g, 'speicherbar'); n++; assert.notStrictEqual(E.newLesson(1).id, E.newLesson(1).id);
console.log('ALLES OK', n);
