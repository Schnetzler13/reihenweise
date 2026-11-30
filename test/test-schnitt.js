'use strict';
// Aufruf: node test/test-schnitt.js   (nur erfundene Testmaße)
const C = require('../schnitt-core.js');
let seed = 7; const rnd = (a, b) => { seed = (seed * 1664525 + 1013904223) % 4294967296; return a + (b - a) * seed / 4294967296; };
let checks = 0; const fails = new Map();
const ok = (c, msg, ctx) => { checks++; if (!c) { const f = fails.get(msg) || { n: 0, ctx }; f.n++; fails.set(msg, f); } };
const GAUGES = [{ m: 6, r: 9 }, { m: 8, r: 12 }, { m: 10, r: 10 }, { m: 10, r: 14 }, { m: 13, r: 20 }, { m: 13, r: 17 }, { m: 17, r: 22 }, { m: 21, r: 28 }, { m: 24, r: 32 }, { m: 28, r: 36 }, { m: 32, r: 44 }];
let sizeN = 0, sizeOk = 0, capN = 0, capOk = 0, plans = 0, refused = 0; const reasons = {};
for (let t = 0; t < 4000; t++) {
  const bust = rnd(74, 135), fig = { bust, shoulder: rnd(33, 48), neck: rnd(32, 44), armhole: rnd(16, 24), upperArm: bust * rnd(0.28, 0.36), wrist: rnd(14, 19), body: rnd(20, 50), arm: rnd(38, 52) };
  const ease = rnd(-2, 35), d = C.defaults(fig, ease, rnd(2, 16), t % 2 ? 'drop' : 'slim');
  if (t % 3 === 0) { d.hem = C.r1(d.chest * rnd(0.85, 1.2)); d.frontNeck = rnd(3, 20); d.drop = rnd(2, 7); d.underarm = rnd(1, 10); d.capH = rnd(3, 22); d.neckW = rnd(12, 26); }
  for (const g of GAUGES) {
    const opt = t % 5 === 0 ? { bodyTile: 1 + t % 14, sleeveTile: 1 + t % 8 } : {};
    const p = C.plan(d, g, opt), ctx = JSON.stringify({ d, g, opt });
    if (!p.ok) { refused++; reasons[p.err[0].replace(/[\d.]+/g, '#')] = (reasons[p.err[0].replace(/[\d.]+/g, '#')] || 0) + 1; continue; }
    plans++;
    const n = p.n, P = p.pieces, last = a => a[a.length - 1];
    for (const k in n) ok(Number.isFinite(n[k]), 'Zahl ungueltig ' + k, ctx);
    for (const k of ['H', 'N', 'Nn', 'sh', 'Un', 'Be', 'slope', 'back', 'f', 'C', 'Na', 'Nw', 'T']) ok(n[k] > 0 && Number.isInteger(n[k]), 'nicht positiv/ganz ' + k, ctx);
    // Maschenbilanz jeder Reihe
    const bal = (rows, startN, name) => { let c = startN; rows.forEach(r => { c += r.iL + r.iR; ok(r.n === c, 'Bilanz ' + name, ctx); ok(r.L >= 0 && r.R < n.H, 'Spalte ausserhalb ' + name, ctx); }); return c; };
    ok(bal(P.back.rows, n.Nn, 'Ruecken') === n.Be, 'Ruecken endet nicht auf Be', ctx);
    const r = bal(P.right.rows, n.sh, 'rechts'), l = bal(P.left.rows, n.sh, 'links');
    ok(r === l, 'Schultern ungleich', ctx);
    ok(r + l + n.C === n.Ns, 'Passe geht nicht auf', ctx);
    ok(bal(P.front.rows, n.Ns, 'Vorderteil') === n.Be, 'Vorderteil endet nicht auf Be', ctx);
    ok(P.back.rows.length === P.right.rows.length + P.front.rows.length, 'Vorder- und Rueckenteil ungleich lang', ctx);
    ok(2 * (n.Be + n.Un) === n.N, 'Runde geht nicht auf', ctx);
    ok(last(P.back.rows).ws && (!P.front.rows.length || last(P.front.rows).ws), 'endet nicht auf Rueckreihe', ctx);
    ok(last(P.right.rows).ws, 'Schulter endet nicht auf Rueckreihe', ctx);
    ok(P.left.rows.every((x, i) => x.L > P.right.rows[i].R + (i === P.left.rows.length - 1 ? n.C - 1 : 0)), 'Schultern ueberlappen', ctx);
    ok(!P.front.rows.length || (P.front.rows[0].L + P.front.rows[0].iL === P.right.rows[0].L), 'Vorderteil passt nicht an Schulter', ctx);
    const b0 = last(P.back.rows), f0 = last(P.front.rows); ok(!f0 || (b0.L === f0.L && b0.R === f0.R), 'Vorder-/Rueckenteil versetzt', ctx);
    let c = n.N; P.body.rows.forEach(x => { c += x.shape; ok(c === x.n && c > 0, 'Bilanz Koerper', ctx); }); ok(c === n.hem, 'Saum', ctx);
    const cap = P.sleeve.rows.filter(x => x.cap), tube = P.sleeve.rows.filter(x => !x.cap);
    ok(!cap.length || last(cap).n === n.edge, 'Armkugel erreicht nicht alle Randmaschen', ctx);
    cap.forEach((x, i) => { if (!i) return; const v = cap[i - 1]; ok(x.ws ? x.L === v.L && x.R > v.R : x.R === v.R && x.L < v.L, 'Wendung am falschen Ende', ctx); });
    ok(cap.every(x => x.turn >= 1), 'Wendung ohne Masche', ctx);
    c = n.Na; tube.forEach(x => { c += x.shape; ok(c === x.n && c > 0, 'Bilanz Aermel', ctx); }); ok(c === n.Nw, 'Aermel endet falsch', ctx);
    ok(p.warn.some(w => w.includes('Ärmel ist') || w.includes('Armkugel passt')) || Math.abs(n.perim / n.hole - 1) <= 0.15, 'Armkugel passt nicht und keine Warnung', ctx);
    if (t % 3 && !opt.bodyTile) { capN++; if (Math.abs(n.perim / n.hole - 1) <= 0.15) capOk++; }
    if (opt.bodyTile) ok(n.H % opt.bodyTile === 0, 'Musterbreite Koerper', ctx);
    if (opt.sleeveTile) ok(n.Na % opt.sleeveTile === 0, 'Musterbreite Aermel', ctx);
    // "sitzt immer gleich": Abweichung hoechstens durch Runden, ausser die App warnt
    if (!opt.bodyTile && !p.warn.length) {
      const M = 1 / p.s, R = 1 / p.q, tol = { 'Brustweite': 1.01 * M, 'Schulterbreite': 1.6 * M, 'Halsausschnitt Breite': .51 * M, 'Halsausschnitt vorne': 1.01 * R, 'Armausschnitt tief': 2.01 * R, 'Länge Achsel bis Saum': .51 * R, 'Saumweite': 3.01 * M, 'Ärmelweite oben': 1.01 * M, 'Ärmelweite unten': 1.01 * M, 'Ärmellänge': .51 * R, 'Armkugel': 1.01 * R };
      p.cm.forEach(x => ok(Math.abs(x.ist - x.soll) <= tol[x.n] + 0.06 || (x.n === 'Halsausschnitt vorne' && n.f === 4), 'cm-Abweichung ' + x.n, ctx + ' soll ' + x.soll + ' ist ' + x.ist));
    }
  }
}
for (const [m, g] of [[30, 'feiner als A'], [26, 'A'], [23, 'A'], [22, 'B'], [20, 'B'], [19, 'C'], [16, 'C'], [15, 'D'], [13, 'D'], [12, 'D'], [11, 'E'], [10, 'E'], [9, 'E'], [8, 'F'], [5, 'F'], [4, 'gröber als F']]) ok(C.yarnGroup(m) === g, 'Garngruppe ' + m, '');
for (const bad of [{}, { m: 0, r: 20 }, { m: NaN, r: 20 }, null]) ok(!C.plan(C.defaults({ bust: 90, shoulder: 38, neck: 36, armhole: 19, upperArm: 28, wrist: 16, body: 35, arm: 45 }, 10, 6), bad).ok, 'unsinnige Maschenprobe angenommen', '');
ok(!C.plan(C.defaults({}, 10, 6), { m: 13, r: 20 }).ok, 'leere Figur angenommen', '');
for (const f of C.SIZES) for (const st of ['drop', 'slim']) for (const e of [2, 10, 20, 32]) for (const g of GAUGES) {
  const d = C.defaults(f, e, 8, st), p = C.plan(d, g), ctx = JSON.stringify({ f: f.name, st, e, g, w: p.warn, err: p.err });
  ok(p.ok, 'Beispielgroesse wird abgelehnt', ctx); if (st === 'drop') ok(Math.abs(d.chest / 2 - d.underarm - d.crossW) < 0.11, 'ueberschnitten: Schulter + Steg = halbe Weite', ctx);
  sizeN++; if (!p.warn.length) sizeOk++;
}
for (let t = 0; t < 400; t++) { // Schnittzeichnung: Gesamtmasse muessen genau wieder herauskommen
  const half = C.r1(rnd(44, 80)), v = { half, crossW: C.r1(half - rnd(2, 12)), neckW: 16, armDepth: C.r1(rnd(19, 28)), length: C.r1(rnd(55, 76)), sleeve: C.r1(rnd(48, 62)), cuff: C.r1(rnd(9, 20)), ribBody: 4, ribSleeve: 4 }, d = C.fromSchematic(v), ctx = JSON.stringify({ v, d });
  ok(Math.abs(d.chest / 2 - v.half) < .06 && Math.abs(d.crossW - v.crossW) < .11, 'Zeichnung Breite', ctx); ok(Math.abs(d.drop + d.armDepth + d.bodyLen - v.length) < .11, 'Zeichnung Laenge', ctx); ok(Math.abs(d.sleeveLen + d.capH - v.sleeve) < .11, 'Zeichnung Aermel', ctx);
  for (const g of GAUGES) ok(C.plan(d, g).ok, 'Zeichnung wird abgelehnt', ctx + JSON.stringify(g) + JSON.stringify(C.plan(d, g).err));
}
console.log('Beispielgroessen ohne Warnung:', sizeOk + ' von ' + sizeN);
console.log('Armkugel mit Standardhoehe passend:', (100 * capOk / capN).toFixed(1) + ' %');
console.log(`Schnitte ${plans}, abgelehnt ${refused}, Pruefungen ${checks}`); console.log('Ablehnungen', reasons);
if (fails.size) { for (const [k, v] of fails) console.log('FEHLER', k, v.n + 'x', v.ctx.slice(0, 520)); process.exit(1); }
console.log('ALLES OK');
