'use strict';
/* Form (z. B. Trapez), Reihen vor dem Muster und Ende eines Strickstücks – Oberfläche und Zeichnen.
   Gerechnet wird in form-core.js. Daten: pr.form, pr.pre, pr.stop (fehlen sie, ist alles wie vorher). */
const FormUI = {
  BLUE: '#185FA5', RED: '#c2421d',
  de: v => String(v).replace('.', ','),
  then: pr => ((pr.stop && pr.stop.then) || '').trim() || 'Fertig',

  /* ---------- Zeichnen in der Strick-Ansicht ---------- */
  // Zu-/Abnahme der Form: Kreis mit + oder −
  mark(ctx, x, y, cs, n, lean) {
    const r = Math.max(3.5, cs * .25);
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = n > 0 ? this.RED : '#5F3B8C'; ctx.fill();
    if (cs < 10) return;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.4, cs * .07); ctx.beginPath();
    if (n > 0 && lean) { const k = lean === 'L' ? -1 : 1; ctx.moveTo(x - k * r * .45, y + r * .55); ctx.lineTo(x + k * r * .45, y - r * .55); ctx.stroke(); return; }
    ctx.moveTo(x - r * .55, y); ctx.lineTo(x + r * .55, y);
    if (n > 0) { ctx.moveTo(x, y - r * .55); ctx.lineTo(x, y + r * .55); }
    ctx.stroke();
  },
  // Neigung der Zunahme: 'L' links, 'R' rechts geneigt. Anfang = die Seite, an der die Hinreihe beginnt
  leanAt(pr, left) { const l = pr.form && pr.form.lean; if (!l) return ''; return left === (SET.rsArrow === '→') ? l[0] : l[1]; },
  drawPre(V, ctx, lay, d, edits, wsRow) {
    const pr = lay.pr, row = FormCore.at(pr.pre, d); if (!row) return;
    const cs = V.v.cs, y = V.rowY(d), xl = V.colX(lay.lo(0)), w = (lay.hi(0) - lay.lo(0)) * cs;
    ctx.fillStyle = row.k ? '#fff' : '#f0e7da'; ctx.fillRect(xl, y, w, cs);
    if (row.k) {
      lay.g.forEach((gc, b) => {
        if (!lay.vis(0, gc)) return;
        const s = preSym(pr, row, lay.keys[b]), x = V.colX(gc);
        if (s === 'ns') { ctx.fillStyle = '#b9b2aa'; ctx.fillRect(x, y, cs, cs); }
        else if (s && pr.view !== 'col') drawGlyph(ctx, wsRow ? SYM[s].ws : s, x, y, cs, '#2d2620');
        if (row.s && row.s[lay.keys[b]]) edits.push([x, y]);
      });
      ctx.beginPath(); ctx.strokeStyle = 'rgba(45,38,32,.22)'; ctx.lineWidth = 1;
      for (let gc = lay.lo(0); gc <= lay.hi(0); gc++) { const x = Math.round(V.colX(gc)) + .5; ctx.moveTo(x, y); ctx.lineTo(x, y + cs); }
      ctx.stroke();
    }
    ctx.strokeStyle = '#2d2620'; ctx.lineWidth = 1.2; ctx.strokeRect(xl + .5, y + .5, w - 1, cs - 1);
    const t = row.k ? row.t : `${row.t || 'Vorher'}${/\d/.test(row.t || '') ? '' : ` · ${rowStitchCols(lay, d).length} M`}`;
    if (!t || (row.k && d === pr.abs)) return;      // aktive Reihe: Text steht oben in der Leiste
    const a = Math.max(xl, V.M.l), z = Math.min(xl + w, V.W - V.M.r); if (z - a < 30) return;
    ctx.save(); ctx.beginPath(); ctx.rect(a, y, z - a, cs); ctx.clip();
    ctx.font = `${clamp(Math.round(cs * .6), 10, 16)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = Math.min(ctx.measureText(t).width + 14, z - a), mx = (a + z) / 2;
    ctx.fillStyle = row.k ? 'rgba(240,231,218,.94)' : '#f0e7da'; ctx.fillRect(mx - tw / 2, y + 1, tw, cs - 2);
    ctx.fillStyle = '#2d2620'; ctx.fillText(t, mx, y + cs / 2 + 1); ctx.restore();
  },
  // Ende und Messpunkte
  drawLines(V, ctx, lay, gTop) {
    const pr = lay.pr, st = stopOf(pr); if (!st.on) return;
    const L = Math.max(V.colX(0), V.M.l), R = Math.min(V.colX(lay.total), V.W - V.M.r); if (R <= L) return;
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.font = `bold 13px ${FONT}`;
    const line = (y, c) => { ctx.fillStyle = c; ctx.fillRect(L, y - 1.5, R - L, 3); };
    const tag = (t, x, y, c) => { const w = ctx.measureText(t).width + 12; pill(ctx, x, y - 10, { w, h: 20 }, c); ctx.fillStyle = '#fff'; ctx.fillText(t, x + 6, y + 1); return w; };
    const yEnd = V.rowY(st.i);
    if (st.mp1 !== null) {
      if (st.mp1 >= 0) { const y1 = V.rowY(st.mp1); line(y1, this.BLUE); tag('Messpunkt 1', L + 4, y1 - 12, this.BLUE); }
      if (!pr.stop.from) tag(`Messpunkt 2 · ca. ${this.de(st.cm)} cm`, L + 4, yEnd + 13, this.BLUE);
    }
    line(yEnd, this.RED); tag(`Ende nach Reihe ${rowNo(pr, st.i)}${pr.stop.from && st.mp1 !== null ? ` (ca. ${this.de(st.cm)} cm)` : ''}: ${this.then(pr)}`, L + 4, yEnd - 13, this.RED);
  },
  preInfo(pr, lay, d, h) {
    const row = FormCore.at(pr.pre, d); if (!row) return '';
    const n = rowStitchCols(lay, d).length, head = row.k ? `<b>${pr.round ? 'Runde' : 'Reihe'} ${rowNo(pr, d)}</b> <small>· vor dem Muster${pr.round ? '' : row.k === 'R' ? ', Rückreihe' : ', Hinreihe'}</small>` : '<b>Vor dem Muster</b>';
    const s = row.k && lay.vis(0, h.gc) ? preSym(pr, row, lay.keys[lay.g.indexOf(h.gc)]) : '', ws = wsOfAbs(pr, d) && d === pr.abs;
    return `${head}<br>${esc(row.t || '')}${row.t ? '<br>' : ''}${s ? `${SYM[ws ? SYM[s].ws : s].name}<br>` : ''}<small>${n} Maschen</small>`;
  },
  markInfo(lay, d, h) {
    const e = lay.shape.ev(d); if (!e || !h.nearLine) return '';
    for (const [n, gx] of [[e.l, lay.lo(d) + lay.shape.edge], [e.r, lay.hi(d) - lay.shape.edge]]) if (n && h.bx === gx) return n > 0 ? `Hier ${n} Masche${n > 1 ? 'n' : ''} ${{ L: 'links geneigt ', R: 'rechts geneigt ' }[this.leanAt(lay.pr, gx === lay.lo(d) + lay.shape.edge)] || ''}zunehmen.` : `Hier ${-n} Masche${n < -1 ? 'n' : ''} abnehmen.`;
    return '';
  },

  /* ---------- Pinsel in den Reihen vor dem Muster ---------- */
  snap: pr => JSON.stringify({ e: pr.edits || {}, p: pr.pre || null }),
  restore(pr, s) { const o = JSON.parse(s); pr.edits = o.e; if (o.p) pr.pre = o.p; },
  paintPre(pr, lay, h, t) {
    const row = FormCore.at(pr.pre, h.d); if (!row) return;
    if (!row.k) { toast('Diese Zeile ist nur Text'); return; }
    if (t === 'yo') { toast('Umschlag geht in den Reihen vor dem Muster nicht'); return; }
    if (!lay.vis(0, h.gc)) { toast('Hier ist keine Masche'); return; }
    const b = lay.keys[lay.g.indexOf(h.gc)]; if (b === undefined) return;
    const before = this.snap(pr), old = row.s && row.s[b];
    if (t === 'erase' || old === t) { if (!old) { toast('Hier gibt es keine Änderung'); return; } delete row.s[b]; } else { row.s = row.s || {}; row.s[b] = t; }
    Knit.eundo.push(before); Knit.eredo = []; saveSoon(); Knit.update(); Knit.editBar();
  },

  /* ---------- Strick-Modus: Messpunkte und Ende ---------- */
  stripHtml(pr) {
    const st = stopOf(pr); if (!pr.stop || !pr.stop.mode) return '';
    if (pr.stop.mode === 'row') return st.on ? `<div class="fm-strip">Ende nach Reihe ${rowNo(pr, st.i)}: ${esc(this.then(pr))}</div>` : `<p class="fm-err">${esc(st.err)}</p>`;
    return `<div class="fm-strip">${st.on ? `${this.fromText(pr)} · Ende nach Reihe ${rowNo(pr, st.i)} (ca. ${this.de(st.cm)} cm)` : `<span class="fm-err">${esc(st.err)}</span>`}
      ${pr.stop.from ? '' : '<button class="btn" data-fm="1">Messpunkt 1 hier</button>'}${st.on ? '<button class="btn" data-fm="2">Messpunkt 2 hier</button>' : ''}</div>`;
  },
  fromText: pr => pr.stop.from === 'cont' ? `Gemessen ab dem Markierer aus „${esc((pr.cont || {}).name || 'Lektion davor')}“` : pr.stop.from === 'start' ? 'Gemessen ab dem Anfang dieser Lektion' : `Messpunkt 1 bei Reihe ${esc(pr.stop.mp1)}`,
  bindStrip(el, pr) {
    el.querySelectorAll('[data-fm]').forEach(b => b.onclick = async () => {
      if (pr.abs < 0) { toast('Messpunkte gehen erst ab der ersten Musterreihe'); return; }
      const no = rowNo(pr, pr.abs);
      if (b.dataset.fm === '1') {
        if (!await ask(`Messpunkt 1 bei Reihe ${no}?`, { text: 'Gemessen wird ab der Oberkante dieser Reihe.', ok: 'Setzen' })) return;
        pr.stop.mp1 = no; pr.stop.extra = 0;
      } else {
        const st = stopOf(pr);
        if (!st.on || pr.abs <= st.mp1) { toast('Messpunkt 2 muss über Messpunkt 1 liegen'); return; }
        if (!await ask(`Hier nach Reihe ${no} aufhören?`, { text: `Dann endet diese Lektion hier: ${this.then(pr)}.`, ok: 'Hier aufhören' })) return;
        pr.stop.extra = (+pr.stop.extra || 0) + pr.abs - st.i;
      }
      pr.vk = null; saveNow(); Lek.strip(); knitView.fit(); Knit.update();
    });
  },
  // Letzte Reihe gestrickt
  finish(pr) {
    const st = stopOf(pr), cm = pr.stop.mode === 'cm', step = pr.stop.last && !pr.round ? 2 : 1, les = Lek.isLesson(pr);
    const s = sheet(`<h3>${cm ? 'Jetzt messen' : 'Letzte Reihe'}</h3>
      ${cm ? `<p>${pr.stop.from ? this.fromText(pr) + ': Bis hier' : 'Zwischen Messpunkt 1 und hier'} sollen <b>${esc(this.de(pr.stop.cm))} cm</b> liegen. Gerechnet sind es ca. ${this.de(st.cm)} cm (${st.rows} Reihen). Miss an deinem Strickstück nach.</p>` : ''}
      <div class="menu-list"><button class="btn primary" data-k="ok">${cm ? 'Passt: ' : ''}${esc(this.then(pr))}</button>
      ${cm ? `<button class="btn" data-k="more">Noch zu kurz: ${step} Reihe${step > 1 ? 'n' : ''} mehr</button>` : ''}
      <button class="btn ghost" data-close>Zurück</button></div>`);
    s.root.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
      s.close();
      if (b.dataset.k === 'more') { pr.stop.extra = (+pr.stop.extra || 0) + step; saveNow(); Lek.strip(); Knit.next(); return; }
      if (les) { pr.done = true; delete pr.fin; }
      saveNow(); Lek.strip(); toast(les ? 'Lektion fertig ✓' : 'Fertig ✓', 2500);
    });
  },

  /* ---------- Einstellungen in der Lektion ---------- */
  html(pr, les) {
    const f = pr.form || {}, s = pr.stop || {}, any = (pr.pre || []).length || f.on || s.mode;
    const opt = (v, list) => list.map(([k, t]) => `<option value="${k}" ${k === (v == null ? '' : v) ? 'selected' : ''}>${t}</option>`).join('');
    const std = ['Stilllegen', 'Abketten'], own = s.then != null && !std.includes(s.then);
    return `<details class="sec fm" ${any || les ? 'open' : ''}><summary>Anfang, Form und Ende</summary>
      <h4>Reihen vor dem Muster</h4><p class="hint">Von unten nach oben. Werden nie wiederholt. Einzelne Maschen zeichnest du beim Stricken mit 🖌 Ändern ein.</p>
      <div id="fm-pre">${(pr.pre || []).map((r, i) => `<div class="fm-row" data-p="${i}"><input type="text" class="t" data-f="t" value="${esc(r.t || '')}" placeholder="z. B. Anschlag">
        <select data-f="k">${opt(r.k || '', [['', 'nur Text'], ['H', 'Hinreihe'], ['R', 'Rückreihe']])}</select>
        ${r.k ? `<select data-f="how">${opt(r.how || '', [['p', 'links stricken'], ['k', 'rechts stricken'], ['', 'leer, selbst zeichnen']])}</select>` : ''}
        <button class="btn ghost icon" data-x="${i}" title="Entfernen">✕</button></div>`).join('')}</div>
      <div class="row-btns"><button class="btn" id="fm-padd">+ Reihe davor</button></div>
      <h4>Form</h4><label class="fm-chk"><input type="checkbox" id="fm-on" ${f.on ? 'checked' : ''}> Das Stück hat eine Form (z. B. Trapez)</label>
      ${f.on ? `<div class="fm-row"><label>beginnt mit <input type="number" id="fm-start" min="1" inputmode="numeric" value="${esc(f.start == null ? '' : f.start)}"> Maschen</label>
        <label>Randmaschen <input type="number" id="fm-edge" min="0" inputmode="numeric" value="${esc(f.edge == null ? 0 : f.edge)}"></label>
        <select id="fm-esym">${opt(f.edgeSym == null ? 'k' : f.edgeSym, [['k', 'V rechts'], ['p', 'Ω links'], ['', 'wie Muster']])}</select></div>
        <div class="fm-row"><label>Neue Maschen <select id="fm-grow">${opt(f.grow && f.grow.pid || '', this.growOpts(pr))}</select></label>
        ${f.grow && f.grow.pid && f.grow.pid[0] !== '*' ? `<label>wiederholt alle <input type="number" id="fm-gn" min="1" inputmode="numeric" value="${esc(f.grow.n || '')}"> M in der Breite</label>` : ''}</div>
        <div class="fm-row"><label>Zunahme <select id="fm-lean">${opt(f.lean || '', [['', 'ohne Neigung ⊕'], ['LR', 'Anfang links, Ende rechts geneigt'], ['RL', 'Anfang rechts, Ende links geneigt']])}</select></label></div>
        ${f.lean ? '<p class="hint">Anfang und Ende meinen die Hinreihe. In der Rückreihe bleibt jede Seite gleich geneigt.</p>' : ''}
        ${(f.steps || []).map((q, i) => `<div class="fm-row" data-s="${i}"><select data-f="a">${opt(q.a, [['inc', 'zunehmen'], ['dec', 'abnehmen'], ['even', 'gerade weiter']])}</select>
          ${q.a === 'even' ? `<label><input type="number" data-f="times" min="1" inputmode="numeric" value="${esc(q.times == null ? '' : q.times)}"> Reihen</label>` : `<select data-f="side">${opt(q.side, [['both', 'beidseitig'], ['L', 'nur links'], ['R', 'nur rechts']])}</select>
          <label><input type="number" data-f="times" min="1" inputmode="numeric" value="${esc(q.times == null ? '' : q.times)}"> x</label>
          <label>alle <input type="number" data-f="every" min="1" inputmode="numeric" value="${esc(q.every || 1)}"> Reihen</label>
          <label>je <input type="number" data-f="n" min="1" inputmode="numeric" value="${esc(q.n || 1)}"> M</label>`}
          <button class="btn ghost icon" data-x="${i}" title="Entfernen">✕</button></div>`).join('')}
        <div class="row-btns"><button class="btn" id="fm-sadd">+ Schritt</button></div>` : ''}<div id="fm-fmsg"></div>
      <h4>Ende</h4><div class="fm-row"><select id="fm-mode">${opt(s.mode || '', [['', 'kein Ende (Muster endlos)'], ['row', 'nach Reihe'], ['cm', 'nach Zentimetern']])}</select>
        ${s.mode === 'row' ? `<label>Reihe <input type="number" id="fm-row" min="1" inputmode="numeric" value="${esc(s.row == null ? '' : s.row)}"></label>` : ''}</div>
      ${s.mode === 'cm' ? `<div class="fm-row"><label>gemessen ab <select id="fm-from">${opt(s.from || '', [['', 'Messpunkt 1 (eigene Reihe)'], ['start', 'Anfang dieser Lektion'], ...(pr.cont || s.from === 'cont' ? [['cont', `Markierer aus „${esc((pr.cont || {}).name || 'Lektion davor')}“`]] : [])])}</select></label></div>
        <div class="fm-row">${s.from ? '' : `<label>Messpunkt 1 bei Reihe <input type="number" id="fm-mp1" min="1" inputmode="numeric" value="${esc(s.mp1 == null ? '' : s.mp1)}"></label>`}
        <label>bis Messpunkt 2: <input type="number" id="fm-cm" min="0" step="0.5" inputmode="decimal" value="${esc(s.cm == null ? '' : s.cm)}"> cm</label></div>
        <div class="fm-row"><label>Maschenprobe: <input type="number" id="fm-r" min="0" step="0.5" inputmode="decimal" value="${esc(s.r || '')}" placeholder="${gaugeR(pr) ? esc(gaugeR(pr)) : ''}"> Reihen auf 10 cm</label></div>` : ''}
      ${s.mode ? `<div class="fm-row"><label>letzte Reihe <select id="fm-last">${opt(s.last || '', [['', 'egal'], ['H', 'Hinreihe'], ['R', 'Rückreihe']])}</select></label>
        <label>dann <select id="fm-then">${opt(own ? '*' : s.then || 'Stilllegen', [['Stilllegen', 'Stilllegen'], ['Abketten', 'Abketten'], ['*', 'eigener Text']])}</select></label>
        ${own ? `<input type="text" class="t" id="fm-own" value="${esc(s.then)}">` : ''}</div>` : ''}<div id="fm-emsg"></div>${Bau.html()}</details>`;
  },
  growOpts(pr) {
    const used = new Set(pr.layout.filter(it => it.kind === 'pat').map(it => it.pid)), g = pr.form && pr.form.grow && pr.form.grow.pid;
    return [['', 'keine (Strickschrift ist breit genug)'], ...pr.patterns.filter(p => p.id === g || (used.has(p.id) && canGrow(p))).map(p => [p.id, 'in ' + esc(p.name)]), ['*k', 'rechts (V)'], ['*p', 'links (Ω)']];
  },
  bind(body, pr) {
    const box = body.querySelector('.fm'); if (!box) return;
    const q = s => box.querySelector(s), W = () => pr.layout.reduce((a, it) => { const p = it.kind === 'plain' ? null : patById(pr, it.pid); return a + (it.kind === 'plain' ? it.n : p ? p.w : 0); }, 0);
    Bau.bind(box, pr);
    const num = el => { const v = parseFloat(String(el.value).replace(',', '.')); return Number.isFinite(v) ? v : ''; };
    const msg = () => {
      const s = layItems(pr).shape, st = stopOf(pr), g = pr.form && pr.form.grow;
      q('#fm-fmsg').innerHTML = s.err ? `<p class="fm-err">${esc(s.err)}</p>` : !s.on ? '' : `<p class="fm-ok">Reihe ${rowNo(pr, 0)}: ${s.hi(0) - s.lo(0)} Maschen${s.marks.map(m => ` → Reihe ${rowNo(pr, m.i)}: ${m.n} Maschen`).join('')}</p>${s.eL || s.eR ? `<p class="hint">Die Strickschrift wird außen breiter: links ${s.eL}, rechts ${s.eR} Maschen.</p>` : ''}${s.warn ? `<p class="fm-warn">${esc(s.warn)}</p>` : ''}`;
      if (s.on && g && g.pid && g.pid[0] !== '*') { const p = patById(pr, g.pid), n = p && FormCore.period(p); if (p && n < p.w && g.n && g.n % n) q('#fm-fmsg').innerHTML += `<p class="fm-warn">„${esc(p.name)}“ wiederholt sich alle ${n} Maschen. Mit ${esc(g.n)} passt das Muster an der Stelle nicht zusammen.</p>`; }
      const side = st.on && !pr.round ? (wsOfAbs(pr, st.i) ? ' (Rückreihe)' : ' (Hinreihe)') : '';
      q('#fm-emsg').innerHTML = st.err ? `<p class="fm-err">${esc(st.err)}</p>` : !st.on ? '' : `<p class="fm-ok">Ende nach Reihe ${rowNo(pr, st.i)}${side}${st.mp1 !== null ? `: ${st.rows} Reihen ab ${pr.stop.from === 'cont' ? 'dem Markierer' : pr.stop.from === 'start' ? 'Anfang' : 'Messpunkt 1'}, ca. ${this.de(st.cm)} cm` : ''}. Dann: ${esc(this.then(pr))}.</p>${st.mp1 !== null ? '<p class="hint">Nur zur Orientierung, bitte am Strickstück nachmessen.</p>' : ''}`;
    };
    // Werte ändern: Vorschau und Meldungen neu, aber das Feld behält den Cursor
    const live = () => { pr.vk = null; invalidateMasks(pr); saveSoon(); msg(); Proj.drawPreview(); };
    const full = () => { pr.vk = null; invalidateMasks(pr); saveNow(); const sc = body.scrollTop; Proj.render(); body.scrollTop = sc; };
    const stop = () => (pr.stop = pr.stop || { mode: '' }), form = () => (pr.form = pr.form || {});
    // Fortschritt mitnehmen, wenn unten Reihen dazukommen oder wegfallen
    const pre = fn => { const was = pr.abs <= startAbs(pr); pr.pre = pr.pre || []; fn(pr.pre); pr.abs = was ? startAbs(pr) : Math.max(pr.abs, startAbs(pr)); full(); };
    q('#fm-padd').onclick = () => pre(a => a.push(a.length ? { t: '', k: a[a.length - 1].k === 'R' ? 'H' : 'R', how: 'p', s: {} } : { t: 'Anschlag', k: '', how: 'p', s: {} }));
    box.querySelectorAll('[data-p]').forEach(el => {
      const r = pr.pre[+el.dataset.p];
      el.querySelector('[data-f=t]').oninput = e => { r.t = e.target.value; saveSoon(); };
      el.querySelector('[data-f=k]').onchange = e => { r.k = e.target.value; full(); };
      const h = el.querySelector('[data-f=how]'); if (h) h.onchange = () => { r.how = h.value; saveSoon(); };
      el.querySelector('[data-x]').onclick = () => pre(a => a.splice(+el.dataset.p, 1));
    });
    q('#fm-on').onchange = e => { const f = form(); f.on = e.target.checked; if (f.on && f.start == null) Object.assign(f, { start: pr.cont && !pr.cont.own ? pr.cont.n : W(), at: pr.cont && !pr.cont.own ? pr.cont.at : null, edge: 3, edgeSym: 'k', steps: [{ a: 'inc', side: 'both', times: '', every: 1, n: 1 }] }); full(); };
    if (q('#fm-start')) {
      q('#fm-start').oninput = e => { form().start = num(e.target); if (pr.place && pr.place.win) ; else if (pr.form.at != null && pr.cont && pr.form.start !== pr.cont.n) pr.form.at = null; else if (pr.cont && !pr.cont.own && pr.form.start === pr.cont.n) pr.form.at = pr.cont.at; live(); };
      q('#fm-edge').oninput = e => { form().edge = num(e.target) || 0; live(); };
      q('#fm-esym').onchange = e => { form().edgeSym = e.target.value; live(); };
      q('#fm-grow').onchange = e => { const v = e.target.value, p = patById(pr, v); form().grow = v ? { pid: v, n: p ? FormCore.period(p) : 1 } : null; full(); };
      if (q('#fm-gn')) q('#fm-gn').oninput = e => { form().grow.n = num(e.target) || 0; live(); };
      q('#fm-lean').onchange = e => { form().lean = e.target.value; full(); };
      q('#fm-sadd').onclick = () => { form().steps = [...(pr.form.steps || []), { a: (pr.form.steps || []).length ? 'even' : 'inc', side: 'both', times: '', every: 1, n: 1 }]; full(); };
      box.querySelectorAll('[data-s]').forEach(el => {
        const st = pr.form.steps[+el.dataset.s];
        el.querySelectorAll('[data-f]').forEach(i => {
          if (i.tagName === 'SELECT') i.onchange = () => { st[i.dataset.f] = i.value; if (i.dataset.f === 'a') full(); else live(); };
          else i.oninput = () => { st[i.dataset.f] = num(i); live(); };
        });
        el.querySelector('[data-x]').onclick = () => { pr.form.steps.splice(+el.dataset.s, 1); full(); };
      });
    }
    q('#fm-mode').onchange = e => { Object.assign(stop(), { mode: e.target.value, extra: 0 }); if (pr.stop.then == null) pr.stop.then = 'Stilllegen'; full(); };
    for (const [id, f] of [['#fm-row', 'row'], ['#fm-mp1', 'mp1'], ['#fm-cm', 'cm'], ['#fm-r', 'r']]) if (q(id)) q(id).oninput = e => { stop()[f] = num(e.target); pr.stop.extra = 0; live(); };
    if (q('#fm-from')) q('#fm-from').onchange = e => { Object.assign(stop(), { from: e.target.value, extra: 0 }); full(); };
    if (q('#fm-last')) {
      q('#fm-last').onchange = e => { stop().last = e.target.value; pr.stop.extra = 0; live(); };
      q('#fm-then').onchange = e => { stop().then = e.target.value === '*' ? 'Eigener Text' : e.target.value; full(); };
      if (q('#fm-own')) q('#fm-own').oninput = e => { stop().then = e.target.value; msg(); saveSoon(); };
    }
    msg();
  },
};
