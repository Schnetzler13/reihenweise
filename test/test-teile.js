const T = require('../teile-core.js');
let n = 0;
const eq = (a, b, m) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { console.error('FEHLER', m, JSON.stringify(a), JSON.stringify(b)); process.exit(1); } };
const S = ['k', 'p', 'k2tog', 'ssk', 'yo', 'p2tog', 'ssp', 'cdd', 'sl', 'ns'], rnd = k => Math.floor(Math.random() * k);
const make = () => {
  const w = 1 + rnd(14), h = 1 + rnd(6), p = { id: 'x', name: 'A', w, h, sym: [], col: [], cab: {}, ins: {}, palette: ['#fff'], rep: { from: 1, to: h, times: 0 }, img: null, ve: null };
  for (let r = 0; r < h; r++) {
    const a = Array.from({ length: w }, () => S[rnd(S.length)]);
    for (let c = 0; c < w; c++) if (rnd(4) === 0) {
      const cw = 2 + rnd(5);
      if (c + cw <= w) { a[c] = 'cable'; for (let i = 1; i < cw; i++) a[c + i] = 'cov'; p.cab[r + ',' + c] = { w: cw, held: 1 + rnd(cw - 1), dir: rnd(2) ? 'R' : 'L', purl: !!rnd(2) }; c += cw - 1; }
    }
    p.sym.push(a); p.col.push(a.map(() => rnd(3) - 1)); if (rnd(2)) p.ins[r + ',' + rnd(w + 1)] = 1;
  }
  return p;
};
const sorted = o => Object.fromEntries(Object.entries(o).sort()), norm = p => ({ ...p, cab: sorted(p.cab), ins: sorted(p.ins) });
const front = x => x.dir === 'R' ? x.w - x.held : x.held;
for (let t = 0; t < 400; t++) {
  const p = make(), m = T.mirror(p), b = T.mirror(m), all = [...Array(p.w).keys()];
  eq(norm(b), norm(p), 'zweimal spiegeln = Original');
  for (const k in p.cab) { const [r, c] = k.split(',').map(Number), d = p.cab[k], e = m.cab[r + ',' + (p.w - c - d.w)]; eq([e.dir !== d.dir, front(e)], [true, front(d)], 'Zopf'); }
  const f = T.crop(p, all, 'A');
  eq(f.sym, p.sym, 'alles zuschneiden = gleich'); eq(sorted(f.cab), sorted(p.cab), 'Zöpfe bleiben'); eq(sorted(f.ins), sorted(p.ins), 'Umschläge bleiben');
  const a = rnd(p.w), z = a + 1 + rnd(p.w - a), q = T.crop(p, Array.from({ length: z - a }, (_, i) => a + i), 'B');
  for (let r = 0; r < p.h; r++) {
    let cov = 0;
    q.sym[r].forEach((s, c) => { if (s === 'cable') { eq(cov, 0, 'Zopf ganz'); eq(!!q.cab[r + ',' + c], true, 'Zopf da'); cov = q.cab[r + ',' + c].w - 1; } else if (s === 'cov') eq(cov-- > 0, true, 'kein loses Stück'); else eq(cov, 0, 'Zopf ganz'); });
    eq(cov, 0, 'Zopf zu Ende');
  }
}
eq(T.tile(3, 7, 2), [1, 2, 0, 1, 2, 0, 1], 'tile'); eq(T.tile(12, 12, 1).length, 12, 'A.2');
const e = { s: { '4,0': 'k2tog', '5,-1': 'k' }, y: { '1,9': 1 } };
eq(T.edits(T.edits(e, 9), 9), e, 'Änderungen');
for (const [a, b] of [['Rechte Schulter', 'Linke Schulter'], ['rechtes Vorderteil', 'linkes Vorderteil'], ['Vorderteil links', 'Vorderteil rechts'], ['Ärmel', 'Ärmel (gespiegelt)'], ['Linker Ärmel', 'Rechter Ärmel'], ['Rechteck', 'Rechteck (gespiegelt)']]) eq(T.flipName(a), b, 'Name');
// Muster schieben: gleiche Maschenzahl, Reihenfolge der Füllmaschen, hin und zurück
for (let t = 0; t < 3000; t++) {
  let c = 0; const width = it => it.kind === 'plain' ? it.n : it.w, fill = it => it.kind === 'plain' ? it.s : it.f || '';
  const L = Array.from({ length: 1 + rnd(8) }, (_, i) => rnd(2) ? { kind: 'plain', n: 1 + rnd(4), s: 'kp'[rnd(2)], id: 'p' + i } : { kind: 'pat', w: 1 + rnd(9), id: 'm' + i, f: rnd(4) ? '' : 'p' });
  const k = L.findIndex(it => it.kind === 'pat' && !it.f); if (k < 0) continue;
  const it = L[k], sum = a => a.reduce((s, x) => s + width(x), 0), keep = JSON.stringify(L);
  const r = T.drag(L, k, (Math.random() - .5) * 60, fill, width, () => 'n' + c++);
  eq(sum(r.layout), sum(L), 'Maschenzahl'); eq(r.layout[r.k] === it, true, 'gleiches Muster'); eq(JSON.stringify(L), keep, 'Vorlage unberührt');
  eq(r.layout.every(x => width(x) > 0), true, 'keine leeren Stücke'); eq(new Set(r.layout.map(x => x.id)).size, r.layout.length, 'eindeutig');
  const row = a => a.filter(x => x !== it).map(x => fill(x) ? fill(x).repeat(width(x)) : '[' + x.id + ']').join('');
  eq(row(r.layout), row(L), 'alles andere bleibt in Reihenfolge');
}
console.log(n + ' OK');
