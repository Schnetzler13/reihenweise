'use strict';
/* Bildschirm „Ganzer Pulli“: Zeichnen, Ziehen und Bedienfelder. Gerechnet wird in pulli.js. */
Object.assign(Pulli, {
  M: null, view: null, flip: false, sel: null, gid: null, mark: null, editing: false, pan: false, where: 'side', per: 2, rap: 0, checked: false, imgs: new Map(), rootId: null,
  open(root) { saveNow(); cur = root; show('end'); },
  enter() {
    const root = cur; this.st(root); if (this.rootId !== root.id) { this.rootId = root.id; this.view = null; this.hist = []; this.sel = null; this.mark = null; this.gid = null; this.checked = false; this.start = null; }
    if (!this.editing) this.hist = [];   // Rückgängig gilt nur, solange man hier ist: sonst gingen Änderungen aus den Lektionen verloren
    $('#end-title').textContent = root.name; $('#end-home').textContent = '‹ ' + (root.name || 'Projekt');
    if (this.editing) { this.editing = false; this.apply(root); saveNow(); }
    this.wire(); this.reload();
    if (!this.view) this.fitView();
  },
  reload() {
    if (screenNow !== 'end') return;
    this.M = this.map(cur); this.imgs.clear();
    if (!this.start) this.start = new Map([...this.M.at.values()].map(n => [n.X.id, this.counts(n)]));
    const S = this.st(cur); if (!S.bands.some(b => b.id === this.sel)) this.sel = S.bands.length ? S.bands[0].id : null;
    if (!this.M.groups.some(g => g.id === this.gid)) this.gid = this.M.groups.length ? this.M.groups[0].id : null;
    this.panel(); this.draw();
  },
  g(id = this.gid) { return this.M.groups.find(g => g.id === id) || this.M.groups[0]; },
  pl(g) { return g === this.M.groups[0] ? { x: 0, y: 0, fix: true } : this.st(cur).place[g.id] || null; },
  shown() { return this.M.groups.filter(g => this.pl(g)); },
  counts(n) { const c = d => rowStitchCols(n.lay, d).length; return [c(0), c(Math.max(0, n.end + 1))]; },

  /* ---------- Zeichnen ---------- */
  size() { const w = $('#end-wrap'), cv = $('#end-cv'), r = w.getBoundingClientRect(), d = DPR(); this.W = r.width; this.H = r.height; const a = Math.round(r.width * d), b = Math.round(r.height * d); if (cv.width !== a || cv.height !== b) { cv.width = a; cv.height = b; } },
  X(c) { return this.view.ox + c * this.view.cs; },
  Y(v) { return this.flip ? this.view.oy + v * this.view.cs : this.view.oy - (v + 1) * this.view.cs; },
  bounds() { const L = this.shown().map(g => { const p = this.pl(g); return [g.x0 + p.x, g.x1 + p.x, g.y0 + p.y, g.y1 + p.y + 1]; }); return L.length ? [Math.min(...L.map(q => q[0])), Math.max(...L.map(q => q[1])), Math.min(...L.map(q => q[2])), Math.max(...L.map(q => q[3]))] : [0, 10, 0, 10]; },
  fitView() {
    this.size(); if (!this.W || !this.M) return; const [a, b, c, d] = this.bounds(), m = 26, cs = clamp(Math.min((this.W - 2 * m) / Math.max(1, b - a), (this.H - 2 * m) / Math.max(1, d - c)), .5, 40);
    this.view = { cs, ox: (this.W - (b - a) * cs) / 2 - a * cs, oy: 0 };
    this.view.oy = this.flip ? (this.H - (d - c) * cs) / 2 - c * cs : (this.H + (d - c) * cs) / 2 + c * cs; this.draw();
  },
  zoom(f, x = this.W / 2, y = this.H / 2) { const v = this.view, cs = clamp(v.cs * f, .5, 60), k = cs / v.cs; v.ox = x - (x - v.ox) * k; v.oy = y - (y - v.oy) * k; v.cs = cs; this.draw(); },
  draw() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.drawNow(); }); },
  // eine Lektion als kleines Bild, ein Punkt je Masche
  img(n) {
    let c = this.imgs.get(n); if (c) return c;
    const lay = n.lay, s0 = startAbs(n.X), rows = Math.max(1, n.end - s0 + 1), w = Math.max(1, lay.total); c = document.createElement('canvas'); c.width = w; c.height = rows;
    const x = c.getContext('2d'), im = x.createImageData(w, rows), D = new Uint32Array(im.data.buffer), hex = {}, rgb = h => hex[h] || (hex[h] = (255 << 24) | (parseInt(h.slice(5, 7), 16) << 16) | (parseInt(h.slice(3, 5), 16) << 8) | parseInt(h.slice(1, 3), 16));
    const tone = s => (s === 'p' ? '#e3d8cb' : s === 'cable' || s === 'cov' ? '#c9a27e' : s === 'ns' ? '#b9b2aa' : s === 'k' ? '#fffdf9' : '#8f7f6f');
    for (let d = s0; d <= n.end; d++) {
      const o = (n.end - d) * w;
      if (d < 0) { const r = FormCore.at(n.X.pre, d); for (let gc = lay.lo(0); gc < lay.hi(0); gc++) D[o + gc] = rgb(r && r.k ? '#efe6da' : '#f6efe6'); continue; }
      for (const sg of lay.segs) {
        const p = sg.p, r = rowAtOff(p, d, sg.off).r, ov = sg.ed && sg.ed.s, ins = new Set(Object.keys(p.ins).length ? insByRow(p)[r] || [] : []);
        for (let gc = sg.start; gc < sg.end; gc++) {
          const c0 = gc - sg.x0; if (!lay.vis(d, gc) || masked(sg.m, p, d, c0)) continue;
          const e = ov ? ov[d + ',' + c0] : undefined; let f;
          if (e !== undefined) f = tone(e); else if (lay.edge(d, gc)) f = tone(lay.edgeSym); else if (c0 < 0 || c0 >= p.w) f = tone(extSym(p, r, c0));
          else { f = cellBg(p, r, c0, 'both'); if (f === '#ffffff') f = ins.has(c0) && lay.ins(d, sg, c0) ? '#8f7f6f' : tone(lay.sym(d, sg, c0, p.sym[r][c0])); }
          D[o + gc] = rgb(/^#[0-9a-f]{6}$/i.test(f) ? f : '#fffdf9');
        }
      }
    }
    x.putImageData(im, 0, 0); this.imgs.set(n, c); return c;
  },
  drawNow() {
    if (screenNow !== 'end' || !this.M) return; this.size(); if (!this.W) return; if (!this.view) { this.fitView(); return; }
    const cv = $('#end-cv'), ctx = cv.getContext('2d'), d = DPR(), cs = this.view.cs, S = this.st(cur), tags = [];
    ctx.setTransform(d, 0, 0, d, 0, 0); ctx.fillStyle = '#f6f1ea'; ctx.fillRect(0, 0, this.W, this.H); ctx.imageSmoothingEnabled = cs < 2;
    for (const g of this.shown()) {
      const p = this.pl(g), on = this.shown().length > 1 && g.id === this.gid;
      for (const n of [...g.nodes, ...g.fakes.map(f => ({ ...f, fake: true, a: 0, b: f.lay.g.length, eL: 0 }))]) {
        const lay = n.lay, s0 = startAbs(n.X); if (n.end < s0 || !lay.total) continue;
        const gx = n.G + p.x - lay.g[lay.shape.eL], v0 = s0 + n.dy + p.y, v1 = n.end + n.dy + p.y, x = this.X(gx), y = Math.min(this.Y(v0), this.Y(v1)), h = (v1 - v0 + 1) * cs, w = lay.total * cs;
        if (x > this.W || x + w < 0 || y > this.H || y + h < 0) { continue; }
        const key = n.fake ? lay : n; let im = this.imgs.get(key); if (!im) { im = this.img(n); this.imgs.set(key, im); }
        ctx.save(); if (this.flip) { ctx.translate(0, y * 2 + h); ctx.scale(1, -1); } ctx.drawImage(im, x, y, w, h); ctx.restore();
        if (cs >= 11) this.run(cur, () => { const F = { v: { cs }, M: { l: 0, r: 0, t: 0, b: 0 }, W: this.W, H: this.H, rowY: v => this.Y(v), colX: c => this.X(c) }, r = [this.rowAt(0), this.rowAt(this.H)].sort((a, b) => a - b), a = Math.max(v0, r[0] - 1), z = Math.min(v1, r[1] + 1); if (a <= z) { ctx.save(); Basis.cells(F, ctx, { lay, X: n.X, dx: gx, dy: n.dy + p.y }, a, z, Math.floor(-this.view.ox / cs) - 1, Math.ceil((this.W - this.view.ox) / cs) + 1, () => false); ctx.restore(); } });
        // Umriss
        ctx.strokeStyle = on ? '#2d6a8a' : 'rgba(45,38,32,.6)'; ctx.lineWidth = on ? 2 : 1.2; ctx.beginPath(); let pl = null;
        for (let v = v0; v <= v1; v++) { const r = Math.max(0, v - n.dy - p.y), lo = this.X(gx + lay.lo(r)), hi = this.X(gx + lay.hi(r)), Y = this.Y(v); for (const q of [lo, hi]) { ctx.moveTo(q, Y); ctx.lineTo(q, Y + cs); } if (pl && pl[0] !== lo) { ctx.moveTo(pl[0], this.flip ? Y : Y + cs); ctx.lineTo(lo, this.flip ? Y : Y + cs); } if (pl && pl[1] !== hi) { ctx.moveTo(pl[1], this.flip ? Y : Y + cs); ctx.lineTo(hi, this.flip ? Y : Y + cs); } if (v === v0) { const b = this.flip ? Y : Y + cs; ctx.moveTo(lo, b); ctx.lineTo(hi, b); } pl = [lo, hi]; }
        ctx.stroke();
        const rm = Math.max(0, Math.round((n.end + Math.max(0, s0)) / 2)); tags.push([n.X.name, (Math.max(0, x + (lay.lo(rm)) * cs) + Math.min(this.W, x + lay.hi(rm) * cs)) / 2, (Math.max(0, y) + Math.min(this.H, y + h)) / 2, Math.min(w, this.W), Math.min(h, this.H)]);
        if (n.X.round && !n.fake) { ctx.strokeStyle = '#1D9E75'; ctx.lineWidth = 2.5; ctx.setLineDash([7, 5]); ctx.beginPath(); for (const q of [this.X(gx + lay.lo(0)) - 4, this.X(gx + lay.hi(0)) + 4]) { ctx.moveTo(q, y); ctx.lineTo(q, y + h); } ctx.stroke(); ctx.setLineDash([]); }
      }
      if (g.id === this.gid && this.mark !== null && this.where === 'mark') {
        const n = Math.max(1, this.per), u = g.units.find(q => this.mark >= q[0] && this.mark <= q[1]), L = [this.mark]; if (S.mirror !== false && u && u[0] + u[1] - this.mark !== this.mark) L.push(u[0] + u[1] - this.mark); void n;
        ctx.strokeStyle = '#185FA5'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath(); for (const m of L) { const q = this.X(m + p.x); ctx.moveTo(q, Math.min(this.Y(g.y0 + p.y), this.Y(g.y1 + p.y))); ctx.lineTo(q, Math.max(this.Y(g.y0 + p.y), this.Y(g.y1 + p.y)) + cs); } ctx.stroke(); ctx.setLineDash([]);
      }
    }
    ctx.font = `bold 11px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [t, x, y, w, h] of tags) { if (h < 16) continue; let s = t; while (s.length > 2 && ctx.measureText(s).width + 12 > Math.max(60, w)) s = s.slice(0, -2) + '…'; const k = ctx.measureText(s).width + 12; pill(ctx, x - k / 2, y - 9, { w: k, h: 18 }, 'rgba(255,255,255,.9)'); ctx.fillStyle = '#4a4038'; ctx.fillText(s, x, y + 1); }
  },

  /* ---------- Maus und Finger ---------- */
  rowAt(y) { return this.flip ? Math.floor((y - this.view.oy) / this.view.cs) : Math.ceil((this.view.oy - y) / this.view.cs) - 1; },
  hit(x, y) {
    const c = (x - this.view.ox) / this.view.cs, v = this.rowAt(y);
    for (const g of [...this.shown()].reverse()) { const p = this.pl(g); for (const n of g.nodes) { const d = v - n.dy - p.y; if (d < startAbs(n.X) || d > n.end) continue; const r = Math.max(0, d), q = c - p.x - n.G + n.lay.g[n.lay.shape.eL]; if (q >= n.lay.lo(r) && q < n.lay.hi(r)) return { g, n, c: c - p.x }; } }
    return null;
  },
  wire() {
    if (this.wired) return; this.wired = true;
    const cv = $('#end-cv'), pts = new Map(), pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }; let a = null;
    new ResizeObserver(() => { if (screenNow === 'end') { const w = this.W; this.size(); if (Math.abs((w || 0) - this.W) > 60) this.fitView(); else this.draw(); } }).observe($('#end-wrap'));
    cv.addEventListener('pointerdown', e => {
      if (!this.view || e.button) return; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* schon weg */ }
      const q = pos(e); pts.set(e.pointerId, q);
      if (pts.size === 1) { const h = this.hit(q.x, q.y); a = { q, ox: this.view.ox, oy: this.view.oy, h, t: Date.now(), kind: '', moved: false }; } else if (pts.size === 2) { this.finish(a); const [m, n] = [...pts.values()]; a = { kind: 'pinch', d: Math.hypot(m.x - n.x, m.y - n.y) || 1, cs: this.view.cs, ox: this.view.ox, oy: this.view.oy, m: { x: (m.x + n.x) / 2, y: (m.y + n.y) / 2 } }; }
    });
    cv.addEventListener('pointermove', e => {
      const q = pos(e);
      if (!pts.has(e.pointerId)) { if (e.pointerType === 'mouse' && this.view) { const h = this.hit(q.x, q.y); cv.style.cursor = h && !this.pan && (this.loose(h.g) || this.sel) ? 'grab' : 'default'; } return; }
      if (!a) return; pts.set(e.pointerId, q); const v = this.view;
      if (a.kind === 'pinch') { if (pts.size < 2) return; const [m, n] = [...pts.values()], c = { x: (m.x + n.x) / 2, y: (m.y + n.y) / 2 }, cs = clamp(a.cs * Math.hypot(m.x - n.x, m.y - n.y) / a.d, .5, 60), k = cs / a.cs; v.cs = cs; v.ox = c.x - (a.m.x - a.ox) * k; v.oy = c.y - (a.m.y - a.oy) * k; this.draw(); return; }
      const dx = q.x - a.q.x, dy = q.y - a.q.y;
      if (!a.moved) { if (Math.abs(dx) + Math.abs(dy) < 6) return; a.moved = true; a.kind = this.grab(a); }
      if (a.kind === 'pan') { v.ox = a.ox + dx; v.oy = a.oy + dy; this.draw(); }
      if (a.kind === 'part') { const p = this.pl(a.h.g); p.x = a.px + Math.round(dx / v.cs); p.y = a.py + (this.flip ? 1 : -1) * Math.round(dy / v.cs); this.draw(); }
      if (a.kind === 'band') this.slide(a, Math.round(dx / v.cs));
    });
    const up = e => {
      if (!pts.has(e.pointerId)) return; const q = pos(e); pts.delete(e.pointerId);
      if (a && a.kind !== 'pinch') { if (a.moved) this.finish(a); else if (Date.now() - a.t < 600 && e.type === 'pointerup') this.tap(q); }
      a = null;
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); if (!this.view) return; if (e.ctrlKey || e.metaKey) { const q = pos(e); this.zoom(Math.exp(-e.deltaY * .01), q.x, q.y); } else { this.view.ox -= e.deltaX; this.view.oy -= e.deltaY; this.draw(); } }, { passive: false });
    const on = (id, f) => { $(id).onclick = f; };
    on('#end-home', () => { saveNow(); show('proj'); }); on('#end-undo', () => this.undo()); on('#end-flip', () => { this.flip = !this.flip; $('#end-flip').classList.toggle('on', this.flip); this.fitView(); });
    on('#end-fit', () => this.fitView()); on('#end-in', () => this.zoom(1.35)); on('#end-out', () => this.zoom(1 / 1.35)); on('#end-pan', () => { this.pan = !this.pan; $('#end-pan').classList.toggle('on', this.pan); });
  },
  loose(g) { const p = this.pl(g); return !!p && g !== this.M.groups[0] && !p.fix; },
  grab(a) {
    if (this.pan || !a.h) return 'pan';
    if (this.loose(a.h.g)) { const p = this.pl(a.h.g); a.px = p.x; a.py = p.y; this.gid = a.h.g.id; return 'part'; }
    const b = this.st(cur).bands.find(x => x.id === this.sel); if (!b || (b.groups && !b.groups.includes(a.h.g.id))) return 'pan';
    if (this.knit(cur) && !this.allowed.has(cur.id)) { this.may().then(ok => { if (ok) toast('Jetzt kannst du das Muster ziehen', 2500); }); return 'none'; }
    a.snap = this.snap0(cur); a.last = 0; a.band = b.id; return 'band';
  },
  // Muster ziehen: alle Lektionen des Teils (und des gespiegelten Gegenstücks) gehen mit
  slide(a, d) { if (d === a.last) return; this.nudge(a.band, a.h.g.id, d - a.last); a.last = d; this.apply(cur); this.M = this.map(cur); this.imgs.clear(); this.draw(); },
  nudge(id, gid, d) { const b = this.st(cur).bands.find(x => x.id === id), g = this.g(gid); b.rel = b.rel || {}; this.withTwin(this.M, g).forEach((h, i) => { b.rel[h.id] = (b.rel[h.id] || 0) + (i ? -d : d); }); },
  finish(a) {
    if (!a) return;
    if (a.kind === 'part') { saveNow(); this.panel(); }
    if (a.kind === 'band' && a.snap) { if (a.last) { this.hist.push(a.snap); saveNow(); } a.snap = null; this.reload(); }
  },
  tap(q) {
    const h = this.hit(q.x, q.y); if (!h) return; this.gid = h.g.id;
    const x = Math.round(h.c), n = this.run(cur, () => rowStitchCols(h.n.lay, Math.max(0, this.rowAt(q.y) - h.n.dy - this.pl(h.g).y)).length);
    if (this.where === 'mark') this.mark = x;
    const j = Math.floor(h.c) - h.n.G; let w = 0, it = null; for (const k of h.n.X.layout) { const z = Basis.itemW(h.n.X, k); if (j >= w && j < w + z) { it = k; break; } w += z; }
    const p = it && it.kind === 'pat' ? patById(h.n.X, it.pid) : null; if (it && it.e) this.sel = it.e;
    toast(`${h.n.X.name}: ${p ? p.name : it ? plainName(it) : 'Randmasche'} · ${n} M`, 2200); this.panel(); this.draw();
  },

  /* ---------- Bedienfelder ---------- */
  old() {
    const R = new Map();
    for (const n of this.M.at.values()) for (const it of this.und(n.X)) { if (!it.pid) continue; const p = patById(n.X, it.pid); if (!p) continue; const k = PulliCore.baseName(p.name), o = R.get(k) || { name: k, les: new Set(), p }; o.les.add(n.X); R.set(k, o); }
    return [...R.values()].sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }));
  },
  panel() {
    const el = $('#end-panel'), S = this.st(cur), M = this.M, sc = el.scrollTop;
    if (!M.groups.length) { el.innerHTML = '<p class="hint">Noch keine Lektion hat eine Strickschrift.</p>'; return; }
    const old = this.old(), g = this.g(), opt = (v, t, on) => `<option value="${esc(v)}" ${on ? 'selected' : ''}>${esc(t)}</option>`, b = S.bands.find(x => x.id === this.sel), tw = this.twin(M, g);
    const bt = x => { const m = this.master(cur, x.pid), G = x.groups ? M.groups.filter(h => x.groups.includes(h.id)).map(h => h.top.name).join(', ') : ''; return `${m ? m.name : '?'} · ${x.rep === 'all' ? (x.free ? 'auf freien Maschen' : 'überall') : x.rep + ' mal'}${G ? ' · ' + G : ''}`; };
    const tray = M.groups.slice(1), T = this.start, rows = [...M.at.values()].map(n => { const c = this.counts(n), o = T.get(n.X.id) || c, t = q => (q[0] === q[1] ? `${q[0]} M` : `${q[0]} bis ${q[1]} M`); return `<div class="ez-ls${o[0] !== c[0] || o[1] !== c[1] ? ' on' : ''}"><span>${esc(n.X.name)}</span><span>${o[0] !== c[0] || o[1] !== c[1] ? `<s>${t(o)}</s> ` : ''}${t(c)}</span></div>`; }).reverse().join('');
    el.innerHTML = `<div class="sec"><h3>Verwendete Muster</h3>
      <div class="ez-chips">${S.bands.map(x => `<span class="ez-ch new${x.id === this.sel ? ' sel' : ''}"><button class="t" data-sel="${x.id}">${esc(bt(x))}</button><button data-ed="${x.pid}" title="Muster zeichnen">✎</button><button data-bx="${x.id}" title="Löschen">✕</button></span>`).join('')}
      ${old.map((o, i) => `<span class="ez-ch"><span class="t">${esc(o.name)} <small>${o.les.size} ${o.les.size === 1 ? 'Lektion' : 'Lektionen'}</small></span>${this.master(cur, o.p.id) ? `<button data-ed="${o.p.id}" title="Muster zeichnen">✎</button>` : ''}<button data-sw="${i}" title="Durch ein anderes Muster ersetzen">⇄</button><button data-ox="${i}" title="Löschen">✕</button></span>`).join('') || (S.bands.length ? '' : '<p class="hint">Keine Muster, alles rechts.</p>')}</div>
      <div class="row-btns"><button class="btn primary" data-a="add">+ Muster einsetzen</button>${old.length || S.bands.length ? '<button class="btn" data-a="clear">Alle löschen</button>' : ''}</div>
      ${b ? `<div class="ez-row"><b>${esc((this.master(cur, b.pid) || {}).name || '')}</b><button class="btn" data-a="mid">Zentrieren</button><button class="btn" data-a="l" title="Nach links">◀</button><button class="btn" data-a="r" title="Nach rechts">▶</button><button class="btn" data-a="u" title="Eine Reihe höher">▲</button><button class="btn" data-a="d" title="Eine Reihe tiefer">▼</button></div><p class="hint">Oder am Pulli anfassen und nach links oder rechts ziehen.</p>` : ''}</div>
      <div class="sec"><h3>Maschen</h3>
      <div class="ez-row">${this.shown().length > 1 ? `<select data-f="gid">${this.shown().map(h => opt(h.id, h.top.name, h === g)).join('')}</select>` : ''}<select data-f="where">${opt('side', g.units.length > 1 ? 'Seiten von Vorder- und Rückenteil' : 'an beiden Seiten', this.where === 'side')}${opt('mid', g.units.length > 1 ? 'Mitte vorn und hinten' : 'in der Mitte', this.where === 'mid')}${g.arms.length ? opt('arm', 'unter den Armen', this.where === 'arm') : ''}${opt('mark', 'an einer Stelle, die ich antippe', this.where === 'mark')}</select>
      <label><input type="number" data-f="per" min="1" max="200" inputmode="numeric" value="${this.per}"> M je Stelle</label></div>
      ${this.where === 'mark' ? `<div class="ez-row"><label><input type="checkbox" data-f="mirror" ${S.mirror !== false ? 'checked' : ''}> auf der anderen Seite genauso</label><span class="hint">${this.mark === null ? 'Jetzt am Pulli auf die Stelle tippen.' : 'Stelle ist blau markiert.'}</span></div>` : ''}
      ${tw ? `<div class="ez-row"><label><input type="checkbox" data-f="twin" ${S.twin !== false ? 'checked' : ''}> „${esc(tw.top.name)}“ genauso ändern</label></div>` : ''}
      <div class="row-btns"><button class="btn" data-a="plus">+ Maschen</button><button class="btn" data-a="minus">− Maschen löschen</button></div></div>
      <div class="sec"><h3>Rundstricken</h3><div class="row-btns"><button class="btn" data-a="fit">Geht das Muster in der Runde auf?</button></div><div id="end-fitbox">${this.checked ? this.fitHtml() : ''}</div></div>
      ${tray.length ? `<div class="sec"><h3>Teile</h3><p class="hint">Teile, auf denen nichts aufbaut, zum Beispiel Ärmel. Anlegen, an die Stelle ziehen und fixieren.</p>
      <div class="ez-row"><span>Hauptteil</span><select data-f="main">${M.groups.map((h, i) => opt(h.id, h.top.name, !i)).join('')}</select></div>
      ${tray.map(h => { const p = this.pl(h); return `<div class="ez-ls"><span>${esc(h.top.name)}</span><span class="ez-row">${p ? `<button class="btn" data-fix="${h.id}">${p.fix ? '🔒 lösen' : 'Fixieren'}</button><button class="btn ghost" data-off="${h.id}">Wegnehmen</button>` : `<button class="btn" data-put="${h.id}">+ Anlegen</button>`}</span></div>`; }).join('')}</div>` : ''}
      <div class="sec"><h3>Lektionen</h3><p class="hint">Maschen am Anfang und am Ende. Änderungen sind hervorgehoben.</p>${rows}</div>`;
    el.scrollTop = sc; this.bindPanel(el, old); $('#end-undo').disabled = !this.hist.length;
  },
  bindPanel(el, old) {
    const S = this.st(cur), root = cur, q = (s, f) => el.querySelectorAll(s).forEach(x => f(x, x.dataset)), ok = fn => async () => { if (await this.may()) fn(); };
    q('[data-sel]', (x, d) => x.onclick = () => { this.sel = d.sel; this.panel(); });
    q('[data-ed]', (x, d) => x.onclick = ok(() => { const m = this.master(root, d.ed); if (!m) return; saveNow(); this.hist.push(this.snap0(root)); this.editing = true; curPat = m; show('edit'); }));
    q('[data-bx]', (x, d) => x.onclick = ok(() => this.change(root, () => { S.bands = S.bands.filter(b => b.id !== d.bx); }, 'Muster gelöscht')));
    q('[data-ox]', (x, d) => x.onclick = ok(() => this.change(root, () => this.wipe(root, new Set([old[+d.ox].name])), `„${old[+d.ox].name}“ ist überall gelöscht, dort sind jetzt rechte Maschen`)));
    q('[data-sw]', (x, d) => x.onclick = ok(() => this.pickPat(`„${old[+d.sw].name}“ ersetzen durch`, m => this.change(root, () => this.swap(root, old[+d.sw].name, this.adopt(m)), `In ${old[+d.sw].les.size} Lektionen ersetzt`))));
    const A = {
      add: () => this.addSheet(), clear: async () => { if (await ask('Alle Muster löschen?', { text: 'In allen Lektionen werden daraus rechte Maschen. Maschenzahl, Form und Längen bleiben. Das geht mit „Rückgängig“ zurück.', ok: 'Alle löschen', danger: true })) this.change(root, () => { S.bands = []; this.wipe(root, new Set(old.map(o => o.name))); }, 'Alle Muster gelöscht'); },
      mid: () => this.change(root, () => { const b = S.bands.find(x => x.id === this.sel); b.rel = {}; }, 'Zentriert'), l: () => this.change(root, () => this.nudge(this.sel, this.gid, -1)), r: () => this.change(root, () => this.nudge(this.sel, this.gid, 1)),
      u: () => this.change(root, () => { const b = S.bands.find(x => x.id === this.sel); b.row = (b.row || 0) + 1; }), d: () => this.change(root, () => { const b = S.bands.find(x => x.id === this.sel); b.row = (b.row || 0) - 1; }),
      plus: () => this.stitch(1), minus: () => this.stitch(-1), fit: () => { this.checked = true; this.panel(); },
    };
    q('[data-a]', (x, d) => x.onclick = d.a === 'fit' ? A.fit : ok(A[d.a]));
    q('[data-f]', (x, d) => x.onchange = () => {
      if (d.f === 'per') { this.per = clamp(parseInt(x.value) || 1, 1, 200); x.value = this.per; return; }
      if (d.f === 'mirror' || d.f === 'twin') S[d.f] = x.checked; else if (d.f === 'main') { S.main = x.value; delete S.place[x.value]; saveNow(); this.reload(); this.fitView(); return; } else { this[d.f] = x.value; if (d.f === 'gid') this.mark = null; }
      saveSoon(); this.panel(); this.draw();
    });
    q('[data-put]', (x, d) => x.onclick = () => { const h = this.g(d.put), m = this.M.groups[0], right = /recht/i.test(h.top.name), left = /link/i.test(h.top.name), n = this.shown().filter(s => s !== m && (this.pl(s).x < m.x0) === left).length, w = h.x1 - h.x0 + 6; S.place[h.id] = { x: left && !right ? m.x0 - 6 - h.x1 - n * w : m.x1 + 6 - h.x0 + n * w, y: m.y1 - h.y1, fix: false }; this.gid = h.id; saveNow(); this.panel(); this.fitView(); });
    q('[data-off]', (x, d) => x.onclick = () => { delete S.place[d.off]; saveNow(); this.panel(); this.draw(); });
    q('[data-fix]', (x, d) => x.onclick = () => { S.place[d.fix].fix = !S.place[d.fix].fix; saveNow(); this.panel(); this.draw(); });
    q('[data-rap]', x => x.onchange = () => { this.rap = clamp(parseInt(x.value) || 0, 0, 400); this.panel(); });
    q('[data-fitd]', (x, d) => x.onclick = ok(() => { const [w, per] = d.fitd.split('|'); this.doStitch(w, +per); }));
  },
  // fremdes Muster als Kopie übernehmen; gleiche Muster nur einmal
  adopt(p) { const S = this.st(cur), k = TeileCore.key(p); let m = S.pats.find(x => TeileCore.key(x) === k); if (!m) { m = Object.assign(copyPattern(p), { img: null }); delete m.auto; delete m.imgOff; S.pats.push(m); } return m.id; },
  // Muster auswählen: hier eingesetzte, aus den Lektionen, aus „Meine Muster“ oder neu zeichnen
  pickPat(title, done, extra = '', read = () => null) {
    const S = this.st(cur), seen = new Set(), list = [], add = (p, t) => { if (p.auto) return; const k = TeileCore.key(p); if (seen.has(k)) return; seen.add(k); list.push([p, t]); };
    S.pats.forEach(p => add(p, 'schon eingesetzt')); [...library].sort((a, b) => (a.folder || '').localeCompare(b.folder || '', 'de') || a.name.localeCompare(b.name, 'de', { numeric: true })).forEach(p => add(p, p.folder ? 'Meine Muster · ' + p.folder : 'Meine Muster')); Basis.all(cur).forEach(l => l.patterns.forEach(p => add(p, l.name)));
    const s = sheet(`<h3>${esc(title)}</h3>${extra}<div class="cus-list">${list.map(([p, t], i) => `<div class="cus-row"><button class="cus-pick" data-i="${i}"><canvas width="88" height="88" style="width:44px;height:44px"></canvas><span><b>${esc(p.name)}</b><small>${p.w} M × ${p.h} Reihen · ${esc(t)}</small></span></button></div>`).join('')}</div>
      <div class="row-btns"><button class="btn" data-close>Abbrechen</button><button class="btn" data-new>+ Neu zeichnen</button></div>`);
    s.root.querySelectorAll('[data-i]').forEach(b => { const p = list[+b.dataset.i][0]; patThumb(b.querySelector('canvas'), p); b.onclick = () => { const o = read(s.root); s.close(); done(p, o); }; });
    s.root.querySelector('[data-new]').onclick = () => { const o = read(s.root); s.close(); patternDialog('Neues Muster', 'Anlegen & zeichnen', v => { const p = newPattern(v); S.pats.push(p); const ok = done(p, o); if (ok === false) return; this.editing = true; curPat = p; saveNow(); show('edit'); }, { name: 'Muster ' + (S.pats.length + 1), w: 12, h: 8 }); };
  },
  addSheet() {
    const root = cur, S = this.st(root), G = this.M.groups, free = [...this.M.at.values()].some(n => this.und(n.X).some(it => it.fr));
    this.pickPat('Muster einsetzen', (p, o) => {
      const pid = S.pats.includes(p) ? p.id : this.adopt(p), b = { id: uid(), pid, rep: o.rep === 'all' || o.rep === 'free' ? 'all' : clamp(o.n || 1, 1, 100), free: o.rep === 'free', groups: o.g ? [...new Set(this.withTwin(this.M, this.g(o.g)).map(h => h.id))] : null, rel: {}, row: 0 };
      this.sel = b.id; return this.change(root, () => { if (b.rep === 'all') S.bands.push(b); else S.bands.unshift(b); }, b.rep === 'all' ? 'Einmal eingesetzt, gilt in allen Lektionen' : 'Eingesetzt');
    }, `<div class="ez-row"><label>Wie oft <select id="ps-rep"><option value="all">wiederholt sich überall</option>${free ? '<option value="free">wiederholt sich auf den freien Maschen</option>' : ''}<option value="n">nur so oft:</option></select></label><input type="number" id="ps-n" min="1" max="100" value="1" inputmode="numeric" style="width:72px"></div>${G.length > 1 ? `<div class="ez-row"><label>Wo <select id="ps-g"><option value="">am ganzen Pulli</option>${G.map(g => `<option value="${g.id}">nur ${esc(g.top.name)}</option>`).join('')}</select></label></div>` : ''}<p class="hint">Jetzt das Muster antippen. Es wird mittig eingesetzt, schieben kannst du danach.</p>`,
    r => ({ rep: r.querySelector('#ps-rep').value, n: parseInt(r.querySelector('#ps-n').value), g: r.querySelector('#ps-g') ? r.querySelector('#ps-g').value : '' }));
  },
  stitch(f) { const el = $('#end-panel [data-f=per]'); this.per = clamp(parseInt(el.value) || 1, 1, 200); this.doStitch(this.where, f * this.per); },
  doStitch(where, n) {
    const root = cur, M = this.M, g = this.g(), list = []; let err = '';
    if (where === 'one') { const a = g.arms.length ? g.arms[g.arms.length - 1] : null, u = g.units[0]; list.push({ g, ops: [a ? { x: Math.floor((a[1] + a[2]) / 2) - (n < 0 ? Math.floor(-n / 2) : 0), n, k: a[0] } : { x: Math.round((u[0] + u[1]) / 2), n }] }); } else for (const h of this.withTwin(M, g)) {
      let mark = this.mark; if (where === 'mark' && h !== g && mark !== null) { const u = g.units.find(q => mark >= q[0] && mark <= q[1]) || g.units[0], v = h.units[0]; mark = v[0] + (u[1] - mark) - (n < 0 ? -n : 0); }
      const o = this.ops(M, h, where, n, mark); if (o.err) { err = o.err; break; } list.push({ g: h, ops: o.ops });
    }
    if (err) { toast(err, 3000); return; }
    const p = list[0].ops.length; this.change(root, () => this.stitches(root, list), `${Math.abs(n)} M ${n > 0 ? 'dazu' : 'gelöscht'}${p > 1 ? ` an ${p} Stellen` : ''}, in allen Lektionen`);
  },
  fitHtml() {
    const S = this.st(cur), g = this.g(), all = S.bands.find(b => b.rep === 'all' && (!b.groups || b.groups.includes(g.id))), def = all ? this.master(cur, all.pid).w : Math.max(0, ...this.old().map(o => (o.p.w))), w = this.rap || def;
    const inp = `<div class="ez-row"><label>Rapport <input type="number" data-rap min="1" max="400" inputmode="numeric" value="${w || ''}"> M</label></div>`; if (!w) return inp;
    const r = this.fit(this.M, g, w), N = { side: n => `${n} an jeder Seite`, arm: n => `${n} unter jedem Arm`, mid: n => `${n} in jeder Mitte`, one: n => `${n} an einer Stelle` };
    return `${inp}${r.X.round ? '' : `<p class="hint">„${esc(r.X.name)}“ ist auf „hin und zurück“ eingestellt. Gerechnet wird, als wäre es eine Runde.</p>`}${r.rest ? `<p class="fm-warn">${esc(r.X.name)}: ${r.T} M in der Runde, ${r.rest} M bleiben übrig.</p><div class="ez-col">${r.res.map(o => `<button class="btn" data-fitd="${o.where}|${o.per}">${o.d > 0 ? '+ ' : '− '}${Math.abs(o.d)} M = ${o.n} Rapporte <small>(${N[o.where](Math.abs(o.per))})</small></button>`).join('')}</div>` : `<p class="fm-ok">${esc(r.X.name)}: ${r.T} M = ${r.n} × ${w} M. Das Muster geht genau auf.</p>`}`;
  },
});
