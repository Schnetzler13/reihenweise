'use strict';
/* Muster zuschneiden und spiegeln – reine Rechnung, ohne Oberfläche. */
(function (root) {
  const SWAP = { k2tog: 'ssk', ssk: 'k2tog', p2tog: 'ssp', ssp: 'p2tog' };
  const sym = s => SWAP[s] || s;
  const clone = x => JSON.parse(JSON.stringify(x));
  const row = (r, c) => r + ',' + c;
  // Zopf spiegeln: andere Richtung, die vordere Gruppe bleibt gleich breit
  const cable = (d, cus) => d.custom ? { ...d, custom: cus ? cus(d.custom) : d.custom } : { ...d, held: d.w - d.held, dir: d.dir === 'R' ? 'L' : 'R' };
  // Muster spiegeln (Spalten umdrehen, geneigte Zeichen und Zöpfe tauschen)
  function mirror(p, cus) {
    const W = p.w, o = clone(p);
    o.sym = p.sym.map((R, r) => {
      const a = [...R].reverse().map(sym);
      R.forEach((s, c) => { if (s !== 'cable') return; const d = p.cab[row(r, c)]; if (!d) return; const n = W - c - d.w; a[n] = 'cable'; for (let i = 1; i < d.w; i++) a[n + i] = 'cov'; });
      return a;
    });
    o.col = p.col.map(R => [...R].reverse());
    o.cab = {}; for (const k in p.cab || {}) { const [r, c] = k.split(',').map(Number), d = p.cab[k]; o.cab[row(r, W - c - d.w)] = cable(d, cus); }
    o.ins = {}; for (const k in p.ins || {}) { const [r, c] = k.split(',').map(Number); o.ins[row(r, W - c)] = p.ins[k]; }
    // Vorlagenfoto passt gespiegelt nicht mehr: weglegen, beim Zurückspiegeln ist es wieder da
    if (p.img) { o.img = null; o.imgOff = p.img; } else if (p.imgOff) { o.img = p.imgOff; delete o.imgOff; }
    o.ve = null; delete o.auto; delete o.rw; delete o.rf;
    return o;
  }
  // Neues Muster aus einzelnen Spalten von p. Zöpfe nur, wenn alle ihre Maschen dabei sind.
  function crop(p, cols, name) {
    const w = cols.length, inside = c => c >= 0 && c < p.w, edge = (r, c) => { const s = p.sym[r][c < 0 ? 0 : p.w - 1]; return s === 'p' || s === 'k' ? s : 'k'; };
    const o = { ...clone({ ...p, img: null, imgOff: null, sym: 0, col: 0, cab: 0, ins: 0 }), name, w, sym: [], col: [], cab: {}, ins: {}, img: null, ve: null };
    for (const k of ['auto', 'imgOff', 'folder', 'src', 'rw', 'rf']) delete o[k];
    for (let r = 0; r < p.h; r++) {
      const a = cols.map(c => inside(c) ? p.sym[r][c] : edge(r, c));
      for (let j = 0; j < w; j++) {
        if (a[j] === 'cov') { a[j] = 'k'; continue; }
        if (a[j] !== 'cable') continue;
        const d = p.cab[row(r, cols[j])]; let ok = !!d;
        if (ok) for (let i = 1; i < d.w; i++) if (cols[j + i] !== cols[j] + i) ok = false;
        if (!ok) { a[j] = 'k'; continue; }
        o.cab[row(r, j)] = { ...d }; j += d.w - 1;
      }
      o.sym.push(a); o.col.push(cols.map(c => inside(c) ? p.col[r][c] : -1));
    }
    for (const k in p.ins || {}) {
      const [r, c] = k.split(',').map(Number);
      cols.forEach((x, j) => { if (x === c) o.ins[row(r, j)] = 1; else if (c === p.w && x === p.w - 1 && j === w - 1) o.ins[row(r, w)] = 1; });
    }
    return o;
  }
  // n Maschen aus einem Muster der Breite w, ab Spalte from (1 = erste), in der Breite wiederholt
  const tile = (w, n, from) => Array.from({ length: Math.max(0, n) }, (_, j) => ((((from || 1) - 1 + j) % w) + w) % w);
  // Einzeländerungen eines Musters der Breite w spiegeln
  const edits = (e, w) => {
    const f = (o, g, v) => Object.fromEntries(Object.entries(o || {}).map(([k, x]) => { const [d, c] = k.split(',').map(Number); return [row(d, g(c)), v(x)]; }));
    return { s: f(e.s, c => w - 1 - c, sym), y: f(e.y, c => w - c, x => x) };
  };
  // „Rechte Schulter“ ↔ „Linke Schulter“
  const other = { recht: 'link', link: 'recht' };
  const flipName = n => {
    const m = n.replace(/(^|[^a-zäöüß])(recht|link)(?=s?(?:[^a-zäöüß]|$)|e[rsnm]?(?:[^a-zäöüß]|$))/gi, (_, pre, x) => { const y = other[x.toLowerCase()]; return pre + (x[0] === x[0].toUpperCase() ? y[0].toUpperCase() + y.slice(1) : y); });
    return m !== n ? m : n + ' (gespiegelt)';
  };
  const key = p => JSON.stringify([p.name, p.w, p.h, p.sym, p.col, p.cab, p.ins, p.rep, p.palette]);
  const hash = s => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33 ^ c) | 0; b = (b * 31 + c) | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length; };
  /* Element k der Anordnung um einen Schritt nach links (d = -1) oder rechts (1) schieben.
     Neben Füllmaschen (fill = 'k' / 'p') wandert es um eine Masche, sonst tauscht es mit dem Nachbarn.
     Die Maschenzahl bleibt gleich. Ergebnis { layout, k, n: gewanderte Maschen } oder null am Rand. */
  function slide(layout, k, d, fill, width, newId) {
    const L = [...layout], it = L[k], n = L[k + d]; if (!n) return null;
    const f = fill(n);
    if (!f) { const w = width(n); L[k + d] = it; L[k] = n; return { layout: L, k: k + d, n: w }; }
    const o = L[k - d], plain = (id, w) => ({ kind: 'plain', n: w, s: f, id }), w = width(n) - 1;
    const near = w ? [plain(n.id, w)] : [], same = o && fill(o) === f, far = plain(same ? o.id : newId(), same ? width(o) + 1 : 1);
    const a = Math.min(k, k + d, same ? k - d : k), z = Math.max(k, k + d, same ? k - d : k), mid = d > 0 ? [far, it, ...near] : [...near, it, far];
    L.splice(a, z - a + 1, ...mid);
    return { layout: L, k: L.indexOf(it), n: 1 };
  }
  // um x Maschen ziehen (x < 0 nach links), so viele Schritte wie hineinpassen
  function drag(layout, k, x, fill, width, newId) {
    const d = x < 0 ? -1 : 1; let r = { layout, k }, rest = Math.abs(x);
    for (;;) {
      // breite Nachbarn: schon nach ein paar Maschen tauschen, sonst wirkt das Muster wie festgeklebt
      const n = r.layout[r.k + d]; if (!n || rest < (fill(n) ? .6 : Math.min(4, width(n) * .6))) return r;
      const q = slide(r.layout, r.k, d, fill, width, newId); rest -= q.n; r = q;
    }
  }
  const api = { slide, drag, hash, sym, cable, mirror, crop, tile, edits, flipName, key };
  if (typeof module !== 'undefined') module.exports = api; else root.TeileCore = api;
})(typeof self !== 'undefined' ? self : this);
