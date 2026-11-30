'use strict';
// Aufruf: node test/test-anleitung.js   (selbst geschriebener Beispieltext, keine echte Anleitung)
const A = require('../anleitung-core.js'), B = require('../schnitt-bild.js'), C = require('../schnitt-core.js'), assert = require('assert');
let n = 0; const eq = (a, b, m) => { n++; assert.deepStrictEqual(a, b, m); };
eq(A.findSizes('Größe: XS - S - M - L - XL - XXL - XXXL'), ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL']);
eq(A.findSizes('Größen XS (S) M (L) XL'), ['XS', 'S', 'M', 'L', 'XL']); eq(A.findSizes('S/M - L/XL - XXL/XXXL'), ['S', 'M', 'L', 'XL', 'XXL', 'XXXL']); eq(A.findSizes('Maschen stricken, 1 M rechts, 1 M links'), []);
eq(A.plain('Es sind 84-88-92-96-104-112-120 Maschen.', 7, 2), 'Es sind 92 Maschen.'); eq(A.plain('84 (88) 92 (96) Maschen', 4, 3), '96 Maschen'); eq(A.plain('84 (88, 92, 96) Maschen', 4, 1), '88 Maschen');
eq(A.plain('(84) 88 (92) 96 M', 4, 0), '84 M'); eq(A.plain('(bei 84-88-92 Maschen)', 3, 1), '(bei 88 Maschen)'); eq(A.plain('84 [88] 92 Maschen (= 1 Zunahme)', 3, 2), '92 Maschen (= 1 Zunahme)'); eq(A.plain('Länge 10,5-11-12,5 cm', 3, 0), 'Länge 10,5 cm');
eq(A.plain('Nadel 4-5 mm und 60-64-68 M', 3, 1), 'Nadel 4-5 mm und 64 M'); eq(A.plain('84-88-92-96 M', 3, 1), '84-88-92-96 M', 'zu lange Liste bleibt'); eq(A.plain('5 – 6 – 7 Reihen', 3, 2), '7 Reihen'); eq(A.plain('60 M', 1, 0), '60 M');
eq(A.pick('a 1-2-3 b', 3, 1), [{ t: 'a ' }, { t: '2', all: '1-2-3' }, { t: ' b' }]);
eq(A.facts('Insgesamt 92 Maschen, 12 Reihen und 8 cm, dann 1 Masche.'), [{ n: '92', u: 'Maschen' }, { n: '12', u: 'Reihen' }, { n: '8', u: 'cm' }, { n: '1', u: 'Maschen' }]); eq(A.facts('5 cmx'), []);
eq(A.sentences('Ca. 8 cm stricken. Dann 1 M. re, 2 M. li stricken. Wenden!'), ['Ca. 8 cm stricken.', 'Dann 1 M. re, 2 M. li stricken.', 'Wenden!']);
eq(A.actions('60 Maschen anschlagen und 2 Maschen zunehmen').map(a => a.name), ['anschlagen', 'zunehmen']);
for (const [t, p] of [['RÜCKENTEIL', 'back'], ['LINKE SCHULTER', 'left'], ['RECHTE VORDERE SCHULTER', 'right'], ['VORDERTEIL', 'front'], ['RUMPFTEIL', 'body'], ['RÜCKEN- UND VORDERTEIL', 'body'], ['ÄRMEL', 'sleeve'], ['HALSBLENDE', 'neck'], ['MASCHENPROBE', 'info'], ['GRÖSSE', 'info'], ['PASSE', 'yoke'], ['Irgendwas', 'other'], ['RÜCKTEIL', 'back']]) eq(A.partOf(t), p, t);
const T = `GRÖSSE:\nS - M - L\n\nMASCHENPROBE: 13 Maschen und 20 Reihen = 10 x 10 cm.\n\nRÜCKENTEIL:\n21-23-25 Maschen anschlagen. 16-16-18 Reihen stricken, dabei beidseitig 15-16-17 Maschen zunehmen.\n\nRECHTE SCHULTER:\n15-16-17 Maschen auffassen.\nÄRMEL:\nCa. 44 cm in Runden stricken. Abketten.`;
const s = A.split(T); eq(s.map(x => x.part), ['info', 'info', 'back', 'back', 'right', 'sleeve', 'sleeve']); eq(s[2].text, '21-23-25 Maschen anschlagen.'); eq(s[2].title, 'RÜCKENTEIL'); eq(A.split(''), []); eq(A.split('nur ein Satz ohne Überschrift').length, 1);
// Es geht kein Text verloren: jedes Wort der Anleitung steht in einem Schritt oder einer Überschrift
const words = t => t.replace(/[:\s]+/g, ' ').trim().split(' '); const all = new Set(words(s.map(x => x.title + ' ' + x.text).join(' '))); eq(words(T).filter(w => !all.has(w)), []);
// Zeichnung: für alle Größen gültige Zahlen und jedes Maß anklickbar
for (const f of C.SIZES) for (const st of ['drop', 'slim']) for (const hi of ['back', 'right', 'left', 'front', 'body', 'sleeveL', 'neck', 'yoke', 'other', undefined]) { const d = C.defaults(f, 10, 8, st), svg = B.draw(d, { dims: true, hi, frac: .4, act: 'chest' }); n++; assert(!/NaN|undefined|Infinity/.test(svg), hi + f.name); if (!hi) for (const [k] of C.DESIGN) { n++; assert(svg.includes(`data-dim="${k}"`), k); assert(B.EXPL[k], k); } }
console.log('ALLES OK', n);
