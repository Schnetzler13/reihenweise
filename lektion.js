'use strict';
/* Lektionen: Ein Pulli (Projekt) besteht aus selbst geschriebenen Lektionen in eigener Reihenfolge.
   Jede Lektion liegt in pr.lessons und ist aufgebaut wie ein Projekt (patterns, layout, abs …),
   dazu name, text, done, flip, rep. Editor und Strick-Modus funktionieren dadurch unverändert. */
const Lek = {
  DRAFT: 'rw-text-draft',
  isLesson: pr => !!pr && rootOf(pr) !== pr,
  isSweater: pr => !!pr && Array.isArray(pr.lessons) && (pr.sweater || pr.lessons.length > 0),
  // „Stricken“ startet die Lektionen – außer bei einem Projekt, das schon vorher eine Strickschrift hatte
  starts(pr) { return this.isSweater(pr) && (pr.sweater || !pr.layout.length); },
  make(root, name) { return Object.assign(newProject({ name, round: root.round, firstWS: root.firstWS }), { text: '', done: false, flip: {} }); },
  hasChart: l => l.layout.length > 0,
  yarns(root) { const y = root.yarn || {}; return { a: Garn.now(y.a), b: Garn.now(y.b) }; },
  active(root) { const { a, b } = this.yarns(root); return !!(a && b) && !GarnCore.same(a, b); },
  rep(l) {
    if (l.rep != null) return l.rep;
    const it = l.layout.length === 1 ? l.layout[0] : null, p = it && it.kind === 'pat' ? patById(l, it.pid) : null;
    return p ? GarnCore.guessRep(p.w, l.text) : 0;
  },

  /* ---------- Text speichern: jede Eingabe sofort als Notsicherung, dann normal ---------- */
  type(pr, f, v) {
    pr[f] = v;
    try { const d = JSON.parse(localStorage.getItem(this.DRAFT) || '{}'); d[pr.id + '|' + f] = v; localStorage.setItem(this.DRAFT, JSON.stringify(d)); } catch (e) { /* voll: normale Speicherung bleibt */ }
    saveSoon();
  },
  async recover() {
    let d = null; try { d = JSON.parse(localStorage.getItem(this.DRAFT)); } catch (e) { /* unlesbar */ }
    for (const k in d || {}) {
      const [id, f] = k.split('|'), v = d[k];
      if (!['text', 'name'].includes(f) || typeof v !== 'string') continue;
      const root = projects.find(p => p.id === id || (p.lessons || []).some(l => l.id === id)); if (!root) continue;
      const t = root.id === id ? root : root.lessons.find(l => l.id === id);
      if (t[f] !== v) { t[f] = v; await DB.put(root); }
    }
    localStorage.removeItem(this.DRAFT);
  },
  // Früher eingefügte Anleitungstexte einmalig als eigenes Projekt übernehmen (Original bleibt liegen)
  async adopt() {
    const seen = JSON.parse(localStorage.getItem('rw-guides-copied') || '[]');
    for (const g of await Garn.all('guide')) {
      if (g.own || !g.raw || seen.includes(g.id)) continue;
      const pr = Object.assign(newProject({ name: g.name || 'Anleitung' }), { sweater: true, lessons: [], text: '' });
      const l = this.make(pr, 'Anleitung'); l.text = g.raw; pr.lessons.push(l); pr.updated = 1;
      await DB.put(pr); projects.push(pr); seen.push(g.id);
      localStorage.setItem('rw-guides-copied', JSON.stringify(seen));
    }
  },

  /* ---------- Umrechnen im Text ---------- */
  html(l, root, tap) {
    const { a, b } = this.yarns(root), on = this.active(root), rep = this.rep(l);
    return GarnCore.parse(l.text).map(t => {
      if (t.t !== undefined) return esc(t.t);
      if (!on) return esc(GarnCore.orig(t) + t.tail);
      const yes = GarnCore.isOn(t, l.flip), o = GarnCore.orig(t), v = GarnCore.value(t, a, b, rep);
      return `<${tap ? 'button' : 'span'} class="gz${yes ? ' on' : ''}" data-key="${esc(t.key)}">${esc((yes ? v : o) + t.tail)}${yes && v !== o ? `<small> (${esc(o)})</small>` : ''}</${tap ? 'button' : 'span'}>`;
    }).join('');
  },
  bind(el, l, redraw) {
    el.querySelectorAll('.gz[data-key]').forEach(b => b.onclick = () => {
      const k = b.dataset.key; l.flip = GarnCore.prune(l.flip, l.text);
      if (l.flip[k]) delete l.flip[k]; else l.flip[k] = 1;
      saveSoon(); redraw();
    });
  },
  // Was bedeutet der Garnwechsel für die Strickschrift und für Zu-/Abnahmen?
  notes(l, root) {
    if (!this.active(root)) return '';
    const { a, b } = this.yarns(root), rep = this.rep(l), out = [];
    if (this.hasChart(l)) {
      invalidateMasks(l);
      const lay = knitLayout(l, 2), n = rowStitchCols(lay, lay.shape.rows).length;
      if (rep > 1 && n <= rep) out.push(`Die Strickschrift bleibt gleich. Maschenzahlen ab ${rep} sind auf ganze Rapporte (${rep} M) gerundet.`);
      else out.push(`Die Strickschrift bleibt gleich (${n} M). Mit „${esc(b.name)}“ brauchst du <b>${GarnCore.num(n, 'M', a, b, rep)} Maschen</b> statt ${n}.`);
    }
    if (GarnCore.warnRhythm(l.text)) out.push('⚠ Die Anzahl der Zu-/Abnahmen ist umgerechnet, der Abstand („alle 2 R“) nicht. Bitte die Höhe nachmessen.');
    else if (GarnCore.warnChange(l.text)) out.push('⚠ Zu-/Abnahmen sind einzeln gerundet. Bitte mit der Ziel-Maschenzahl vergleichen.');
    return out.map(x => `<p class="gz-note">${x}</p>`).join('');
  },

  /* ---------- Projekt-Bildschirm: Pulli mit Lektionen ---------- */
  rootHtml(pr) {
    const y = pr.yarn || {}, a = Garn.now(y.a), b = Garn.now(y.b), n = pr.lessons.length;
    return `<div class="sec"><h3>Text</h3><textarea class="lk-text" id="lk-ptext" rows="3" placeholder="Beschreibe deinen Pulli (freiwillig)">${esc(pr.text || '')}</textarea></div>
      <div class="sec"><h3>Lektionen</h3>
        <div class="lay-list">${pr.lessons.map((l, i) => `<div class="lay-item lk-item${l.done ? ' done' : ''}" data-i="${i}"><span class="num">${l.done ? '✓' : i + 1}</span>
          <span class="nm"><b>${esc(l.name)}</b>${l.cont ? `<small class="bz-up">↳ ${Basis.text(l)}${l.mir ? ' · gespiegelt' : ''}${l.place && l.place.fix ? ' · fixiert' : ''}</small>` : l.mir ? '<small class="bz-up">gespiegelt</small>' : ''}<small>${[(l.text || '').trim() ? 'Text' : '', this.hasChart(l) ? 'Strickschrift' : '', this.hasChart(l) && l.abs > startAbs(l) ? `Reihe ${rowNo(l, l.abs) || 1}` : ''].filter(Boolean).join(' · ') || 'noch leer'}</small>${l.cont || Basis.cands(l).length ? `<select class="bz-sel" data-base title="Baut auf">${Weiter.options(l)}</select>` : ''}</span>
          <span class="lk-btns"><button class="btn ghost icon" data-a="up" title="Nach oben" ${i ? '' : 'disabled'}>▲</button>
          <button class="btn ghost icon" data-a="down" title="Nach unten" ${i < n - 1 ? '' : 'disabled'}>▼</button>
          <button class="btn" data-a="edit">Bearbeiten</button><button class="btn primary" data-a="start">Starten</button>
          <button class="btn ghost icon" data-a="more" title="Mehr">⋯</button></span></div>`).join('') || '<p class="hint">Noch keine Lektion.</p>'}</div>
        <div class="row-btns">${Pulli.has(pr) ? '<button class="btn primary" id="lk-end">Ganzer Pulli</button>' : ''}<button class="btn" id="lk-add">+ Lektion</button>${Basis.clip ? `<button class="btn" id="lk-paste">Einfügen: ${esc(Basis.clip.l.name)}${Basis.clip.mir ? ' (gespiegelt)' : ''}</button>` : ''}</div>${!pr.patterns.length && Lib.patternsOf(pr).length ? '<div class="row-btns"><button class="btn ghost" id="pj-take">Alle Muster in „Meine Muster“ übernehmen</button></div>' : ''}</div>
      <div class="sec"><h3>Garn</h3>
        <label class="gn-row"><span>Garn der Anleitung</span><select id="lk-ya">${Garn.options(a, 'nicht gewählt')}</select></label>
        <label class="gn-row"><span>Ich stricke mit</span><select id="lk-yb">${Garn.options(b, 'wie Anleitung')}</select></label>
        <p class="hint">${this.active(pr) ? 'Die Zahlen vor M und R werden umgerechnet, cm bleiben gleich.' : 'Ohne Garnwechsel bleibt alles 1 zu 1 wie eingegeben.'}</p>
        <div class="row-btns"><button class="btn ghost" id="lk-ynew">+ Neues Garn</button></div></div>`;
  },
  bindRoot(body, pr) {
    const q = s => body.querySelector(s), redraw = () => Proj.render();
    q('#lk-ptext').oninput = e => this.type(pr, 'text', e.target.value);
    if (q('#lk-end')) q('#lk-end').onclick = () => Pulli.open(pr);
    q('#lk-add').onclick = () => this.add(pr);
    if (q('#lk-paste')) q('#lk-paste').onclick = () => Basis.paste(pr);
    q('#lk-ynew').onclick = () => Garn.dialog(null, redraw);
    const set = (f, id) => { pr.yarn = { ...(pr.yarn || {}) }; pr.yarn[f] = Garn.pick(id, pr.yarn[f]); saveNow(); redraw(); };
    q('#lk-ya').onchange = e => set('a', e.target.value);
    q('#lk-yb').onchange = e => set('b', e.target.value);
    body.querySelectorAll('.lk-item').forEach(el => {
      const i = +el.dataset.i, L = pr.lessons, l = L[i], bs = el.querySelector('[data-base]');
      if (bs) bs.onchange = () => Weiter.choose(l, bs.value, t => { saveNow(); if (bs.value === 'join' && l.cont && l.cont.join) this.edit(l); else redraw(); if (t) toast(t, 2500); });
      el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
        const a = b.dataset.a;
        if (a === 'up' && i > 0) { [L[i - 1], L[i]] = [L[i], L[i - 1]]; saveNow(); redraw(); }
        if (a === 'down' && i < L.length - 1) { [L[i + 1], L[i]] = [L[i], L[i + 1]]; saveNow(); redraw(); }
        if (a === 'edit') this.edit(l);
        if (a === 'start') this.start(l);
        if (a === 'more') this.menu(pr, l);
      });
    });
  },
  add(pr) { if (!Array.isArray(pr.lessons)) pr.lessons = []; const l = this.make(pr, `Lektion ${pr.lessons.length + 1}`); pr.lessons.push(l); saveNow(); this.edit(l, true); },
  edit(l, fresh) { saveNow(); cur = l; Weiter.sync(l); Proj.sel = -1; show('proj'); if (fresh) { const n = $('#lk-name'); n.focus(); n.select(); } },
  menu(pr, l) {
    const s = sheet(`<h3>${esc(l.name)}</h3><div class="menu-list">
      <button class="btn" data-m="done">${l.done ? 'Wieder als offen markieren' : 'Als fertig markieren'}</button>
      <button class="btn" data-m="copy">Kopieren</button>
      <button class="btn" data-m="copym">Kopieren und spiegeln</button>
      <button class="btn" data-m="mir">Diese spiegeln</button>
      <button class="btn" data-m="dup">Duplizieren</button>
      <button class="btn danger" data-m="del">Löschen</button>
      <button class="btn ghost" data-close>Abbrechen</button></div>`);
    s.root.querySelectorAll('[data-m]').forEach(b => b.onclick = async () => {
      s.close(); const m = b.dataset.m, i = pr.lessons.indexOf(l);
      if (m === 'done') { if (l.done) Basis.open(l); else if (!l.layout.length) l.done = true; else await Basis.askRow(l, 'Als fertig markieren', 'Wenn du sie schon gestrickt hast, musst du sie hier nicht abhaken. Trag nur die letzte Reihe ein.'); }
      if (m === 'copy' || m === 'copym') Basis.copy(l, m === 'copym');
      if (m === 'mir') { if (Weiter.begun(l) && !await ask(`„${l.name}“ spiegeln?`, { text: 'Hier ist schon gestrickt. Links und rechts werden vertauscht. Nochmal spiegeln macht es rückgängig.', ok: 'Spiegeln' })) return; Basis.fresh(l); Basis.mirror(l); toast('Gespiegelt'); }
      if (m === 'dup') pr.lessons.splice(i + 1, 0, Object.assign(JSON.parse(JSON.stringify(l)), { id: uid(), name: l.name + ' (Kopie)', done: false, fin: undefined })), toStart(pr.lessons[i + 1]);
      if (m === 'del') { if (!await ask(`Lektion „${l.name}“ löschen?`, { text: 'Text und Strickschrift dieser Lektion sind danach weg.', ok: 'Löschen', danger: true })) return; pr.lessons = pr.lessons.filter(x => x !== l); }
      saveNow(); Proj.render();
    });
  },

  /* ---------- Lektion bearbeiten ---------- */
  lessonHtml(l) {
    return `<div class="sec"><label class="lk-lbl">Name<input class="lk-text" id="lk-name" type="text" value="${esc(l.name)}"></label>
      <label class="lk-lbl">Text<textarea class="lk-text" id="lk-text" rows="8" placeholder="Was wird in dieser Lektion gestrickt?">${esc(l.text || '')}</textarea></label><div id="lk-prev"></div></div>${Weiter.html(l)}`;
  },
  bindLesson(body, l) {
    const root = rootOf(l), q = s => body.querySelector(s), prev = q('#lk-prev');
    Weiter.bind(body, l);
    const draw = () => {
      prev.innerHTML = this.active(root) && (l.text || this.hasChart(l)) ? `<h4>Umgerechnet auf ${esc(this.yarns(root).b.name)}</h4><div class="lk-read">${this.html(l, root, true)}</div>${this.notes(l, root)}<p class="hint">Zahl antippen: umrechnen ja oder nein.</p>` : '';
      this.bind(prev, l, draw);
      const rp = q('#lk-rep'); if (rp && document.activeElement !== rp) rp.value = this.rep(l) || '';
    };
    q('#lk-name').oninput = e => { this.type(l, 'name', e.target.value); $('#proj-title').textContent = l.name; };
    q('#lk-text').oninput = e => { this.type(l, 'text', e.target.value); draw(); };
    const rp = q('#lk-rep'); if (rp) rp.oninput = () => { const n = parseInt(rp.value); l.rep = rp.value === '' ? 0 : clamp(n || 0, 0, 300); saveSoon(); draw(); };
    draw();
  },

  /* ---------- Lektion stricken ---------- */
  async start(l) {
    saveNow(); if (!await Basis.ready(l)) return;
    cur = l; Weiter.sync(l);
    if (this.hasChart(l)) show('knit'); else show('les');
  },
  startRoot(pr) { const l = pr.lessons.find(x => !x.done) || pr.lessons[0]; if (l) this.start(l); else { cur = pr; toast('Leg zuerst eine Lektion an'); show('proj'); } },
  nav(l) {
    const root = rootOf(l), i = root.lessons.indexOf(l), n = root.lessons[i + 1];
    const all = Pulli.has(root) ? '<button class="btn ghost" data-n="end">Fertig ansehen</button>' : '';
    return { root, i, n, html: `<div class="lk-nav"><button class="btn ${l.done ? 'lk-done' : ''}" data-n="done">${l.done ? '✓ fertig' : 'Lektion fertig'}</button>${i ? '<button class="btn ghost" data-n="prev">‹ Vorige</button>' : ''}${n ? '<button class="btn" data-n="next">Nächste ›</button>' : ''}${all}</div>` };
  },
  bindNav(el, l, redraw) {
    const { root, i } = this.nav(l);
    el.querySelectorAll('[data-n]').forEach(b => b.onclick = () => {
      const a = b.dataset.n;
      if (a === 'done') { if (l.done) Basis.open(l); else l.done = true; saveNow(); redraw(); }
      if (a === 'prev') this.start(root.lessons[i - 1]);
      if (a === 'end') Pulli.open(root);
      if (a === 'next') this.start(root.lessons[i + 1]);
    });
  },
  renderLes() {
    const l = cur, { root, i, html } = this.nav(l), el = $('#les-body');
    $('#les-title').textContent = `${i + 1}. ${l.name}`;
    el.innerHTML = `<div class="sec"><div class="lk-read big">${(l.text || '').trim() ? this.html(l, root, true) : '<span class="lk-empty">In dieser Lektion steht noch nichts.</span>'}</div>${this.notes(l, root)}</div>${html}`;
    this.bind(el, l, () => this.renderLes()); this.bindNav(el, l, () => this.renderLes());
  },
  // Im Strick-Modus: Text der Lektion über der Strickschrift, ein- und ausklappbar
  strip() {
    const el = $('#knit-les'), l = cur;
    if (!this.isLesson(l)) { el.hidden = true; el.innerHTML = ''; return; }
    const { root, i, html } = this.nav(l), open = l.open !== false;
    el.hidden = false;
    el.innerHTML = `<button class="lk-strip" data-t>${open ? '▾' : '▸'} <b>${i + 1}. ${esc(l.name)}</b></button>${open ? `<div class="lk-in">${(l.text || '').trim() ? `<div class="lk-read">${this.html(l, root, true)}</div>` : ''}${this.notes(l, root)}${Basis.strip(l)}${FormUI.stripHtml(l)}${html}</div>` : ''}`;
    FormUI.bindStrip(el, l); Basis.bindStrip(el);
    el.querySelector('[data-t]').onclick = () => { l.open = !open; saveSoon(); this.strip(); };
    const top = () => { const x = el.querySelector('.lk-in'); return x ? x.scrollTop : 0; };
    this.bind(el, l, () => { const t = top(); this.strip(); const x = el.querySelector('.lk-in'); if (x) x.scrollTop = t; });
    this.bindNav(el, l, () => this.strip());
  },
  // Zurück-Knopf: aus einer Lektion in ihr Projekt, sonst zur Liste
  home() { if (screenNow === 'lib' && Lib.folder) { Lib.folder = null; Lib.render(); return; } if (this.isLesson(cur) && !libEdit) { saveNow(); cur = rootOf(cur); Proj.sel = -1; show('proj'); } else show('list'); },
};
