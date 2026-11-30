'use strict';
// Aufruf: node test/test-garn.js
const G = require('../garn-core.js'), assert = require('assert'); let n = 0;
const eq = (a, b, m) => { n++; assert.deepStrictEqual(a, b, m); };
const A = { m: 21, r: 28 }, B = { m: 17, r: 22 };
const show = (t, rep, flip) => G.parse(t).map(x => x.t !== undefined ? x.t : (G.isOn(x, flip) ? G.value(x, A, B, rep) : G.orig(x)) + x.tail).join('');
// Zahlen
eq(G.num(104, 'M', A, B), 84); eq(G.num(30, 'R', A, B), 24); eq(G.num(1, 'M', A, B), 1); eq(G.num(104, 'M', A, A), 104); eq(G.num(104, 'M', null, B), 104);
for (let i = 1; i < 400; i++) { for (const rep of [2, 7, 8, 12]) if (i >= rep) { const v = G.num(i, 'M', A, B, rep); eq(v % rep, i % rep, `${i}/${rep}`); n++; assert(v >= rep && Math.abs(v - i * 17 / 21) <= rep / 2 + 1e-9 || v < 2 * rep, `${i}/${rep} → ${v}`); } }
eq(G.num(44, 'M', A, B, 8), 36); eq(G.num(104, 'M', A, B, 8), 88); eq(G.num(6, 'M', A, B, 8), 5);
// Hin und zurück höchstens 1 Masche Unterschied
for (let i = 5; i < 400; i++) { n++; assert(Math.abs(G.num(G.num(i, 'M', A, B), 'M', B, A) - i) <= 1); }
// Text
eq(show('44 M anschlagen.\n30 R glatt rechts. Weiter bis 20 cm.'), '36 M anschlagen.\n24 R glatt rechts. Weiter bis 20 cm.');
eq(show('104 Maschen, 30 Reihen, 12 re M, 10 Runden, 10 Rd'), '84 Maschen, 24 Reihen, 10 re M, 8 Runden, 8 Rd');
eq(show('104-104-108 M'), '84-84-87 M'); eq(show('104/108 M'), '84/87 M');
for (const t of ['2 M zusammenstricken', '8 M rechts zusammenstricken', '8 M zus', 'in jeder 4. R', 'alle 6 R', 'jede 10 Reihe', 'Reihe 12 stricken', 'Nadel 4,5', '20 cm', '1,5 M', '20 Mm', 'Nr 5 Rand', '5 Minuten', '30 x stricken', '2x2 Rippen', '50 g', 'Maschenprobe 21', '2025', 'A12 M']) eq(show(t), t, t);
eq(show('30 x zunehmen'), '24 x zunehmen'); eq(show('12 Mal 1 M abnehmen'), '10 Mal 1 M abnehmen'); eq(show('30-mal zunehmen'), '24-mal zunehmen');
eq(show('44 M\n104 M', 8), '36 M\n88 M'); eq(show('12 M zunehmen', 8), '10 M zunehmen');
// Antippen schaltet um, gilt nur für genau diese Stelle
{ const t = '8 M Blende, 8 M Muster', k = G.parse(t).filter(x => x.key); eq(k.length, 2); eq(show(t, 0, { [k[0].key]: 1 }), '8 M Blende, 6 M Muster'); eq(G.prune({ [k[0].key]: 1, alt: 1 }, t), { [k[0].key]: 1 }); eq(G.prune({ [k[0].key]: 1 }, 'neu'), {}); const z = G.parse('2 M')[0]; eq(G.isOn(z, {}), false); eq(G.isOn(z, { [z.key]: 1 }), true); }
// Text geht nie verloren
for (const t of ['', ' ', '\n\n', 'ä 5 M ö', '5 M', '12-', '12 - 14 M.', 'x\n5 R\n', '((10 M))']) { eq(G.parse(t).map(x => x.t !== undefined ? x.t : G.orig(x) + x.tail).join(''), t); }
eq(G.parse(undefined), []);
eq(G.warnRhythm('alle 2 R 30 x zunehmen'), true); eq(G.warnRhythm('alle 2 R Muster'), false); eq(G.warnChange('12 M zunehmen'), true); eq(G.warnChange('2 M abnehmen'), false);
eq(G.guessRep(8, '104 M'), 8); eq(G.guessRep(104, '104 M'), 0); eq(G.guessRep(8, 'nur Text'), 0); eq(G.guessRep(1, '10 M'), 0);
console.log('ALLES OK', n);
