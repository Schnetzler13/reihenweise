'use strict';
/* Eigene Anleitung: Lektionen selbst schreiben, dazu frei zeichnen oder Kästchen malen, danach stricken.
   Braucht keine Figur, kein Garn, keine Maße. */
window.Eigene = (function () {
  const E = EigeneCore, SB = SchnittBild, body = () => $('#cut-body');
  const COL = ['#2d2620', '#e4572e', '#c0392b', '#2e86c1', '#27ae60', '#f1c40f', '#8e44ad', '#8a7d70'], PARTS = ['back', 'right', 'left', 'front', 'yoke', 'body', 'sleeveL', 'sleeveR', 'neck', 'other'];
  const GS = ['k', 'p', 'k2tog', 'ssk', 'cdd', 'yo', 'm1', 'sl', 'p2tog', 'ssp', 'p3tog', 'm1p', 'ns'];
  let H = null, g = null, les = null, play = false, T = { tool: 'pen', c: COL[0], w: 6, snap: false, sym: 'p', mode: 'sym' }, undo = [], redo = [], timer = null;
  const outline = () => SB.draw(SchnittCore.defaults(SchnittCore.SIZES[2], 10, 8, 'drop'), {});

  /* ---------- Speichern: sofort nach kurzer Pause und immer beim Verlassen ---------- */
  // Beim Schließen der Seite wird eine laufende Speicherung oft abgebrochen. Deshalb zusätzlich eine
  // Notsicherung, die sofort geschrieben ist; sie wird beim nächsten Öffnen übernommen.
  const DRAFT = 'rw-own-draft'; let open0 = 0;
  const draft = () => { if (g && (timer || open0)) try { localStorage.setItem(DRAFT, JSON.stringify(g)); } catch (e) { /* voll: es bleibt die normale Speicherung */ } };
  function save() { if (g) g.t = Date.now(); clearTimeout(timer); timer = setTimeout(flush, 250); }
  async function flush() { clearTimeout(timer); timer = null; if (!g) return; const x = g, t = x.t; open0++; try { await H.put('guide', x); if (x.t === t && !timer) localStorage.removeItem(DRAFT); } finally { open0--; } }
  async function recover() {
    let d = null; try { d = JSON.parse(localStorage.getItem(DRAFT)); } catch (e) { /* unlesbar */ }
    if (d && d.own && Array.isArray(d.lessons)) { const x = H.data.guide.find(y => y.id === d.id); if (x && (d.t || 0) > (x.t || 0)) { Object.assign(x, d); await H.put('guide', x); } }
    localStorage.removeItem(DRAFT);
  }
  window.addEventListener('pagehide', () => { draft(); if (timer) flush(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { draft(); if (timer) flush(); } });

  function sketchSvg(l, extra = '') {
    const bg = l.bg === 'karo' ? Array.from({ length: 41 }, (_, i) => `<path d="M${i * 25} 0V700" stroke="#e9dfd2" stroke-width="${i % 4 ? 1 : 2}"/>`).join('') + Array.from({ length: 29 }, (_, i) => `<path d="M0 ${i * 25}H1000" stroke="#e9dfd2" stroke-width="${i % 4 ? 1 : 2}"/>`).join('') : l.bg === 'pulli' ? `<g opacity=".4">${outline().replace('<svg class="sb sb-mini"', '<svg x="60" y="60" width="880" height="580"')}</g>` : '';
    return `<svg class="eg-svg" viewBox="0 0 1000 700" ${extra}><rect width="1000" height="700" fill="#fffdf9"/>${bg}<g class="eg-ink">${l.sketch.map(E.strokeSvg).join('')}</g></svg>`;
  }
  function drawGrid(cv, G, o = {}) {
    const gut = o.nums ? 26 : 0, cs = o.cs || Math.max(2, Math.floor(Math.min((o.maxW || 160) / G.w, (o.maxH || 110) / G.h))), d = Math.min(DPR(), 2), w = G.w * cs + 2 * gut, h = G.h * cs + gut; cv.width = w * d; cv.height = h * d; cv.style.width = w + 'px'; cv.style.height = h + 'px';
    const x = cv.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h);
    for (let r = 0; r < G.h; r++) { const y = (G.h - 1 - r) * cs, act = o.row === r;
      for (let c = 0; c < G.w; c++) { const s = G.sym[r][c], bg = s === 'ns' ? '#b9b2aa' : G.col[r][c] || '#ffffff', X = gut + c * cs; x.fillStyle = bg; x.fillRect(X, y, cs, cs); if (s !== 'ns') drawGlyph(x, act && o.ws ? E.wsSym(s, SYM) : s, X, y, cs, inkFor(bg)); if (cs > 5) { x.strokeStyle = 'rgba(45,38,32,.22)'; x.lineWidth = 1; x.strokeRect(X + .5, y + .5, cs - 1, cs - 1); } }
      if (o.row !== undefined && !act) { x.fillStyle = r < o.row ? 'rgba(246,241,234,.8)' : 'rgba(246,241,234,.45)'; x.fillRect(gut, y, G.w * cs, cs); }
      if (o.nums) { x.fillStyle = act ? '#e4572e' : '#8a7d70'; x.font = `${act ? 'bold ' : ''}12px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(r + 1, gut / 2, y + cs / 2); x.fillText(r + 1, w - gut / 2, y + cs / 2); } }
    if (o.row !== undefined) { x.strokeStyle = '#e4572e'; x.lineWidth = 3; x.strokeRect(gut, (G.h - 1 - o.row) * cs, G.w * cs, cs); }
    if (o.nums) { x.fillStyle = '#8a7d70'; x.font = `11px ${FONT}`; x.textAlign = 'center'; for (let c = 0; c < G.w; c++) { const n = SET.rsArrow === '→' ? c + 1 : G.w - c; if (cs >= 18 || n % 5 === 0 || n === 1) x.fillText(n, gut + (c + .5) * cs, G.h * cs + 13); } }
    return { cs, gut };
  }
  // Bild einer Lektion als Platzhalter; Kästchen werden danach gezeichnet
  const picHtml = l => l.pic === 'sketch' ? sketchSvg(l) : l.pic === 'grid' && l.grid ? `<canvas class="eg-cv" data-g="${l.id}"></canvas>` : l.pic === 'part' ? SB.mini(SchnittCore.defaults(SchnittCore.SIZES[2], 10, 8, 'drop'), { hi: l.part, frac: E.lessonDone(l) ? 1 : l.rows ? Math.min(1, l.cnt / l.rows) : 0 }) : '<div class="eg-none">kein Bild</div>';
  const fillGrids = (o = {}) => document.querySelectorAll('.eg-cv[data-g]').forEach(cv => { const l = g.lessons.find(x => x.id === cv.dataset.g); if (l && l.grid) drawGrid(cv, l.grid, o); });

  /* ---------- Übersicht der Lektionen ---------- */
  function render() {
    $('#cut-title').textContent = g.name; $('#cut-back').textContent = les || play ? '‹ Lektionen' : '‹ Anleitungen';
    if (play) return renderPlay(); if (les) return renderLesson();
    body().innerHTML = `<div class="sec eg-head"><label class="ct-row"><span>Name der Anleitung</span><input id="eg-n" class="eg-wide" value="${esc(g.name)}"></label><div class="row-btns"><button class="btn primary" id="eg-play" ${g.lessons.length ? '' : 'disabled'}>▶ Danach stricken</button><button class="btn" id="eg-add">+ Lektion</button></div></div>
      <div class="eg-list">${g.lessons.map((l, i) => `<div class="sec eg-les" data-i="${i}"><div class="eg-pic">${picHtml(l)}</div><div><h3><span class="ct-no">${E.lessonDone(l) ? '✓' : i + 1}</span> ${esc(l.t)}</h3>${E.lines(l.text).length ? `<ol>${E.lines(l.text).slice(0, 4).map(t => `<li>${esc(t)}</li>`).join('')}</ol>${E.lines(l.text).length > 4 ? `<p class="hint">… ${E.lines(l.text).length - 4} weitere</p>` : ''}` : '<p class="hint">Noch nichts geschrieben.</p>'}
        <div class="row-btns"><button class="btn primary" data-a="edit">✎ Schreiben & zeichnen</button><button class="btn ghost" data-a="up" title="Nach oben" ${i ? '' : 'disabled'}>▲</button><button class="btn ghost" data-a="down" title="Nach unten" ${i < g.lessons.length - 1 ? '' : 'disabled'}>▼</button><button class="btn ghost" data-a="dup" title="Duplizieren">⧉</button><button class="btn ghost" data-a="del" title="Löschen">✕</button></div></div></div>`).join('') || '<p class="hint">Noch keine Lektion. Tippe auf „+ Lektion“.</p>'}</div>`;
    fillGrids();
    $('#eg-n').oninput = e => { g.name = e.target.value.trim() || 'Meine Anleitung'; $('#cut-title').textContent = g.name; save(); };
    $('#eg-play').onclick = () => { play = true; g.pos = Math.max(0, g.lessons.findIndex(l => !E.lessonDone(l))); render(); };
    $('#eg-add').onclick = () => { const l = E.newLesson(g.lessons.length + 1); g.lessons.push(l); save(); open(l); };
    body().querySelectorAll('.eg-les').forEach(el => { const i = +el.dataset.i, l = g.lessons[i]; el.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
      const a = b.dataset.a; if (a === 'edit') { open(l); return; }
      if (a === 'up') E.move(g.lessons, i, -1); if (a === 'down') E.move(g.lessons, i, 1);
      if (a === 'dup') g.lessons.splice(i + 1, 0, Object.assign(JSON.parse(JSON.stringify(l)), { id: E.uid(), t: l.t + ' (Kopie)', cnt: 0, ok: {} }));
      if (a === 'del') { if (!await ask(`„${l.t}“ löschen?`, { text: 'Text und Zeichnung dieser Lektion sind danach weg.', ok: 'Löschen', danger: true })) return; g.lessons.splice(g.lessons.indexOf(l), 1); }
      save(); render();
    }); });
  }
  function open(l) { les = l; undo = []; redo = []; render(); body().scrollTop = 0; }

  /* ---------- Lektion schreiben und zeichnen ---------- */
  const snapS = () => JSON.stringify([les.sketch, les.grid]);
  function mark(before) { if (before === snapS()) return; undo.push(before); if (undo.length > 80) undo.shift(); redo = []; save(); btns(); }
  function step(a, b) { if (!a.length) { toast('Nichts mehr da', 1000); return; } b.push(snapS()); [les.sketch, les.grid] = JSON.parse(a.pop()); save(); pad(); btns(); }
  function btns() { const u = $('#eg-u'), r = $('#eg-r'); if (u) { u.disabled = !undo.length; r.disabled = !redo.length; } }
  function renderLesson() {
    const l = les, i = g.lessons.indexOf(l);
    body().innerHTML = `<div class="eg-edit"><div class="sec"><label><span class="hint">Überschrift</span><input id="eg-t" class="eg-full" value="${esc(l.t)}"></label>
      <label><span class="hint">Was ist zu tun? Jede Zeile wird ein Schritt zum Abhaken.</span><textarea id="eg-x" class="eg-full" rows="9" placeholder="z. B.&#10;60 Maschen anschlagen&#10;10 Reihen glatt rechts&#10;auf jeder Seite 2 Maschen zunehmen">${esc(l.text)}</textarea></label>
      <label class="ct-row"><span>Reihen zum Mitzählen <small>(freiwillig)</small></span><input id="eg-rows" inputmode="numeric" value="${l.rows || ''}"></label>
      <div class="row-btns"><button class="btn" id="eg-prev" ${i ? '' : 'disabled'}>‹ Lektion davor</button><button class="btn" id="eg-next">${i < g.lessons.length - 1 ? 'Nächste Lektion ›' : '+ Neue Lektion'}</button></div></div>
      <div class="sec eg-draw"><div class="ct-seg">${[['sketch', '✏️ Frei zeichnen'], ['grid', '▦ Kästchen'], ['part', '👕 Pulli-Teil'], ['none', 'kein Bild']].map(([k, n]) => `<button data-pic="${k}" class="${l.pic === k ? 'on' : ''}">${n}</button>`).join('')}</div><div id="eg-pad"></div></div></div>`;
    $('#eg-t').oninput = e => { l.t = e.target.value.trim() || 'Lektion ' + (i + 1); save(); }; $('#eg-x').oninput = e => { E.setText(l, e.target.value); save(); };
    $('#eg-rows').oninput = e => { l.rows = clamp(parseInt(e.target.value) || 0, 0, 9999); save(); };
    $('#eg-prev').onclick = () => open(g.lessons[i - 1]); $('#eg-next').onclick = () => { if (i < g.lessons.length - 1) { open(g.lessons[i + 1]); return; } const n = E.newLesson(g.lessons.length + 1); g.lessons.push(n); save(); open(n); };
    body().querySelectorAll('[data-pic]').forEach(b => b.onclick = () => { l.pic = b.dataset.pic; if (l.pic === 'grid' && !l.grid) l.grid = E.newGrid(); save(); renderLesson(); });
    pad();
  }
  const undoHtml = () => `<button class="btn undo" id="eg-u">↶<span class="lbl"> Rückgängig</span></button><button class="btn undo" id="eg-r">↷<span class="lbl"> Wiederherstellen</span></button>`;
  function wire() { $('#eg-u').onclick = () => step(undo, redo); $('#eg-r').onclick = () => step(redo, undo); btns(); }
  function pad() { const el = $('#eg-pad'); if (!el) return; ({ sketch: sketchPad, grid: gridPad, part: partPad, none: () => { el.innerHTML = ''; } })[les.pic](el); }
  function partPad(el) { el.innerHTML = `<label class="ct-row"><span>Welches Teil?</span><select id="eg-p">${PARTS.map(p => `<option value="${p}" ${les.part === p ? 'selected' : ''}>${SB.PART[p]}</option>`).join('')}</select></label><div class="eg-part">${picHtml(les)}</div>`; $('#eg-p').onchange = e => { les.part = e.target.value; save(); pad(); }; }
  function sketchPad(el) {
    const l = les, tools = [['pen', '✏️ Stift'], ['line', '╱ Linie'], ['dim', '↔ Maß'], ['text', 'A Text'], ['erase', '⌫ Radierer']];
    if (!tools.some(t => t[0] === T.tool)) T.tool = 'pen'; if (!T.c) T.c = COL[0];
    el.innerHTML = `<div class="eg-bar">${tools.map(([k, n]) => `<button data-tool="${k}" class="${T.tool === k ? 'on' : ''}">${n}</button>`).join('')}</div><div class="eg-bar">${COL.map(c => `<button data-c="${c}" class="sw ${T.c === c ? 'on' : ''}" title="Farbe"><i style="background:${c}"></i></button>`).join('')}${[[3, 'dünn'], [6, 'mittel'], [14, 'dick']].map(([w, n]) => `<button data-w="${w}" class="${T.w === w ? 'on' : ''}">${n}</button>`).join('')}</div>${sketchSvg(l, 'id="eg-s"')}
      <div class="eg-bar"><button data-bg="karo" class="${l.bg === 'karo' ? 'on' : ''}">Karo</button><button data-bg="leer" class="${l.bg === 'leer' ? 'on' : ''}">leer</button><button data-bg="pulli" class="${l.bg === 'pulli' ? 'on' : ''}">Pulli-Umriss</button><button id="eg-snap" class="${T.snap ? 'on' : ''}">einrasten ${T.snap ? 'an' : 'aus'}</button><span class="sp"></span>${undoHtml()}<button class="btn ghost" id="eg-clr">Alles löschen</button></div>`;
    const set = (a, k, v) => el.querySelectorAll(`[${a}]`).forEach(b => b.onclick = () => { T[k] = v(b); pad(); });
    set('data-tool', 'tool', b => b.dataset.tool); set('data-c', 'c', b => b.dataset.c); set('data-w', 'w', b => +b.dataset.w);
    el.querySelectorAll('[data-bg]').forEach(b => b.onclick = () => { l.bg = b.dataset.bg; save(); pad(); }); $('#eg-snap').onclick = () => { T.snap = !T.snap; pad(); };
    $('#eg-clr').onclick = () => { const b = snapS(); l.sketch = []; mark(b); pad(); }; wire();
    const svg = $('#eg-s'), ink = svg.querySelector('.eg-ink'), pos = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 1000, (e.clientY - r.top) / r.height * 700]; };
    let s = null, before = '', id = null; const paint = () => { ink.innerHTML = l.sketch.map(E.strokeSvg).join('') + (s && s.p ? E.strokeSvg(s) : ''); };
    const rub = (x, y) => { const i = E.hit(l.sketch, x, y); if (i >= 0) { l.sketch.splice(i, 1); paint(); } };
    svg.onpointerdown = async e => {
      if (id !== null || (e.pointerType === 'mouse' && e.button)) return; let [x, y] = pos(e); before = snapS();
      if (T.tool === 'text') { const t = await ask('Text einfügen', { input: '', ok: 'Einfügen' }); if (t && t.trim() && les === l) { E.addPoint(s = { k: 'text', t: t.trim().slice(0, 80), c: T.c, p: [] }, x, y, 0); l.sketch.push(s); s = null; mark(before); paint(); } return; }
      id = e.pointerId; svg.setPointerCapture(id); if (T.tool === 'erase') { s = { erase: true }; rub(x, y); return; }
      if (T.snap && T.tool !== 'pen') { x = E.snap(x); y = E.snap(y); } s = { k: T.tool, c: T.c, w: T.w, p: [] }; E.addPoint(s, x, y, 0); if (T.tool !== 'pen') E.addPoint(s, x, y, 0); paint();
    };
    svg.onpointermove = e => { if (e.pointerId !== id || !s) return; for (const ev of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) { let [x, y] = pos(ev); if (s.erase) rub(x, y); else if (s.k === 'pen') E.addPoint(s, x, y); else { if (T.snap) { x = E.snap(x); y = E.snap(y); } s.p.length = 2; E.addPoint(s, x, y, 0); } } if (!s.erase) paint(); };
    svg.onpointerup = async e => {
      if (e.pointerId !== id) return; id = null; const q = s; s = null; if (q.erase) { mark(before); return; }
      if (q.k !== 'pen' && Math.hypot(q.p[2] - q.p[0], q.p[3] - q.p[1]) < 8) { paint(); return; }
      if (q.k === 'dim') { l.sketch.push(q); paint(); const t = await ask('Was steht am Maß?', { input: '', ok: 'Einfügen' }); if (t === null) l.sketch.splice(l.sketch.indexOf(q), 1); else q.t = t.trim().slice(0, 30); if (les !== l) { save(); return; } } else l.sketch.push(q);
      mark(before); paint();
    };
    svg.onpointercancel = e => { if (e.pointerId !== id) return; const q = s; id = null; s = null; if (q && q.erase) mark(before); paint(); };
  }
  function gridPad(el) {
    const l = les, G = l.grid, side = (k, n) => `<span class="eg-side">${n}<button data-s="${k}" data-d="-1">−</button><button data-s="${k}" data-d="1">+</button></span>`;
    el.innerHTML = `<div class="eg-bar">${GS.map(k => `<button data-sym="${k}" title="${esc(SYM[k].name)}" class="${T.mode === 'sym' && T.sym === k ? 'on' : ''}"></button>`).join('')}</div><div class="eg-bar"><button data-col="" class="${T.mode === 'col' && T.c === '' ? 'on' : ''}">⌫ Farbe</button>${COL.map(c => `<button data-col="${c}" class="sw ${T.mode === 'col' && T.c === c ? 'on' : ''}" title="Farbe"><i style="background:${c}"></i></button>`).join('')}</div>
      <div class="ct-scroll"><canvas id="eg-g"></canvas></div><div class="eg-bar">${side('top', 'oben')}${side('bottom', 'unten')}${side('left', 'links')}${side('right', 'rechts')}<b>${G.w} × ${G.h}</b><button id="eg-round" class="${G.round ? 'on' : ''}">${G.round ? 'in Runden' : 'hin & zurück'}</button><span class="sp"></span>${undoHtml()}</div>`;
    el.querySelectorAll('[data-sym]').forEach(b => { b.append(glyphCanvas(b.dataset.sym, 26)); b.onclick = () => { T.mode = 'sym'; T.sym = b.dataset.sym; if (!T.c) T.c = COL[0]; pad(); toast(SYM[T.sym].name, 1000); }; });
    el.querySelectorAll('[data-col]').forEach(b => b.onclick = () => { T.mode = 'col'; T.c = b.dataset.col; pad(); });
    el.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { const x = snapS(); if (!E.resize(G, b.dataset.s, +b.dataset.d)) { toast(`Möglich sind 1 bis ${E.MAX}`, 1500); return; } mark(x); pad(); });
    $('#eg-round').onclick = () => { const x = snapS(); G.round = !G.round; mark(x); pad(); }; wire();
    const cv = $('#eg-g'), box = cv.parentElement, cs = clamp(Math.floor((box.clientWidth - 56) / G.w), 18, 40); cv.style.touchAction = G.w * cs + 56 > box.clientWidth ? 'pan-x' : 'none'; let m = drawGrid(cv, G, { cs, nums: true }), id = null, before = '', last = '';
    const put = e => { const r = cv.getBoundingClientRect(), c = Math.floor((e.clientX - r.left - m.gut) / cs), row = G.h - 1 - Math.floor((e.clientY - r.top) / cs), k = row + ',' + c; if (c < 0 || c >= G.w || row < 0 || row >= G.h || k === last) return; last = k; if (T.mode === 'sym') G.sym[row][c] = T.sym; else G.col[row][c] = T.c; drawGrid(cv, G, { cs, nums: true }); };
    let lp = null; const along = e => { const q = { clientX: e.clientX, clientY: e.clientY }, n = lp ? Math.ceil(Math.hypot(q.clientX - lp.clientX, q.clientY - lp.clientY) / (cs / 3)) : 1; for (let i = 1; i <= n; i++) put(lp ? { clientX: lp.clientX + (q.clientX - lp.clientX) * i / n, clientY: lp.clientY + (q.clientY - lp.clientY) * i / n } : q); lp = q; };
    cv.onpointerdown = e => { if (id !== null || (e.pointerType === 'mouse' && e.button)) return; id = e.pointerId; cv.setPointerCapture(id); before = snapS(); last = ''; lp = null; along(e); };
    cv.onpointermove = e => { if (e.pointerId === id) for (const ev of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) along(ev); };
    cv.onpointerup = cv.onpointercancel = e => { if (e.pointerId !== id) return; id = null; mark(before); };
  }

  /* ---------- Danach stricken ---------- */
  function renderPlay() {
    const L = g.lessons; g.pos = clamp(g.pos || 0, 0, L.length - 1); const l = L[g.pos], T2 = E.lines(l.text), G = l.pic === 'grid' ? l.grid : null, inf = G ? E.rowInfo(G, l.cnt) : null, nx = L[g.pos + 1];
    body().innerHTML = `<div class="ct-gbar"><i style="width:${100 * L.filter(E.lessonDone).length / L.length}%"></i></div><div class="ct-guide"><aside class="ct-side big">${G ? `<div class="ct-phead"><div class="dir ${inf.ws ? 'ws' : ''}"><span class="arrow">${(SET.rsArrow === '←') !== inf.ws ? '←' : '→'}</span><span class="side-lbl">${G.round ? 'Runde' : inf.ws ? 'Rückreihe' : 'Hinreihe'}</span></div><b>Reihe ${inf.r + 1} von ${G.h}${inf.sat > 1 ? ` · ${inf.sat}. Mal` : ''}</b></div><div class="ct-scroll"><canvas id="eg-pc"></canvas></div>${inf.ws && G.sym[inf.r].some(s => s === 'cdd' || s === 'p3tog') ? '<p class="hint">„3 zusammen“ wird auf der Rückreihe nicht umgerechnet.</p>' : ''}` : picHtml(l)}</aside>
      <div><div class="sec ct-now"><small>Lektion ${g.pos + 1} von ${L.length}</small><h3>${esc(l.t)}</h3>${T2.length ? T2.map((t, i) => `<label class="eg-ok ${l.ok[i] ? 'done' : ''}"><input type="checkbox" data-ok="${i}" ${l.ok[i] ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('') : `<label class="eg-ok"><input type="checkbox" data-ok="all" ${l.ok.all ? 'checked' : ''}><span>Lektion erledigt</span></label>`}
      <div class="ct-cnt"><button class="btn" id="eg-cm">−</button><span><b>${l.cnt}</b>${l.rows ? ` von ${l.rows}` : ''} Reihen</span><button class="btn" id="eg-cp">+</button></div>
      <div class="row-btns"><button class="btn" id="eg-pp" ${g.pos ? '' : 'disabled'}>‹ zurück</button><button class="btn primary" id="eg-pn" ${nx ? '' : 'disabled'}>${nx ? 'Weiter ›' : 'Letzte Lektion'}</button></div>${nx ? `<p class="hint">Danach: ${esc(nx.t)}</p>` : ''}</div><div class="row-btns"><button class="btn" id="eg-pe">✎ Diese Lektion ändern</button></div></div></div>`;
    if (G) { const cv = $('#eg-pc'); drawGrid(cv, G, { cs: clamp(Math.floor((cv.parentElement.clientWidth - 56) / G.w), 14, 34), nums: true, row: inf.r, ws: inf.ws }); } else fillGrids();
    const go = d => { g.pos += d; save(); renderPlay(); body().scrollTop = 0; }, cnt = d => { l.cnt = Math.max(0, l.cnt + d); save(); const y = body().scrollTop; renderPlay(); body().scrollTop = y; };
    $('#eg-pp').onclick = () => go(-1); $('#eg-pn').onclick = () => go(1); $('#eg-cm').onclick = () => cnt(-1); $('#eg-cp').onclick = () => cnt(1); $('#eg-pe').onclick = () => { play = false; open(l); };
    body().querySelectorAll('[data-ok]').forEach(c => c.onchange = () => { if (c.checked) l.ok[c.dataset.ok] = true; else delete l.ok[c.dataset.ok]; save(); const y = body().scrollTop; renderPlay(); body().scrollTop = y; });
    Wake.on();
  }
  document.addEventListener('keydown', e => {
    if (screenNow !== 'cut' || !g || document.querySelector('.sheet-bg') || (e.target.matches && e.target.matches('input,textarea,select'))) return; const k = e.key.toLowerCase();
    if (les && (e.metaKey || e.ctrlKey) && (k === 'z' || k === 'y')) { e.preventDefault(); k === 'y' || e.shiftKey ? step(redo, undo) : step(undo, redo); }
  });
  return {
    init(h) { H = h; },
    open(x) { g = x; les = null; play = false; render(); }, render,
    get active() { return g; }, get lesson() { return les; }, get playing() { return play; },
    flush, recover, thumb: x => x.lessons.length ? (x.lessons[0].pic === 'sketch' ? sketchSvg(x.lessons[0]) : outline()) : outline(),
    async back() { await flush(); if (les || play) { les = null; play = false; Wake.off(); render(); return true; } g = null; return false; },
  };
})();
