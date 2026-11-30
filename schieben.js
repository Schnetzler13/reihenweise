'use strict';
/* Muster in der Übersicht mit Maus oder Finger nach links und rechts ziehen. Die Maschenzahl bleibt gleich:
   Zwischenmaschen werden auf der einen Seite kürzer, auf der anderen länger. Muster tauschen den Platz.
   Zieht man Zwischenmaschen selbst, tauschen sie als ganzes Stück den Platz mit dem Nachbarn. */
const Schieben = {
  g: null, hist: [], t: 0,
  // 'k' / 'p': reine Füllmaschen. Muster nur, wenn sie ganz aus einem Zeichen bestehen und nichts daran hängt.
  fill(pr, it) {
    const ed = pr.edits && pr.edits[it.id]; if (ed && (Object.keys(ed.s || {}).length || Object.keys(ed.y || {}).length)) return '';
    if (it.kind === 'plain') return it.s;
    const p = patById(pr, it.pid); if (!p) return '';
    const s = p.sym[0][0];
    if ((s !== 'k' && s !== 'p') || p.rep.times || Object.keys(p.cab).length || Object.keys(p.ins).length || (pr.form && pr.form.grow && pr.form.grow.pid === p.id)) return '';
    return p.sym.every(r => r.every(x => x === s)) && p.col.every(r => r.every(x => x < 0)) ? s : '';
  },
  ok: (pr, i) => { const it = pr && pr.layout[i]; return !!it && (it.kind === 'plain' || !!patById(pr, it.pid)); },
  fns: (pr, it) => [x => Schieben.fill(pr, it) ? '' : Schieben.fill(pr, x), it => Basis.itemW(pr, it), uid],
  key: pr => JSON.stringify(pr.layout.map(it => [it.id, it.pid, it.n, it.s])),
  set(pr, r) { pr.layout = r.layout; Proj.sel = r.k; invalidateMasks(pr); },
  push(pr, old) { this.hist.push({ id: pr.id, old, key: this.key(pr) }); if (this.hist.length > 60) this.hist.shift(); },
  can(pr) { const h = this.hist[this.hist.length - 1]; return !!pr && !!h && h.id === pr.id && h.key === this.key(pr); },
  undo() {
    const pr = cur; if (!this.can(pr)) return;
    const h = this.hist.pop(), sel = pr.layout[Proj.sel], off = {}; pr.layout.forEach(it => { off[it.id] = it.off; });
    pr.layout = h.old.map(it => off[it.id] === undefined ? it : { ...it, off: off[it.id] });
    Proj.sel = sel ? pr.layout.findIndex(it => it.id === sel.id) : -1; invalidateMasks(pr); saveNow(); Proj.render();
  },
  undoHtml(pr) { return this.can(pr) ? '<button class="btn ghost" data-sz>↶ Rückgängig</button>' : ''; },
  bindUndo(el) { const b = el.querySelector('[data-sz]'); if (b) b.onclick = () => this.undo(); },
  step(d) {
    const pr = cur; if (!this.ok(pr, Proj.sel)) return;
    const old = [...pr.layout], r = TeileCore.slide(pr.layout, Proj.sel, d, ...this.fns(pr, pr.layout[Proj.sel])); if (!r) { toast('Hier ist der Rand'); return; }
    this.set(pr, r); this.push(pr, old); saveNow(); Proj.render();
  },
  just() { return Date.now() - this.t < 80; },
  bind(cv, geo) {
    const wide = cv.parentElement.scrollWidth > cv.parentElement.clientWidth + 2;
    cv.style.touchAction = wide && Proj.sel < 0 ? 'pan-x pan-y' : 'pan-y';   // passt die Übersicht nicht ins Bild: erst antippen, dann ziehen
    const at = e => { const x = e.clientX - cv.getBoundingClientRect().left, s = geo.segs.find(q => x >= q.x0 && x < q.x1); return s ? s.at : -1; };
    const cancel = () => { const g = this.g; this.g = null; if (g && g.on && cur === g.pr) { this.set(g.pr, { layout: g.old, k: g.k }); Proj.drawPreview(); } };
    if (this.g) return;   // mitten im Ziehen wird nur neu gezeichnet
    cv.onpointermove = e => {
      const g = this.g;
      if (!g) { if (e.pointerType === 'mouse') cv.style.cursor = this.ok(cur, at(e)) ? 'grab' : 'pointer'; return; }
      if (e.pointerId !== g.id) return;
      const dx = e.clientX - g.x;
      if (!g.on) { if (Math.abs(dx) < 5) return; g.on = true; cv.style.cursor = 'grabbing'; if (Proj.sel !== g.k) { Proj.sel = g.k; Proj.drawPreview(); } }
      const x = (dx + g.box.scrollLeft - g.sl) / g.cs, r = TeileCore.drag(g.old, g.k, x, ...this.fns(g.pr, g.old[g.k])), key = JSON.stringify([r.k, r.layout.map(it => [it.n, it.pid, it.id])]);
      if (key === g.key) return;
      g.key = key; this.set(g.pr, r); Proj.drawPreview();
    };
    cv.onpointerdown = e => {
      const i = at(e); if (e.button || this.g || !this.ok(cur, i)) return;
      if (e.pointerType !== 'mouse' && cv.style.touchAction !== 'pan-y') return;
      this.g = { id: e.pointerId, pr: cur, x: e.clientX, k: i, old: [...cur.layout], cs: geo.cs, on: false, key: '', box: cv.parentElement, sl: cv.parentElement.scrollLeft };
      try { cv.setPointerCapture(e.pointerId); } catch (x) { /* Finger schon weg */ }
    };
    cv.onpointerup = e => {
      const g = this.g; if (!g || e.pointerId !== g.id) return; this.g = null;
      if (!g.on || cur !== g.pr) return;
      this.t = Date.now();
      if (g.old.some((it, i) => it !== g.pr.layout[i])) { this.push(g.pr, g.old); saveNow(); }
      Proj.render();
    };
    cv.onpointercancel = cancel;
  },
};
