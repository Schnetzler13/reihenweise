'use strict';
/* „Ganzer Pulli“: alle Lektionen zusammengesetzt. Was hier geändert wird, gilt in allen Lektionen.
   root.end = { main, bands, pats, place, twin, mirror, rd }
     bands = [{ id, pid, rep: 'all'|Zahl, free, groups: null|[Teil], rel: { Teil: Maschen }, row }]  Muster über mehrere Lektionen
     pats  = Muster, die hier eingesetzt wurden (jede Lektion bekommt eine Kopie mit gleicher Nummer)
     place = { Teil: { x, y, fix } }  Lage von Teilen, die auf nichts aufbauen (z. B. Ärmel)
   Je Lektion: l.und = Anordnung ohne bands, l.undKey = dazu passender Stand von l.layout, l.plan = letzte Reihe ohne festes Ende
   Ein „Teil“ (group) ist eine oberste Lektion mit allem, worauf sie aufbaut; Spalten zählen ab ihrer Spalte 0. */
const Pulli = {
  planning: false, pb: new WeakMap(), hist: [], allowed: new Set(),
  st(root) { return root.end || (root.end = { main: null, bands: [], pats: [], place: {}, twin: true, mirror: true }); },
  has: root => !!root && Basis.all(root).some(l => l.layout.length),
  // geplante letzte Reihe, wenn noch nichts gestrickt und kein Ende eingestellt ist
  len(p) {
    if (p.plan > 0) return p.plan;
    let e = -1; for (const l of Basis.all(rootOf(p))) { const c = l.cont; if (!c) continue; if (!c.join && c.id === p.id) e = Math.max(e, c.end); else if (c.join && Basis.deps(l).includes(p.id)) { const x = Join.endOf(l, p.id); if (x > e) e = x; } }
    return e > 0 ? e : 23;
  },
  // rechnet mit den geplanten Längen
  run(root, fn) { const was = this.planning; this.planning = true; if (!was) Basis.fresh(root); try { return fn(); } finally { this.planning = was; if (!was) Basis.fresh(root); } },

  /* ---------- Karte: wo liegt welche Lektion? ---------- */
  map(root) {
    return this.run(root, () => {
      const S = this.st(root), all = Basis.all(root).filter(x => x.layout.length), used = new Set(all.flatMap(x => Basis.deps(x)));
      for (const x of all) this.pb.set(x, this.baseRows(x, 1));
      Basis.fresh(root);
      let tops = all.filter(x => !used.has(x.id)); if (!tops.length) tops = all.slice(-1);
      const size = x => { const seen = new Set(), f = y => Basis.deps(y).forEach(d => { const z = all.find(q => q.id === d); if (z && !seen.has(z)) { seen.add(z); f(z); } }); f(x); return seen.size; };
      const main = tops.find(x => x.id === S.main) || tops.reduce((a, b) => (!a || size(b) >= size(a) ? b : a), null);
      const M = { root, groups: [], at: new Map() };
      for (const top of main ? [main, ...tops.filter(x => x !== main)] : []) {
        const g = { id: top.id, top, nodes: [], fakes: [] };
        this.walk(M, g, all, top, 0, 0, this.baseRows(top, 0));
        if (!g.nodes.length) continue;
        g.x0 = Math.min(...g.nodes.map(n => n.G + n.a)); g.x1 = Math.max(...g.nodes.map(n => n.G + n.b));
        g.y0 = Math.min(...g.nodes.map(n => startAbs(n.X) + n.dy)); g.y1 = Math.max(...g.nodes.map(n => n.end + n.dy));
        M.groups.push(g);
      }
      for (const g of M.groups) this.units(M, g);
      return M;
    });
  },
  // Musterreihen unter einer Lektion; only = nur bei übernommener Strickschrift (wie cont.base)
  baseRows(l, only, seen = new Set()) {
    if (!l || seen.has(l) || !l.cont) return 0; seen.add(l);
    const c = l.cont; if (only && (c.own || c.join)) return 0;
    const b = c.join ? c.join.blocks.find(x => x.t === 'part') : null, p = c.join ? b && b.src.startsWith('les:') && Basis.find(l, b.src.slice(4)) : Basis.find(l, c.id);
    if (!p) return only ? c.base || 0 : 0;
    const e = c.join ? Join.next(l, b) : Basis.end(p) + 1;
    return this.baseRows(p, only, seen) + e;
  },
  walk(M, g, all, X, G, dy, ph) {
    if (M.at.has(X)) return;
    const end = Basis.end(X), lay = knitLayout(X, Math.max(0, end) + 4), s = lay.shape, W = lay.g.length - s.eL - s.eR; let a = 0, b = W;
    if (s.on) { a = Infinity; b = -Infinity; for (let d = 0; d <= Math.max(0, end + 1); d++) { a = Math.min(a, s.lo(d) - s.eL); b = Math.max(b, s.hi(d) - s.eL); } }
    const n = { X, G, dy, ph, end, lay, W, a, b, eL: s.eL, eR: s.eR, err: s.err, kids: [] }; M.at.set(X, n); g.nodes.push(n);
    const u = Basis.under(X, lay);
    for (const q of u) {
      const x0 = lay.g[s.eL] === undefined ? 0 : X.cont.join ? Join.at(X, lay, q.k) - s.eL - Basis.logic(q.lay, Basis.gcAt(lay, Join.at(X, lay, q.k)) - q.dx) : -Basis.gx(X, lay, q.lay, q.end);
      if (q.X.id === 'fake') { g.fakes.push({ ...q, G: G + x0, dy: dy + q.dy }); continue; }
      if (M.at.has(q.X)) continue;
      n.kids.push(q.X); this.walk(M, g, all, q.X, G + x0, dy + q.dy, ph - (q.end + 1));
    }
  },
  /* Einheiten eines Teils: beim runden Rumpf Vorder- und Rückenteil einzeln, sonst das Ganze.
     arms = Stellen mit neuen Maschen dazwischen (unter den Armen) */
  units(M, g) {
    let X = g.top, rd = X.round; const seen = new Set();
    while (X.cont && !X.cont.join && !seen.has(X)) { seen.add(X); const p = Basis.find(X, X.cont.id); if (!p || !M.at.has(p) || M.at.get(p) === undefined) break; X = p; }
    const n = M.at.get(g.top), J = X.cont && X.cont.join, S = this.st(M.root); g.round = null;
    for (const q of g.nodes) if (q.X.round && !g.round) g.round = q;
    g.units = [[n.G + n.a, n.G + n.b]]; g.arms = []; g.jn = null;
    if (!J) { const w = g.nodes.reduce((a, q) => (q.b - q.a > a.b - a.a ? q : a), n); g.units = [[w.G + w.a, w.G + w.b]]; return; }
    const jn = M.at.get(X), B = J.blocks, loop = B.length > 2 && B.some(b => b.t === 'new') && (B[0].t === 'new') !== (B[B.length - 1].t === 'new');
    const spans = B.map((b, k) => { const at = jn.G + Join.at(X, jn.lay, k) - jn.eL; return [at, at + Join.pos(X, k)[1]]; });
    g.jn = jn; g.arms = B.map((b, k) => [k, ...spans[k]]).filter(q => B[q[0]].t === 'new');
    g.loop = S.rd === undefined || S.rd === null ? loop || !!rd || X.round : S.rd;
    if (g.loop && B.filter(b => b.t === 'part').length > 1) g.units = spans.filter((q, k) => B[k].t === 'part').sort((p, q) => p[0] - q[0]);
    else { g.units = [[jn.G + jn.a, jn.G + jn.b]]; g.arms = []; }
  },
  twin(M, g) { return M.groups.find(h => h !== g && (h.top.twin === g.id || g.top.twin === h.id || TeileCore.flipName(h.top.name.trim()).toLowerCase() === g.top.name.trim().toLowerCase())) || null; },
  withTwin(M, g) { const t = this.st(M.root).twin !== false && this.twin(M, g); return t ? [g, t] : [g]; },

  /* ---------- Muster, die über alle Lektionen laufen ---------- */
  master(root, pid) { return this.st(root).pats.find(p => p.id === pid); },
  anchor(root, b, g, u) { const w = this.master(root, b.pid).w; return Math.round((u[0] + u[1]) / 2 - (b.rep === 'all' ? 1 : b.rep) * w / 2) + ((b.rel || {})[g.id] || 0); },
  // Musterspalte von b an Spalte x des Teils g (-1 = deckt hier nichts ab)
  cover(root, b, g, x, free) {
    if (b.groups && !b.groups.includes(g.id)) return -1; if (b.free && !free) return -1;
    const w = this.master(root, b.pid).w;
    if (b.rep === 'all') return PulliCore.mod(x - this.anchor(root, b, g, g.units[0]), w);
    for (const u of g.units) { const c = x - this.anchor(root, b, g, u); if (c >= 0 && c < b.rep * w) return c % w; }
    return -1;
  },
  // Anordnung ohne die Muster von hier. Von Hand geänderte Lektionen gelten, wie sie jetzt sind.
  und(X) {
    if (X.und && X.undKey === Join.layKey(X)) return X.und;
    return X.layout.map(it => (it.e ? { kind: 'plain', n: Basis.itemW(X, it), s: 'k', fr: true, id: it.id } : { ...it }));
  },
  ensure(root, X, pid) {
    const m = this.master(root, pid); if (!m) return; const i = X.patterns.findIndex(p => p.id === pid);
    if (i >= 0 && TeileCore.key(X.patterns[i]) === TeileCore.key(m)) return;
    const c = JSON.parse(JSON.stringify({ ...m, img: null, imgOff: null })); c.ve = null;
    X.patterns = i >= 0 ? X.patterns.map((p, k) => (k === i ? c : p)) : [...X.patterns, c];
  },
  // neue Spalten der Form (eL/eR) als echte Spalten in die Strickschrift übernehmen
  solid(n, cols) {
    const X = n.X, g = X.form.grow || {}, star = !g.pid || g.pid[0] === '*', src = star ? null : patById(X, g.pid), make = (j, at) => src ? { id: '', pid: src.id, c: FormCore.growCol(src.w, g.n || FormCore.period(src), j), w: src.w, off: at || 0 } : { id: '', s: g.pid === '*p' ? 'p' : 'k', fr: true };
    const off = side => { const L = side ? [...X.layout].reverse() : X.layout, it = L.find(q => q.pid === g.pid); return it ? it.off || 0 : 0; };
    const L = Array.from({ length: n.eL }, (_, j) => make(j - n.eL, off(0))), R = Array.from({ length: n.eR }, (_, j) => make((src ? src.w : 0) + j, off(1)));
    return [...L, ...cols, ...R];
  },
  harden(n) {
    const X = n.X, eL = n.eL, eR = n.eR; if (!eL && !eR) return;
    const old = X.layout, w = it => it.gw || Basis.itemW(X, it), ex = L => PulliCore.implode(this.solid(n, PulliCore.explode(L, it => patById(X, it.pid))), uid), und = X.layout.some(it => it.e) ? this.und(X) : null;
    const ext = [...(eL ? [{ id: 'grow:L', gw: eL }] : []), ...old, ...(eR ? [{ id: 'grow:R', gw: eR }] : [])], L = ex(old);
    X.edits = PulliCore.edits(X.edits, ext, L, w, w, j => j) || X.edits; X.layout = L; if (und) { X.und = ex(und); X.undKey = Join.layKey(X); }
    PulliCore.preKeys(X.pre, k => (/^L/.test(k) ? eL - +k.slice(1) : /^R/.test(k) ? eL + n.W + +k.slice(1) - 1 : +k + eL));
    X.form = { ...X.form, at: n.lay.shape.lo(0), grow: null }; delete X.form.eL; if (X.cont && !X.cont.own) X.place = { ...(X.place || {}), win: true };
    if (X.cont && X.cont.join) Object.assign(X.cont.join, { sig: '', lay: '', design: true });
    n.G -= eL; n.a += eL; n.b += eL; n.W += eL + eR; n.eL = n.eR = 0; X.vk = null; invalidateMasks(X);
  },
  // alle Lektionen nach dem Entwurf neu legen
  apply(root) {
    const M = this.map(root), S = this.st(root);
    this.run(root, () => {
      for (const g of M.groups) {
        const bands = S.bands.filter(b => this.master(root, b.pid) && (!b.groups || b.groups.includes(g.id)));
        for (const n of g.nodes) {
          if (bands.length) this.harden(n);
          const X = n.X, st = stopOf(X); if (!st.on && !X.done && !(X.plan > 0)) X.plan = n.end;
          const oldL = X.layout, und = this.und(X), pid = it => { this.ensure(root, X, it.pid); return patById(X, it.pid); };
          const had = oldL.some(it => it.e); if (!bands.length && !had) { if (und !== X.layout && X.und) { delete X.und; delete X.undKey; } for (const it of und) if (it.pid) pid(it); continue; }
          const cols = PulliCore.explode(und, pid), widths = new Map(oldL.map(it => [it.id, Basis.itemW(X, it)]));
          const base = PulliCore.implode(cols, uid), shift = -n.ph + (this.pb.get(X) || 0); let top = cols;
          if (bands.length) top = cols.map((c, j) => {
            for (const b of bands) { const k = this.cover(root, b, g, n.G + j, !!c.fr); if (k >= 0) return { id: 'e' + b.id, e: b.id, pid: b.pid, c: k, w: this.master(root, b.pid).w, off: shift + (b.row || 0) }; }
            return c;
          });
          for (const b of bands) if (top.some(c => c.e === b.id)) this.ensure(root, X, b.pid);
          const L = PulliCore.implode(top, uid);
          X.edits = PulliCore.edits(X.edits, oldL, L, it => widths.get(it.id), it => (it.kind === 'plain' ? it.n : it.tn || patById(X, it.pid).w), j => j) || X.edits;
          X.layout = L; X.vk = null;
          if (L.some(it => it.e)) { X.und = base; X.undKey = Join.layKey(X); } else { delete X.und; delete X.undKey; }
          if (X.cont && X.cont.join) Object.assign(X.cont.join, { sig: '', lay: '', design: true });
          invalidateMasks(X);
        }
      }
      this.keep(M);
    });
  },
  // Lage der Lektionen zueinander festhalten
  keep(M) {
    for (const n of M.at.values()) {
      const c = n.X.cont; if (!c || c.join || !n.kids.length) continue;
      const k = M.at.get(n.kids[0]), want = n.G - k.G, pl = n.X.place || {};
      if (Number.isFinite(pl.gx) ? pl.gx !== want : c.own || want !== 0) n.X.place = { ...pl, gx: want };
    }
  },
  // Muster aus „Verwendete Muster“ löschen: seine Maschen werden rechte Maschen
  wipe(root, names) {
    const M = this.map(root);
    for (const n of M.at.values()) {
      const X = n.X, und = this.und(X); if (!und.some(it => it.pid && names.has(this.nameOf(X, it)))) continue;
      this.run(root, () => this.harden(n));
      this.relay(X, this.und(X).map(it => (it.pid && names.has(this.nameOf(X, it)) ? { kind: 'plain', n: Basis.itemW(X, it), s: 'k', fr: true, id: it.id } : it)));
    }
    this.keep(M);
  },
  nameOf(X, it) { const p = patById(X, it.pid); return p ? PulliCore.baseName(p.name) : ''; },
  // neue Unter-Anordnung einsetzen (gleiche Breite)
  relay(X, und) {
    const bandless = !X.layout.some(it => it.e);
    if (bandless) { X.edits = PulliCore.edits(X.edits, X.layout, und, it => Basis.itemW(X, it), it => Basis.itemW(X, it), j => j) || X.edits; X.layout = und; delete X.und; delete X.undKey; }
    else { X.und = und; X.undKey = Join.layKey(X); }
    if (X.cont && X.cont.join) Object.assign(X.cont.join, { sig: '', lay: '', design: true });
    X.vk = null; invalidateMasks(X);
  },
  // Muster überall durch ein anderes ersetzen: gleiche Maschen, in der Breite wiederholt und mittig
  swap(root, name, pid) {
    const M = this.map(root), m = this.master(root, pid);
    this.run(root, () => {
      for (const g of M.groups) {
        const seen = [];   // Stellen im Teil: überall gleich anschneiden
        for (const n of [...g.nodes].sort((a, b) => b.W - a.W)) {
          const X = n.X; if (this.und(X).some(it => it.pid && this.nameOf(X, it) === name)) this.harden(n); let x = n.G, hit = false; this.ensure(root, X, pid);
          const und = this.und(X), L = und.map(it => {
            const w = Basis.itemW(X, it), a = x; x += w;
            if (!it.pid || this.nameOf(X, it) !== name) return it; hit = true;
            let s = seen.find(q => a < q[1] && a + w > q[0]); if (!s) seen.push(s = [a, a + w, Math.round(a + w / 2 - m.w / 2)]);
            const c = PulliCore.mod(a - s[2], m.w);
            return { kind: 'pat', pid, off: -n.ph + (this.pb.get(X) || 0), id: it.id, ...(w === m.w && !c ? {} : { tf: c + 1, tn: w }) };
          });
          if (hit) this.relay(X, L);
        }
      }
      this.keep(M);
    });
  },

  /* ---------- Maschen dazu oder weg ---------- */
  // ops: { x, n, k } n > 0: n Maschen vor Spalte x, n < 0: -n Maschen ab Spalte x löschen, k = Block mit neuen Maschen
  stitches(root, list) {
    const M = this.map(root);
    this.run(root, () => {
      for (const { g } of list) for (const n of g.nodes) this.harden(n);
      for (const { g, ops } of list) for (const op of [...ops].sort((a, b) => b.x - a.x)) {
        for (const n of g.nodes) {
          const A = n.G + n.a, B = n.G + n.b; let k = 0, x = op.x;
          if (op.n > 0) { if (x > A && x < B) k = op.n; } else { const lo = Math.max(x, A), hi = Math.min(x - op.n, B); if (hi > lo) { k = lo - hi; x = lo; } }
          if (n.X.cont && n.X.cont.join) this.joinStitch(g, n, op, M);
          if (k) this.cut(n, x - n.G, k);
        }
        for (const n of g.nodes) n.G = op.n > 0 ? (n.G >= op.x ? n.G + op.n : n.G) : n.G >= op.x - op.n ? n.G + op.n : Math.min(n.G, op.x);
      }
      this.keep(M);
      this.cont(M);
    });
  },
  joinStitch(g, n, op) {
    const X = n.X, J = X.cont.join;
    J.blocks.forEach((b, k) => {
      if (b.t === 'part' && b.src.startsWith('les:') && !b.n) return;
      const s = n.G + Join.at(X, n.lay, k) - n.eL, w = Join.pos(X, k)[1]; let d = 0;
      if (g.jn === n && op.k !== undefined) d = op.k === k ? op.n : 0;
      else if (op.n > 0) d = op.x > s && op.x < s + w ? op.n : 0;
      else d = -Math.max(0, Math.min(op.x - op.n, s + w) - Math.max(op.x, s));
      if (d) { b.n = w + d; n.dirty = true; }
    });
  },
  // Spalten einer Lektion ändern: p = Platz in der Strickschrift (kann bei neuen Spalten der Form außerhalb liegen)
  cut(n, p, k) {
    const X = n.X, f = X.form && X.form.on ? X.form : null, out = k > 0 ? p < 0 || p > n.W : false;
    if (f) {
      const s = knitLayout(X, 4).shape;
      if (!s.on) return;
      if (out && p < 0) f.at = s.lo(0) - s.eL - k;
      f.start = (+f.start || 0) + k; if (X.cont && !X.cont.own && f.at != null) X.place = { ...(X.place || {}), win: true };
    }
    if (!out) {
      const from = Math.max(0, p), cnt = k > 0 ? k : -(Math.min(n.W, p - k) - from); if (!cnt) return;
      const to = j => PulliCore.moved(j, from, cnt), w = it => Basis.itemW(X, it), step = L => PulliCore.implode(cnt > 0 ? PulliCore.insert(PulliCore.explode(L, it => patById(X, it.pid)), from, cnt) : PulliCore.remove(PulliCore.explode(L, it => patById(X, it.pid)), from, -cnt), uid);
      const und = X.layout.some(it => it.e) ? this.und(X) : null, old = X.layout, widths = new Map(old.map(it => [it.id, w(it)])), L = step(old);
      X.edits = PulliCore.edits(X.edits, old, L, it => widths.get(it.id), w, to) || X.edits; X.layout = L;
      if (und) { X.und = step(und); X.undKey = Join.layKey(X); }
      PulliCore.preKeys(X.pre, key => (/^[LR]/.test(key) ? key : to(+key)));
      n.W += cnt;
    }
    if (X.cont && X.cont.join) Object.assign(X.cont.join, { sig: '', lay: '', design: true });
    X.vk = null; invalidateMasks(X); n.dirty = true;
  },
  // Maschenzahl und Platz an die Lektionen darüber weitergeben
  cont(M) {
    for (const g of M.groups) for (const n of [...g.nodes].reverse()) {
      const X = n.X, c = X.cont; if (!c) continue;
      if (c.join) { if (n.dirty) Object.assign(c.join, { sig: '', lay: '', design: true }); const pl = Join.plan(X); if (!pl.err) { c.join.wid = pl.bs.map(b => b.w); c.join.w = pl.w; c.n = pl.w; } continue; }
      const p = Basis.find(X, c.id); if (!p) continue; const d = Weiter.data(p, c.own); c.n = d.n; c.at = d.at;
    }
  },
  // Plätze für „Seiten“, „Mitte“, „unter den Armen“ und die markierte Stelle
  ops(M, g, where, n, mark) {
    const out = [], del = n < 0, k = Math.abs(n);
    if (where === 'arm') { for (const [i, a, z] of g.arms) { if (del && z - a < k) return { err: `Unter dem Arm sind nur ${z - a} neue Maschen.` }; out.push(del ? { x: Math.floor((a + z - k) / 2), n, k: i } : { x: Math.floor((a + z) / 2), n, k: i }); } return out.length ? { ops: out } : { err: 'Hier gibt es keine neuen Maschen unter den Armen.' }; }
    if (where === 'mark') {
      if (mark == null) return { err: 'Tipp zuerst am Pulli auf die Stelle.' };
      out.push({ x: mark, n }); const u = g.units.find(q => mark >= q[0] && mark <= q[1]);
      if (this.st(M.root).mirror !== false && u) { const x = del ? u[0] + u[1] - mark - k : u[0] + u[1] - mark; if (del ? Math.abs(x - mark) >= k : x !== mark) out.push({ x, n }); }
      return { ops: out };
    }
    for (const u of g.units) {
      if (where === 'mid') { out.push({ x: del ? Math.floor((u[0] + u[1] - k) / 2) : Math.round((u[0] + u[1]) / 2), n }); continue; }
      const A = Math.max(...g.nodes.map(q => q.G + q.a).filter(a => Math.abs(a - u[0]) <= 14), u[0]), B = Math.min(...g.nodes.map(q => q.G + q.b).filter(b => Math.abs(b - u[1]) <= 14), u[1]);
      const d = Math.max(1, Math.min(this.snap(M, g, A), Math.floor((B - A) / 4)));
      out.push({ x: A + d, n }); out.push(del ? { x: B - d - k, n } : { x: B - d, n });
    }
    return { ops: out };
  },
  // möglichst nicht mitten in ein Muster: 3 M vom Rand oder die nächste Mustergrenze
  snap(M, g, A) {
    if (this.st(M.root).bands.some(b => b.rep === 'all' && !b.free && (!b.groups || b.groups.includes(g.id)))) return 3;
    const n = g.nodes.filter(q => q.G + q.a <= A).sort((p, q) => q.W - p.W)[0]; if (!n) return 3;
    let x = n.G, best = 3, dist = 99; for (const it of this.und(n.X)) { const w = Basis.itemW(n.X, it), d = x - A; if (it.kind === 'plain' && 3 + A > x && 3 + A < x + w) return 3; if (d > 0 && d <= 8 && Math.abs(d - 3) < dist) { dist = Math.abs(d - 3); best = d; } x += w; }
    return best;
  },
  // Rundstricken: wie viele Maschen fehlen, damit der Rapport aufgeht?
  fit(M, g, w) {
    const n = g.round || M.at.get(g.top), T = this.run(M.root, () => rowStitchCols(knitLayout(n.X, 4), 0).length), u = g.units.length, plans = [['side', 2 * u], ...(g.arms.length ? [['arm', g.arms.length]] : []), ['mid', u], ['one', 1]], seen = new Set(), res = [];
    for (const [where, step] of plans) { const r = PulliCore.round(T, w, step); if (!r.rest) return { T, n: T / w, rest: 0, res: [], X: n.X }; for (const d of [r.up, -r.down]) if (d && !seen.has(d)) { seen.add(d); res.push({ d, where, per: d / step, n: (T + d) / w }); } }
    res.sort((a, b) => Math.abs(a.d) - Math.abs(b.d)); const pick = [res.find(r => r.d > 0), res.find(r => r.d < 0), ...res.filter(r => r.where === 'side' || r.where === 'arm').slice(0, 2)];
    return { T, rest: T % w, res: [...new Set(pick.filter(Boolean))].slice(0, 4), X: n.X };
  },

  /* ---------- Sichern, Rückgängig, schon Gestricktes schützen ---------- */
  FIELDS: ['layout', 'und', 'undKey', 'form', 'pre', 'edits', 'cont', 'place', 'plan', 'mir'],
  snap0(root) { const c = x => (x === undefined ? undefined : JSON.parse(JSON.stringify(x))); return { id: root.id, end: c({ ...this.st(root), pats: undefined }), pats: c(this.st(root).pats), les: Basis.all(root).map(l => [l, this.FIELDS.map(f => c(l[f])), [...l.patterns]]) }; },
  restore(root, s) {
    root.end = JSON.parse(JSON.stringify({ ...s.end, pats: s.pats }));
    for (const [l, v, pats] of s.les) { if (!Basis.all(root).includes(l) && l !== root) continue; this.FIELDS.forEach((f, i) => { if (v[i] === undefined) delete l[f]; else l[f] = JSON.parse(JSON.stringify(v[i])); }); l.patterns = [...pats]; l.vk = null; invalidateMasks(l); }
  },
  // fn ändert, danach wird alles neu gelegt. Klappt etwas nicht, bleibt alles wie vorher.
  change(root, fn, text) {
    const s = this.snap0(root); let err = '';
    try { err = fn() || ''; if (!err) { this.apply(root); const M = this.map(root); for (const n of M.at.values()) if (n.err) { err = `„${n.X.name}“: ${n.err}`; break; } } } catch (e) { err = 'Das hat nicht geklappt: ' + e.message; console.error(e); }
    if (err) { this.restore(root, s); toast(err, 4500); } else { this.hist.push(s); if (this.hist.length > 25) this.hist.shift(); saveNow(); if (text) toast(text, 2500); }
    this.reload(); return !err;
  },
  undo() { const s = this.hist.pop(); if (!s || s.id !== cur.id) { toast('Nichts zum Rückgängigmachen'); return; } this.restore(cur, s); saveNow(); this.reload(); toast('Rückgängig gemacht', 1200); },
  knit: root => Basis.all(root).some(l => l.layout.length && (l.done || l.abs > startAbs(l))),
  async may() {
    const root = cur; if (this.allowed.has(root.id) || !this.knit(root)) return true;
    return new Promise(res => {
      let out = false;
      const s = sheet(`<h3>Dieser Pulli ist schon gestrickt oder angefangen</h3><p class="hint">Änderungen hier gelten für alle Lektionen, auch für die fertigen. Dein gestrickter Pulli bleibt nur so gespeichert, wie er ist, wenn du in einer Kopie weitermachst.</p><div class="menu-list">
        <button class="btn primary" data-k="copy">Kopie anlegen und dort ändern</button><button class="btn" data-k="here">Trotzdem diesen Pulli ändern</button><button class="btn ghost" data-close>Abbrechen</button></div>`, { onClose: () => res(out) });
      s.root.querySelector('[data-k=here]').onclick = () => { this.allowed.add(root.id); out = true; s.close(); };
      s.root.querySelector('[data-k=copy]').onclick = async () => { const c = List.copy(root); await DB.put(c); saveNow(); cur = c; this.hist = []; this.view = null; this.enter(); toast(`Du bist jetzt in „${c.name}“`, 3000); s.close(); };
    });
  },
};
