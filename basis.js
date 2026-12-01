'use strict';
/* Lektionen bauen aufeinander auf: blass darunter zeigen, verschieben, fixieren, spiegeln, kopieren.
   l.place = { gx, y, all, win, fix }: gx = Spalte der Lektion davor unter der eigenen Spalte 0, y = Reihen höher,
   win = die Form wurde von Hand verschoben (form.at gehört dann der Nutzerin), all = Muster wandert mit
   l.fin = letzte gestrickte Reihe, wenn die Lektion ohne Abhaken als fertig eingetragen wurde */
const Basis = {
  COL: '#f6f1ea',
  /* ---------- Beziehungen ---------- */
  all(l) { const r = rootOf(l); return [...(r.lessons || []), ...(r.layout.length ? [r] : [])]; },
  find(l, id) { return id ? this.all(l).find(x => x.id === id) : null; },
  deps(l) { const c = l.cont; return !c ? [] : c.join ? c.join.blocks.filter(b => b.src.startsWith('les:')).map(b => b.src.slice(4)) : [c.id]; },
  needs(l, id, seen = new Set()) { if (seen.has(l.id)) return false; seen.add(l.id); return this.deps(l).some(d => { if (d === id) return true; const x = this.find(l, d); return !!x && this.needs(x, id, seen); }); },
  // worauf kann l aufbauen? (nicht auf sich selbst und nicht im Kreis)
  cands(l) { return this.all(l).filter(x => x !== l && !this.needs(x, l.id)); },
  end(p) {
    if (!p.layout.length) return -1;
    if (p.done && Number.isFinite(p.fin)) return p.fin;
    const st = stopOf(p), e = Math.max(-1, st.on ? st.i : p.done ? p.abs : p.abs - 1);
    return st.on || p.done ? e : Math.max(e, Pulli.planning ? Pulli.len(p) : p.plan > 0 ? p.plan : -1);
  },
  text(l) {
    const c = l.cont; if (!c) return '';
    if (c.join) return 'baut auf ' + c.join.blocks.map(b => b.t === 'new' ? `${b.n || 0} M` : `„${esc(Join.nameOf(l, b))}“`).join(' + ');
    const p = this.find(l, c.id); return `baut auf „${esc(p ? p.name : c.name)}“`;
  },
  // „Starten“: Was darunter liegt, ist fertig
  async ready(l) {
    const deep = (x, seen) => { for (const id of this.deps(x)) { const p = this.find(x, id); if (!p || seen.has(p)) continue; seen.add(p); if (Lek.isLesson(p) && !p.done && stopOf(p).on) p.done = true; deep(p, seen); } };
    for (const id of this.deps(l)) {
      const p = this.find(l, id); if (!p || !Lek.isLesson(p) || p.done) continue;
      if (Weiter.begun(l)) { const e = l.cont.join ? Join.endOf(l, id) : l.cont.end; if (!stopOf(p).on && p.layout.length && Number.isFinite(e)) p.fin = e; p.done = true; continue; }
      const b = l.cont.join && l.cont.join.blocks.find(x => x.src === 'les:' + id);
      if (!p.layout.length || stopOf(p).on || p.abs > startAbs(p) || (b && b.row)) { if (b && b.row && p.layout.length) p.fin = Math.max(0, FormCore.index(p.pre, b.row)); p.done = true; toast(`„${p.name}“ ist jetzt fertig`, 2500); continue; }
      const r = await this.askRow(p, `Ist „${p.name}“ schon gestrickt?`, 'Hier ist noch keine Reihe abgehakt. Bis zu welcher Reihe hast du gestrickt?', 'Noch nicht, trotzdem starten');
      if (r === null) return false;
    }
    deep(l, new Set([l]));
    return true;
  },
  // fragt nach der letzten Reihe und markiert als fertig. true = fertig, false = anders weiter, null = abgebrochen
  askRow(p, title, text, alt) {
    return new Promise(res => {
      let out = null; const e = this.end({ ...p, done: true, fin: undefined }), def = p.abs > startAbs(p) || stopOf(p).on ? rowNo(p, e) : '';
      const s = sheet(`<h3>${esc(title)}</h3><p class="hint">${esc(text)}</p><label><span>Gestrickt bis ${p.round ? 'Runde' : 'Reihe'}</span><input type="number" id="dn-row" min="1" max="5000" inputmode="numeric" value="${def || ''}"></label><p class="fm-err" id="dn-err" hidden></p>
        <div class="menu-list"><button class="btn primary" data-k="ok">Fertig gestrickt</button>${alt ? `<button class="btn" data-k="alt">${esc(alt)}</button>` : ''}<button class="btn ghost" data-close>Abbrechen</button></div>`, { onClose: () => res(out) });
      const q = x => s.root.querySelector(x);
      q('[data-k=ok]').onclick = () => {
        const n = parseInt(q('#dn-row').value), i = FormCore.index(p.pre, n);
        if (!(n >= 1 && n <= 5000) || i < 0) { q('#dn-err').hidden = false; q('#dn-err').textContent = `Bitte eine Reihe ab ${rowNo(p, 0)} eintragen.`; return; }
        p.done = true; if (i === e && p.abs > startAbs(p)) delete p.fin; else p.fin = i;
        out = true; s.close();
      };
      if (alt) q('[data-k=alt]').onclick = () => { out = false; s.close(); };
    });
  },
  open(p) { p.done = false; delete p.fin; delete p.plan; },

  /* ---------- Lage ---------- */
  logic(lay, gc) { let k = lay.g.indexOf(gc); if (k < 0) k = lay.g.findIndex(x => x > gc); return (k < 0 ? lay.g.length : k) - lay.shape.eL; },
  span(lay, i) { const c = rowStitchCols(lay, Math.max(0, i)); return c.length ? [this.logic(lay, c[0]), this.logic(lay, c[c.length - 1]) + 1] : [0, 0]; },
  gcAt(lay, k) { const g = lay.g, n = g.length; return k < 0 ? g[0] + k : k >= n ? g[n - 1] + k - n + 1 : g[k]; },
  gx(l, lay, lp, e) {
    const pl = l.place; if (pl && Number.isFinite(pl.gx)) return pl.gx;
    if (!l.cont.own) return 0;
    const a = this.span(lp, e + 1), b = this.span(lay, 0); return Math.round((a[0] + a[1] - b[0] - b[1]) / 2);
  },
  // Stücke direkt unter l; dx/dy rechnen deren Spalten und Reihen in die von l um
  under(l, lay) {
    if (!l.cont || !lay.g.length) return [];
    if (l.cont.join) return Join.under(l, lay);
    const p = this.find(l, l.cont.id); if (!p || !p.layout.length) return [];
    const e = this.end(p), lp = knitLayout(p, e + 4); if (!lp.g.length) return [];
    return [{ X: p, lay: lp, end: e, dx: lay.g[lay.shape.eL] - this.gcAt(lp, lp.shape.eL + this.gx(l, lay, lp, e)), dy: startAbs(l) - 1 - e - ((l.place && l.place.y) || 0) }];
  },
  pieces(l, lay) {
    const out = [], seen = new Set([l]);
    const walk = (y, ly, dx, dy, n) => { for (const b of this.under(y, ly)) { if (seen.has(b.X)) continue; seen.add(b.X); const q = { ...b, dx: dx + b.dx, dy: dy + b.dy, top: n === 0 }; out.push(q); if (n < 30) walk(b.X, b.lay, q.dx, q.dy, n + 1); } };
    walk(l, lay, 0, 0, 0);
    // andere Teile auf derselben Lektion (z. B. die zweite Schulter)
    const me = l.cont && !l.cont.join && out[0];
    if (me) for (const s of this.all(l)) {
      if (seen.has(s) || !s.cont || s.cont.join || s.cont.id !== l.cont.id || !s.layout.length) continue;
      const e = this.end(s), ls = knitLayout(s, e + 4), u = this.under(s, ls)[0];
      if (u) out.push({ X: s, lay: ls, end: e, dx: me.dx - u.dx, dy: me.dy - u.dy });
    }
    return out;
  },
  itemW: (l, it) => it.kind === 'plain' ? it.n : it.tn || (patById(l, it.pid) || { w: 0 }).w,
  width(l) { return l.layout.reduce((a, it) => a + this.itemW(l, it), 0); },
  fresh(l) { for (const p of this.all(l)) invalidateMasks(p); },

  /* ---------- Blass zeichnen ---------- */
  draw(V, ctx, lay) {
    const l = lay.pr; if (!l.cont) return;
    const { cs, ox, oy } = V.v, hi = Math.floor(oy / cs) + 1, lo = Math.ceil((oy - V.ch) / cs) - 1, g0 = Math.floor(-ox / cs), g1 = Math.floor((V.cw - ox) / cs);
    const d0 = V.dMin, d1 = V.dMax, mine = (d, gc) => d >= d0 && d <= d1 && gc >= 0 && gc < lay.total && lay.vis(Math.max(0, d), gc), labels = [];
    for (const b of this.pieces(l, lay)) {
      const X = b.X, s0 = startAbs(X); if (b.end < s0) continue;
      const a = Math.max(lo, s0 + b.dy), z = Math.min(hi, b.end + b.dy); if (a > z) continue;
      ctx.save(); ctx.globalAlpha = .24;
      this.cells(V, ctx, b, a, z, g0, g1, mine);
      ctx.restore();
      ctx.strokeStyle = 'rgba(45,38,32,.38)'; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let v = a; v <= z; v++) { const d = Math.max(0, v - b.dy), y = V.rowY(v); for (const [c, n] of [[b.lay.lo(d), 0], [b.lay.hi(d), -1]]) if (!mine(v, c + b.dx + n)) { const x = Math.round(V.colX(c + b.dx)) + .5; ctx.moveTo(x, y); ctx.lineTo(x, y + cs); } }
      ctx.stroke(); ctx.lineWidth = 1;
      labels.push([b, a, z]);
    }
    ctx.font = `bold 11px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [b, a, z] of labels) {
      const d = Math.max(0, z - b.dy), x0 = Math.max(V.M.l, V.colX(b.lay.lo(d) + b.dx)), x1 = Math.min(V.W - V.M.r, V.colX(b.lay.hi(d) + b.dx)), y0 = Math.max(V.M.t, V.rowY(z)), y1 = Math.min(V.H - V.M.b, V.rowY(a) + cs);
      if (x1 - x0 < 24 || y1 - y0 < 24) continue;
      const t = (b.X.done ? '✓ ' : '') + b.X.name, w = ctx.measureText(t).width + 12, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      pill(ctx, cx - w / 2, cy - 10, { w, h: 20 }, 'rgba(255,255,255,.92)'); ctx.fillStyle = '#6b5f54'; ctx.fillText(t, cx, cy + 1);
    }
    if (l.cont.join) Join.mark(V, ctx, lay);
    if (this.moving && l.cont.join) Join.frame(V, ctx, lay);
    else if (this.moving) { const y0 = V.rowY(Math.min(d1, Math.max(hi, 0))), y1 = V.rowY(d0) + cs, x0 = V.colX(lay.lo(0)), x1 = V.colX(lay.hi(0)); ctx.strokeStyle = '#2d6a8a'; ctx.lineWidth = 3; ctx.setLineDash([9, 6]); ctx.strokeRect(x0 - 1.5, Math.max(y0, V.M.t + 2), x1 - x0 + 3, y1 - Math.max(y0, V.M.t + 2)); ctx.setLineDash([]); ctx.lineWidth = 1; }
  },
  cells(V, ctx, b, a, z, g0, g1, mine) {
    const lay = b.lay, X = b.X, cs = V.v.cs, view = cur.view, spans = [], ink = '#2d2620';
    const F = { v: V.v, M: V.M, W: V.W, rowY: d => V.rowY(d + b.dy), colX: c => V.colX(c + b.dx) };
    for (let v = a; v <= z; v++) {
      const d = v - b.dy, y = V.rowY(v);
      if (d < 0) { if (!mine(v, lay.lo(0) + b.dx)) FormUI.drawPre(F, ctx, lay, d, [], false); continue; }
      for (const sg of lay.segs) {
        if (sg.end + b.dx <= g0 || sg.start + b.dx > g1) continue;
        const p = sg.p, r = rowAtOff(p, d, sg.off).r, o = sg.ed && sg.ed.s, from = Math.max(sg.start, g0 - b.dx), to = Math.min(sg.end - 1, g1 - b.dx);
        for (let gc = from; gc <= to; gc++) {
          const c = gc - sg.x0, x = V.colX(gc + b.dx);
          if (!lay.vis(d, gc) || masked(sg.m, p, d, c) || mine(v, gc + b.dx)) continue;
          const ov = o ? o[d + ',' + c] : undefined; let s, bg = '#ffffff';
          if (ov !== undefined) s = ov;
          else if (lay.edge(d, gc)) s = lay.edgeSym;
          else if (c < 0 || c >= p.w) s = extSym(p, r, c);
          else {
            s = lay.sym(d, sg, c, p.sym[r][c]);
            if (s === 'cable' || s === 'cov') {
              let cc = c; while (cc > 0 && p.sym[r][cc] === 'cov') cc--;
              const df = p.cab[r + ',' + cc], ok = df && lay.fits(d, sg.x0 + cc, df.w);
              bg = cellBg(p, r, ok ? cc : c, view);
              if (ok) { if (s === 'cable' || gc === from) spans.push([V.colX(sg.x0 + cc + b.dx), y, df, bg]); continue; }
              s = 'k';
            } else bg = cellBg(p, r, c, view);
          }
          if (s === 'ns') bg = '#b9b2aa';
          ctx.fillStyle = bg; ctx.fillRect(x, y, cs, cs);
          ctx.strokeStyle = 'rgba(45,38,32,.4)'; ctx.lineWidth = 1; ctx.strokeRect(Math.round(x) + .5, Math.round(y) + .5, cs, cs);
          if (view !== 'col' && s !== 'ns') drawGlyph(ctx, s, x, y, cs, inkFor(bg));
        }
        const ins = (insByRow(p)[r] || []).filter(c => lay.ins(d, sg, c)), own = sg.ed ? editsByRow(sg.ed).y[d] || [] : [];
        for (const c of [...ins, ...own]) { const gc = sg.x0 + c; if (gc >= lay.lo(d) && gc <= lay.hi(d) && !mine(v, gc + b.dx)) drawIns(ctx, V.colX(gc + b.dx), y + cs / 2, cs); }
      }
      const e = lay.shape.on && view !== 'col' ? lay.shape.ev(d) : null;
      if (e) for (const [n, gx] of [[e.l, lay.lo(d) + lay.shape.edge], [e.r, lay.hi(d) - lay.shape.edge]]) if (n && !mine(v, gx + b.dx)) FormUI.mark(ctx, V.colX(gx + b.dx), y + cs / 2, cs, n, FormUI.leanAt(X, gx === lay.lo(d) + lay.shape.edge));
    }
    for (const [x, y, c, bg] of spans) drawSpan(ctx, x, y, cs, c, bg, inkFor(bg), view !== 'col');
  },

  /* ---------- Verschieben und fixieren ---------- */
  moving: false,
  can(l) { return !!l && !!l.cont && l.layout.length > 0 && this.under(l, knitLayout(l, 4)).length > 0; },
  // true: nur die Form wandert über das Muster, das Muster passt weiter zur Lektion darunter
  slide: l => !!(l.form && l.form.on && !l.cont.own && !(l.place && l.place.all)),
  move(dx, dy) {
    const l = cur, V = knitView, pl = l.place = l.place || {}; if (pl.fix) { toast('Fixiert. Zum Schieben erst lösen.'); return; }
    let lay = knitLayout(l, 4), u = this.under(l, lay)[0]; if (!u) return;
    const x0 = V.colX(u.dx), y0 = V.rowY(u.dy);
    if (dx) {
      if (this.slide(l)) {
        // nur so weit, wie das Muster reicht
        const s = lay.shape, old = l.form.at, was = pl.win, at = s.lo(0) - s.eL, max = lay.g.length - s.eL - s.eR - (s.hi(0) - s.lo(0)), end = clamp(at + dx, Math.min(0, at), Math.max(max, at)); let to = end;
        pl.win = true;
        for (; to !== at; to -= Math.sign(dx)) { l.form.at = to; invalidateMasks(l); if (!knitLayout(l, 4).shape.err) break; }
        if (to === at) { l.form.at = old; pl.win = was; }
        invalidateMasks(l);
        if (to !== at + dx && Math.abs(dx) < 400) toast('Weiter geht es hier nicht, dort ist kein Muster mehr.', 2500);
      } else { const a = this.span(u.lay, u.end + 1), b = this.span(lay, 0), g = this.gx(l, lay, u.lay, u.end); pl.gx = clamp(g + dx, Math.min(g, a[0] - b[1]), Math.max(g, a[1] - b[0])); }
    }
    if (dy) pl.y = clamp((pl.y || 0) + dy, -500, 500);
    lay = knitLayout(l, 4); u = this.under(l, lay)[0];
    V.v.ox += x0 - V.colX(u.dx); V.v.oy += y0 - V.rowY(u.dy);   // die Lektion darunter bleibt auf dem Bildschirm stehen
    saveSoon(); Knit.update(); this.bar();
  },
  align(k) {
    const l = cur, lay = knitLayout(l, 4), u = this.under(l, lay)[0]; if (!u) return;
    const a = this.span(u.lay, u.end + 1), b = this.span(lay, 0).map(x => x + this.gx(l, lay, u.lay, u.end));
    this.move(k === 'l' ? a[0] - b[0] : k === 'r' ? a[1] - b[1] : Math.round((a[0] + a[1] - b[0] - b[1]) / 2), -((l.place && l.place.y) || 0));
  },
  fix() {
    const l = cur, lay = knitLayout(l, 4), u = this.under(l, lay)[0], pl = l.place = l.place || {};
    pl.fix = !pl.fix;
    if (pl.fix && u && !l.cont.join) { pl.gx = this.gx(l, lay, u.lay, u.end); if (l.form && l.form.on && !l.cont.own && !lay.shape.err) { l.form.at = lay.shape.lo(0) - lay.shape.eL; pl.win = true; } }
    this.moving = false; this.show(); saveNow(); Lek.strip(); this.bar(); Knit.update(); toast(pl.fix ? 'Fixiert' : 'Gelöst');
  },
  bar() {
    const el = $('#mv-knit'), l = cur; if (!el) return;
    if (screenNow !== 'knit' || !this.moving || !this.can(l)) { this.moving = false; el.hidden = true; return; }
    if (l.cont.join) { Join.bar(el, l); return; }
    const pl = l.place || {}, lay = knitLayout(l, 4), u = this.under(l, lay)[0], gx = this.gx(l, lay, u.lay, u.end), a = this.span(u.lay, u.end + 1), b = this.span(lay, 0).map(x => x + gx);
    el.hidden = false;
    el.innerHTML = `<span><b>Verschieben</b> Masche ${b[0] - a[0] + 1} bis ${b[1] - a[0]} von ${a[1] - a[0]}${pl.y ? ` · ${Math.abs(pl.y)} R ${pl.y > 0 ? 'höher' : 'tiefer'}` : ''}</span>
      <button class="btn" data-v="-1,0" title="Nach links">◀</button><button class="btn" data-v="1,0" title="Nach rechts">▶</button><button class="btn" data-v="0,1" title="Hoch">▲</button><button class="btn" data-v="0,-1" title="Runter">▼</button>
      <button class="btn" data-k="l">Links</button><button class="btn" data-k="m">Mitte</button><button class="btn" data-k="r">Rechts</button>
      ${l.form && l.form.on && !l.cont.own ? `<label><input type="checkbox" data-all ${pl.all ? 'checked' : ''}> Muster mitnehmen</label>` : ''}
      <button class="btn primary" data-fix>🔒 Hier fixieren</button><button class="btn ghost" data-x>Fertig</button>`;
    el.querySelectorAll('[data-v]').forEach(x => x.onclick = () => this.move(...x.dataset.v.split(',').map(Number)));
    el.querySelectorAll('[data-k]').forEach(x => x.onclick = () => this.align(x.dataset.k));
    const c = el.querySelector('[data-all]'); if (c) c.onchange = () => { l.place = { ...(l.place || {}), all: c.checked }; saveSoon(); };
    el.querySelector('[data-fix]').onclick = () => this.fix();
    el.querySelector('[data-x]').onclick = () => { this.moving = false; this.show(); saveNow(); this.bar(); Lek.strip(); knitView.draw(); };
  },
  // liegt die Lektion nach dem Schieben nicht mehr im Bild: neu einpassen
  show() { const V = knitView, lay = knitLayout(cur, Math.max(0, cur.abs) + 4), d = Math.max(0, cur.abs), a = V.colX(lay.lo(d)), z = V.colX(lay.hi(d)), y = V.rowY(cur.abs); if (z < V.M.l + 40 || a > V.W - V.M.r - 40 || y < V.M.t || y > V.H - V.M.b) V.fit(); },
  grab(V, x, y) { if (!this.moving || !cur || !cur.cont) return null; if (!cur.cont.join) return { x: 0, y: 0 }; const k = Join.hit(V, x, y); if (k < 0) return null; Join.sel = k; this.bar(); V.draw(); return { x: 0, y: 0, k }; },
  drag(m, dx, dy) { const x = dx - m.x, y = dy - m.y; if (!x && !y) return; m.x = dx; m.y = dy; if (m.k === undefined) this.move(x, y); else if (x) Join.shift(m.k, x); },
  strip(l) {
    if (!l.cont) return '';
    const on = this.can(l), fix = l.place && l.place.fix;
    return `<div class="fm-strip bz-strip"><span>↳ ${this.text(l)}</span>${on ? fix ? '<button class="btn" data-bz="fix">🔒 Fixiert: lösen</button>' : `<button class="btn" data-bz="mv">${this.moving ? 'Fertig geschoben' : '✋ Verschieben'}</button><button class="btn" data-bz="fix">Fixieren</button>` : ''}</div>${l.cont.join ? Join.note(l) : ''}`;
  },
  bindStrip(el) {
    el.querySelectorAll('[data-bz]').forEach(b => b.onclick = () => {
      if (b.dataset.bz === 'fix') { this.fix(); return; }
      this.moving = !this.moving; if (!this.moving) this.show(); else { Knit.toggleEdit(false); Knit.sel = -1; Knit.selUI(); toast(cur.cont.join ? 'Das blasse Teil anfassen und ziehen, oder die Pfeile nehmen' : 'Mit Finger oder Maus ziehen, oder die Pfeile nehmen', 2500); }
      this.bar(); Lek.strip(); knitView.draw();
    });
  },

  /* ---------- Spiegeln ---------- */
  cus(id) {
    const d = cusDef(id), K = { up: 'down', down: 'up', triR: 'triL', triL: 'triR', triRb: 'triLb', triLb: 'triRb' };
    if (!d || !K[d.kind]) return id;
    if (d.mir && cusDef(d.mir)) return d.mir;
    let m = CUSTOM.find(x => x.mir === id);
    if (!m) { m = { ...d, id: uid(), kind: K[d.kind], name: d.name + ' (gespiegelt)', mir: id }; CUSTOM.push(m); saveCustom(); }
    return m.id;
  },
  mirror(l) {
    invalidateMasks(l);
    const hadBase = l.cont && !l.cont.join, lay = knitLayout(l, 4), s = lay.shape, u = hadBase ? this.under(l, lay)[0] : null, baseW = u ? this.span(u.lay, u.end + 1) : null, gx = u ? this.gx(l, lay, u.lay, u.end) : 0;
    const wOf = it => this.itemW(l, it), W = l.layout.reduce((a, it) => a + wOf(it), 0);
    // Einzeländerungen
    const E = l.edits || {}, N = {};
    for (const it of l.layout) if (E[it.id]) N[it.id] = TeileCore.edits(E[it.id], wOf(it));
    if (E['grow:L']) N['grow:R'] = TeileCore.edits(E['grow:L'], s.eL); if (E['grow:R']) N['grow:L'] = TeileCore.edits(E['grow:R'], s.eR);
    if (l.edits) l.edits = { ...E, ...N }; for (const k of ['grow:L', 'grow:R']) if (l.edits && !N[k]) delete l.edits[k];
    // Muster und Anordnung
    l.patterns = l.patterns.map(p => TeileCore.mirror(p, id => this.cus(id))); l.layout.reverse();
    const turn = it => { if (it.tn) { const p = patById(l, it.pid); if (p) it.tf = p.w - PulliCore.mod((it.tf || 1) - 1 + it.tn - 1, p.w); } };
    l.layout.forEach(turn); if (l.und) { l.und.reverse(); l.und.forEach(turn); l.undKey = Join.layKey(l); }
    // Reihen davor
    const bk = k => /^L/.test(k) ? 'R' + k.slice(1) : /^R/.test(k) ? 'L' + k.slice(1) : String(W - 1 - k);
    for (const r of l.pre || []) { if (r.s) r.s = Object.fromEntries(Object.entries(r.s).map(([k, v]) => [bk(k), TeileCore.sym(v)])); if (r.how) r.how = TeileCore.sym(r.how); }
    // Form
    const f = l.form;
    if (f) {
      for (const st of f.steps || []) st.side = st.side === 'L' ? 'R' : st.side === 'R' ? 'L' : st.side;
      if (s.on) {
        const n0 = s.hi(0) - s.lo(0), at = s.lo(0) - s.eL, to = W - at - n0;
        if (f.at != null || u || to !== at) { f.at = to; if (l.cont && !l.cont.own) l.place = { ...(l.place || {}), win: true }; }
        f.eL = s.eR;
      }
    }
    // Platz auf der Lektion darunter
    if (u) l.place = { ...(l.place || {}), gx: baseW[0] + baseW[1] - gx - W };
    if (l.cont && l.cont.join) l.cont.join = { ...l.cont.join, sig: '', lay: '', rev: !l.cont.join.rev, blocks: l.cont.join.blocks.map(b => b.sh ? { ...b, sh: -b.sh } : b) };
    l.mir = !l.mir; if (!l.mir) delete l.mir;
    l.vk = null; invalidateMasks(l);
  },

  /* ---------- Kopieren und einfügen ---------- */
  clip: null,
  copy(l, mir) { this.clip = { l: JSON.parse(JSON.stringify(l)), mir, root: rootOf(l).id }; toast(`„${l.name}“ kopiert${mir ? ', wird gespiegelt eingefügt' : ''}`, 2500); },
  paste(pr) {
    const c = this.clip; if (!c) return;
    const l = JSON.parse(JSON.stringify(c.l)), same = c.root === pr.id;
    l.id = uid(); this.open(l); l.edits = l.edits || {}; if (!Array.isArray(pr.lessons)) pr.lessons = [];
    if (l.place) delete l.place.fix;
    if (same) l.twin = c.l.id; else delete l.twin;
    pr.lessons.push(l); migrate(l); this.fresh(l);
    if (c.mir) { this.mirror(l); l.name = TeileCore.flipName(l.name); } else if (pr.lessons.some(x => x !== l && x.name === l.name)) l.name += ' (Kopie)';
    toStart(l);
    toast(`„${l.name}“ eingefügt${!same && l.cont ? '. Worauf sie aufbaut, kannst du neu wählen.' : c.mir && (l.text || '').trim() ? '. Im Text steht noch die alte Seite.' : ''}`, 3500);
    saveNow(); Proj.render();
  },
};
