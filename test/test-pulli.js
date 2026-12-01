const P = require('../pulli-core.js'), T = require('../teile-core.js');
let n = 0; const rnd = k => Math.floor(Math.random() * k);
const eq = (a, b, m) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { console.error('FEHLER', m, JSON.stringify(a), JSON.stringify(b)); process.exit(1); } };
const D = { k2tog: -1, ssk: -1, p2tog: -1, ssp: -1, cdd: -2, p3tog: -2, yo: 1, m1: 1, m1p: 1 };
const pat = (id, w, h, lace) => {
  const p = { id, name: id, w, h, sym: Array.from({ length: h }, () => Array.from({ length: w }, () => 'kp'[rnd(2)])), col: Array.from({ length: h }, () => Array(w).fill(-1)), cab: {}, ins: {}, palette: [], rep: { from: 1, to: h, times: 0 }, img: null, ve: null };
  if (lace && w > 2) for (let r = 0; r < h; r += 2) { const c = rnd(w), k = rnd(w); if (rnd(2)) { if (c !== k) { p.sym[r][c] = 'k2tog'; p.sym[r][k] = 'yo'; } } else { p.sym[r][c] = 'ssk'; p.ins[r + ',' + rnd(w + 1)] = 1; } }
  return p;
};
// Wiederholung in der Breite: gleiche Maschen, ausgeglichene Reihen bleiben ausgeglichen
for (let t = 0; t < 2000; t++) {
  const p = pat('a', 1 + rnd(12), 1 + rnd(6), true), tf = 1 + rnd(p.w), tn = 1 + rnd(40), v = P.virt(p, tf, tn);
  eq([v.w, v.h], [tn, p.h], 'Größe');
  for (let r = 0; r < p.h; r++) {
    const net = q => q.sym[r].reduce((a, s) => a + (D[s] || 0), 0) + Object.keys(q.ins).filter(k => +k.split(',')[0] === r).length;
    if (!net(p)) { const reps = Object.keys(p.ins).some(k => k === r + ',' + p.w) || Object.keys(p.ins).some(k => k === r + ',0'); if (!reps) eq(net(v), 0, 'ausgeglichen'); }
    for (let c = 0; c < tn; c++) { const s = p.sym[r][(tf - 1 + c) % p.w]; if (!D[s]) eq(v.sym[r][c], s, 'Zelle'); }
  }
}
// zerlegen und zusammensetzen
const pats = [pat('a', 5, 2), pat('b', 8, 4), pat('c', 3, 1)], of = it => pats.find(p => p.id === it.pid), W = it => it.kind === 'plain' ? it.n : it.tn || of(it).w;
const layout = () => Array.from({ length: 1 + rnd(7) }, (_, i) => rnd(2) ? { kind: 'plain', n: 1 + rnd(5), s: 'kp'[rnd(2)], id: 'p' + i } : (p => rnd(2) ? { kind: 'pat', pid: p.id, off: rnd(9) - 4, id: 'm' + i } : { kind: 'pat', pid: p.id, off: 0, id: 'm' + i, tf: 1 + rnd(p.w), tn: p.w + 1 + rnd(20) })(pats[rnd(3)]));
const row = cols => cols.map(c => c.pid ? c.pid + c.c + '/' + c.off : c.s).join(' ');
let uid = 0; const nid = () => 'n' + uid++;
for (let t = 0; t < 4000; t++) {
  const L = layout(), c = P.explode(L, of), M = P.implode(c, nid), total = L.reduce((a, it) => a + W(it), 0);
  eq(c.length, total, 'Breite'); eq(row(P.explode(M, of)), row(c), 'hin und zurück'); eq(M, L, 'unverändert');
  const x = rnd(total + 1), k = 1 + rnd(6), I = P.insert(c, x, k), Li = P.implode(I, nid);
  eq(I.length, total + k, 'eingefügt'); eq(row(P.explode(Li, of)), row(I), 'eingefügt Inhalt'); eq(new Set(Li.map(i => i.id)).size, Li.length, 'eindeutig');
  const y = rnd(total), d = Math.min(k, total - y), R = P.remove(c, y, d), Lr = P.implode(R, nid);
  eq(R.length, total - d, 'gelöscht'); eq(row(P.explode(Lr, of)), row(R), 'gelöscht Inhalt'); eq(new Set(Lr.map(i => i.id)).size, Lr.length, 'eindeutig');
  eq(row(P.remove(I, x, k)), row(c), 'einfügen und löschen');
  for (let j = 0; j < total; j++) { const m = P.moved(j, x, k); eq(I[m] && row([I[m]]), row([c[j]]), 'Spalte wandert'); const q = P.moved(j, y, -d); if (q === null) eq(j >= y && j < y + d, true, 'gelöscht'); else eq(row([R[q]]), row([c[j]]), 'Spalte bleibt'); }
  // Pinsel bleibt an der Masche
  const E = {}; let w = 0; const marks = [];
  for (const it of L) { const j = rnd(W(it)); (E[it.id] = { s: {}, y: {} }).s['3,' + j] = 'k2tog'; marks.push(w + j); w += W(it); }
  const N = P.edits(E, L, Li, W, W, j => P.moved(j, x, k)), got = []; w = 0;
  for (const it of Li) { for (const q in (N[it.id] || { s: {} }).s) got.push(w + +q.split(',')[1]); w += W(it); }
  eq(got.sort((a, b) => a - b), marks.map(j => P.moved(j, x, k)).sort((a, b) => a - b), 'Pinsel');
}
// schräger Rand: was zu sehen ist, geht immer auf
for (let t = 0; t < 3000; t++) {
  const p = pat('a', 3 + rnd(10), 1 + rnd(5), true), v = P.virt(p, 1 + rnd(p.w), 5 + rnd(40)), a = rnd(v.w), z = a + 1 + rnd(v.w - a), r = rnd(p.h);
  const net = q => q.sym[r].reduce((x, s) => x + (D[s] || 0), 0) + Object.keys(q.ins).filter(k => +k.split(',')[0] === r).length;
  if (net(p) || Object.keys(p.ins).some(k => [r + ',0', r + ',' + p.w].includes(k))) continue;
  let n0 = 0; for (let c = a; c < z; c++) { const s = v.sym[r][c]; n0 += D[P.trimmed(v, r, c, a, z) ? P.plainSym(s) : s] || 0; }
  for (const k in v.ins) { const [y, c] = k.split(',').map(Number); if (y === r && c >= a && c < z && !P.trimmed(v, r, c, a, z)) n0++; if (y === r && c === z && z === v.w && !P.trimmed(v, r, z - 1, a, z)) n0++; }
  eq(n0, 0, 'schräger Rand');
}
// Rundstricken
for (let t = 0; t < 3000; t++) { const T = 20 + rnd(300), w = 1 + rnd(24), s = [1, 2, 4][rnd(3)], r = P.round(T, w, s); if (!r.rest) eq(T % w, 0, 'rund'); else { if (r.up) eq([(T + r.up) % w, r.up % s], [0, 0], 'dazu'); if (r.down) eq([(T - r.down) % w, r.down % s], [0, 0], 'weg'); } }
eq(P.round(228, 12, 4).rest, 0, '228'); eq([P.round(228, 5, 2).up, P.round(228, 5, 2).down], [2, 8], '228/5');
for (const [a, b] of [['A.3 (Teil)', 'A.3'], ['A.6 (20 M)', 'A.6'], ['A.2 (gespiegelt)', 'A.2'], ['A.2 (Teil) (Teil)', 'A.2'], ['Mein (Muster)', 'Mein (Muster)']]) eq(P.baseName(a), b, 'Name');
console.log(n + ' OK');
