'use strict';
/* Weiterstricken nach einer anderen Lektion. Daten: l.cont = { id, name, own, end, base, rows, k, n, at, ws }
   end  = letzte Reihe der Lektion davor, base = Reihen, die die Muster schon gestrickt sind,
   rows = Reihen davor insgesamt, k = Reihen seit Messpunkt 1 (null = keiner), n/at = Maschen und Platz am Ende.
   Solange die Lektion nicht begonnen ist, holt sie sich diese Werte immer frisch. */
const Weiter = {
  prev(l) { const p = l.cont && Basis.find(l, l.cont.id); return p === l ? null : p; },
  begun: l => l.abs > startAbs(l) || Object.values(l.edits || {}).some(e => Object.keys(e.s || {}).length || Object.keys(e.y || {}).length),
  data(p, own, last) {
    invalidateMasks(p);
    const st = stopOf(p), i = last === undefined ? Basis.end(p) : last;
    const lay = knitLayout(p, i + 4), s = lay.shape, c = p.cont || {};
    const k = st.on && st.mp1 !== null ? i - st.mp1 : p.stop && p.stop.mode === 'row' && c.k != null && i >= 0 ? c.k + FormCore.counted(p.pre) + i + 1 : null;
    const n = s.on ? s.hi(i + 1) - s.lo(i + 1) : rowStitchCols(lay, i + 1).length;
    return { id: p.id, name: p.name, own: !!own, end: i, sure: st.on || !!p.done || !p.layout.length, base: own ? 0 : (c.base || 0) + i + 1, rows: (c.rows || 0) + (i >= 0 ? rowNo(p, i) : 0), k, n,
      at: s.on ? s.lo(i + 1) - s.eL : 0, ws: !p.round && i >= 0 ? !wsOfAbs(p, i) : FormCore.firstWS(p.pre, p.firstWS) };
  },
  same: (a, b) => ['end', 'base', 'rows', 'k', 'n', 'at', 'ws'].every(f => a[f] === b[f]),
  apply(l, p, d) {
    const old = l.cont; l.cont = d; l.round = p.round; l.firstWS = !!d.ws;
    if (!d.own && l.form && l.form.on && !(l.place && l.place.win) && (!old || l.form.start === old.n || l.form.at != null)) { l.form.start = d.n; l.form.at = d.at; }
    invalidateMasks(l); l.vk = null;
  },
  // vor dem Öffnen: Werte der Lektion davor übernehmen, wenn hier noch nichts gestrickt ist
  sync(l) {
    if (!l || !l.cont) return;
    if (l.cont.join) { Join.refresh(l); return; }
    const p = this.prev(l); if (!p) return;
    const d = this.data(p, l.cont.own);
    if (!this.same(d, l.cont) && !this.begun(l)) { this.apply(l, p, d); saveSoon(); }
    else { l.cont.name = p.name; l.cont.sure = d.sure; }
  },
  stale(l) { if (l.cont && l.cont.join) return false; const p = this.prev(l); return !!p && !this.same(this.data(p, l.cont.own), l.cont); },
  // Muster und Anordnung als Kopie; gleiche Muster werden nicht doppelt angelegt, eigene bleiben
  takeChart(l, p) {
    const key = x => JSON.stringify({ ...x, id: 0, ve: 0 }), map = {};
    for (const x of p.patterns) {
      let c = l.patterns.find(y => key(y) === key(x));
      if (!c) { c = JSON.parse(JSON.stringify(x)); c.id = uid(); l.patterns.push(c); }
      map[x.id] = c.id;
    }
    l.layout = p.layout.map(it => ({ ...it, id: uid(), ...(it.kind === 'pat' ? { pid: map[it.pid] } : {}) }));
    l.view = p.view; delete l.place; if (p.mir) l.mir = true; else delete l.mir;
    const f = p.form || {};
    if (f.on) {
      const g = f.grow && f.grow.pid ? { pid: f.grow.pid[0] === '*' ? f.grow.pid : map[f.grow.pid], n: f.grow.n } : null;
      l.form = { ...(l.form || {}), on: true, edge: f.edge, edgeSym: f.edgeSym, lean: f.lean || '', grow: g, steps: (l.form && l.form.steps) || [], at: 0 };
    } else if (l.form) l.form.at = l.form.on ? 0 : null;
    if (p.stop && p.stop.r && !(l.stop && l.stop.r)) l.stop = { ...(l.stop || { mode: '' }), r: p.stop.r };
  },
  off(l) { delete l.cont; delete l.place; if (l.form) l.form.at = null; invalidateMasks(l); l.vk = null; },
  // Kopierte Projekte: neue Nummern für die Lektionen, Verbindungen bleiben erhalten
  newIds(root) {
    const map = {}; (root.lessons || []).forEach(l => { const n = uid(); map[l.id] = n; l.id = n; });
    (root.lessons || []).forEach(l => { if (l.twin) { if (map[l.twin]) l.twin = map[l.twin]; else delete l.twin; } });
    const E = root.end, key = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [map[k] || k, v]));
    if (E) { E.main = map[E.main] || E.main; E.place = key(E.place); for (const b of E.bands || []) { b.rel = key(b.rel); if (b.groups) b.groups = b.groups.map(g => map[g] || g); } }
    (root.lessons || []).forEach(l => { if (!l.cont) return; if (map[l.cont.id]) l.cont.id = map[l.cont.id]; for (const b of l.cont.join ? l.cont.join.blocks : []) if (b.src.startsWith('les:') && map[b.src.slice(4)]) b.src = 'les:' + map[b.src.slice(4)]; });
  },
  // Auswahl „baut auf …“ (in der Lektion und in der Liste)
  options(l) {
    const c = l.cont, list = Basis.cands(l), p = this.prev(l), o = (v, t, on) => `<option value="${v}" ${on ? 'selected' : ''}>${t}</option>`;
    return o('', '– neu anfangen –', !c) + (c && !c.join && (!p || !list.includes(p)) ? o(c.id, 'baut auf: ' + esc(p ? p.name : c.name), true) : '')
      + list.map(x => o(x.id, 'baut auf: ' + esc(x.name), c && !c.join && c.id === x.id)).join('') + (list.length || (c && c.join) ? o('join', 'baut auf mehreren Teilen …', c && c.join) : '');
  },
  // done(Text) zeichnet danach neu; ohne Text wurde abgebrochen
  async choose(l, v, done) {
    if (!v) { this.off(l); done('Fängt neu an'); return; }
    if (v === 'join') {
      if (l.cont && l.cont.join) return;
      if (l.layout.length && !await ask('Mehrere Teile zusammenfügen?', { text: 'Die Anordnung dieser Lektion wird aus den Teilen neu gebaut. Deine gezeichneten Muster bleiben erhalten.', ok: 'Zusammenfügen' })) { done(); return; }
      Join.start(l); Join.refresh(l); if (l.abs <= 0) l.abs = startAbs(l); done('Teile und Maschen kannst du in der Lektion einstellen'); return;
    }
    const p = Basis.find(l, v); if (!p) { done(); return; }
    const go = own => { if (!own) this.takeChart(l, p); else delete l.place; this.apply(l, p, this.data(p, own)); if (l.abs <= 0) l.abs = startAbs(l); done(own ? `Baut jetzt auf „${p.name}“ auf` : 'Strickschrift übernommen'); };
    if (!p.layout.length) { go(true); return; }
    let picked = false; const has = l.layout.length > 0;
    const s = sheet(`<h3>Baut auf „${esc(p.name)}“ auf</h3>${has ? '<p class="hint">Diese Lektion hat schon eine Strickschrift.</p>' : ''}<div class="menu-list">
      ${has ? '<button class="btn primary" data-k="own">Meine Strickschrift behalten</button>' : ''}
      <button class="btn ${has ? '' : 'primary'}" data-k="take">${has ? 'Anordnung durch die von' : 'Strickschrift von'} „${esc(p.name)}“ ${has ? 'ersetzen' : 'übernehmen, Muster läuft weiter'}</button>
      ${has ? '' : '<button class="btn" data-k="own">Eigenes Muster, das zeichne ich selbst</button>'}
      <button class="btn ghost" data-close>Abbrechen</button></div>${has ? '<p class="hint">Deine gezeichneten Muster bleiben in beiden Fällen erhalten.</p>' : ''}`, { onClose: () => { if (!picked) done(); } });
    s.root.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { picked = true; s.close(); go(b.dataset.k === 'own'); });
  },
  html(l) {
    const c = l.cont; if (!c && !Basis.cands(l).length) return '';
    const p = this.prev(l), sel = `<label class="gn-row"><span>Diese Lektion</span><select id="wt-sel">${this.options(l)}</select></label>`;
    if (c && c.join) return `<div class="sec wt"><h3>Baut auf</h3>${sel}${Join.html(l)}</div>`;
    return `<div class="sec wt"><h3>Baut auf</h3>${sel}
      ${!c ? '<p class="hint">Sie kann auf einer oder mehreren Lektionen weitergehen. Die Lektion darunter siehst du dann beim Stricken blass.</p>' : `
      ${c.n ? `<p class="fm-ok">${c.own ? '' : `${c.n} Maschen · `}beginnt mit ${l.round ? 'Runde' : c.ws ? 'einer Rückreihe' : 'einer Hinreihe'} (insgesamt Reihe ${c.rows + 1})${c.k != null ? ` · Markierer liegt ${c.k} Reihen darunter` : ''}</p>` : ''}
      ${!p ? '<p class="fm-warn">Die Lektion davor gibt es nicht mehr. Die übernommenen Werte bleiben.</p>' : ''}
      ${p && !c.sure ? `<p class="fm-warn">„${esc(p.name)}“ hat kein Ende. Gerechnet wird ab dem, was dort bisher gestrickt ist (Reihe ${c.rows}).</p>` : ''}
      ${p && this.begun(l) && this.stale(l) ? '<p class="fm-warn">Die Lektion davor hat sich geändert. Hier ist schon gestrickt, darum bleibt alles wie es ist.</p><div class="row-btns"><button class="btn" id="wt-new">Neue Werte übernehmen</button></div>' : ''}
      ${p && !c.own ? '<div class="row-btns"><button class="btn ghost" id="wt-chart">Strickschrift nochmal übernehmen</button></div>' : ''}`}</div>`;
  },
  bind(body, l) {
    const q = s => body.querySelector(s), sel = q('#wt-sel'); if (!sel) return;
    const done = t => { saveNow(); Proj.render(); if (t) toast(t, 2500); };
    sel.onchange = () => this.choose(l, sel.value, done);
    if (l.cont && l.cont.join) Join.bind(body, l, () => done());
    const n = q('#wt-new'); if (n) n.onclick = () => { const p = this.prev(l); this.apply(l, p, this.data(p, l.cont.own)); done('Übernommen'); };
    const c = q('#wt-chart'); if (c) c.onclick = async () => {
      if (!await ask('Strickschrift nochmal übernehmen?', { text: 'Die Anordnung dieser Lektion wird durch die der Lektion davor ersetzt. Gezeichnete Muster, Form und Ende bleiben.', ok: 'Übernehmen' })) return;
      const p = this.prev(l); this.takeChart(l, p); this.apply(l, p, this.data(p, false)); done('Strickschrift übernommen');
    };
  },
};

/* Bausteine: Text, Anfang, Form und Ende unter einem Namen, für jeden Pulli wieder einsetzbar (immer als Kopie) */
const Bau = {
  KEY: 'rw-bausteine',
  all() { try { const a = JSON.parse(localStorage.getItem(this.KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } },
  put(a) { try { localStorage.setItem(this.KEY, JSON.stringify(a)); return true; } catch (e) { toast('Speichern fehlgeschlagen', 3000); return false; } },
  make(pr, name) {
    const c = x => JSON.parse(JSON.stringify(x)), f = pr.form ? c(pr.form) : null, st = pr.stop ? c(pr.stop) : null;
    if (f) { const g = f.grow && f.grow.pid && f.grow.pid[0] !== '*' ? patById(pr, f.grow.pid) : null; if (g) f.grow.name = g.name; delete f.at; delete f.eL; }
    if (st) st.extra = 0;
    return { id: uid(), name, text: pr.text || '', pre: c(pr.pre || []), form: f, stop: st };
  },
  html: () => `<h4>Bausteine</h4><p class="hint">Für spätere Pullis: Text, Anfang, Form und Ende dieser Lektion unter einem Namen merken.</p><div class="row-btns"><button class="btn" id="bs-save">Als Baustein speichern</button><button class="btn" id="bs-use">Baustein einsetzen</button></div>`,
  bind(box, pr) {
    const q = s => box.querySelector(s); if (!q('#bs-save')) return;
    q('#bs-save').onclick = async () => {
      const n = await ask('Wie soll der Baustein heißen?', { input: pr.name, ok: 'Speichern' }); if (!n || !n.trim()) return;
      const a = this.all(), i = a.findIndex(x => x.name === n.trim());
      if (i >= 0 && !await ask(`„${n.trim()}“ gibt es schon`, { text: 'Den alten Baustein ersetzen?', ok: 'Ersetzen' })) return;
      const b = this.make(pr, n.trim()); if (i >= 0) a[i] = b; else a.push(b);
      if (this.put(a)) toast(`„${b.name}“ gespeichert`);
    };
    q('#bs-use').onclick = () => this.pick(pr);
  },
  pick(pr) {
    const a = this.all();
    if (!a.length) { toast('Du hast noch keinen Baustein gespeichert', 2500); return; }
    const info = b => [b.form && b.form.on ? 'Form' : '', b.pre && b.pre.length ? 'Reihen davor' : '', b.stop && b.stop.mode ? 'Ende' : '', b.text ? 'Text' : ''].filter(Boolean).join(' · ') || 'leer';
    const s = sheet(`<h3>Baustein einsetzen</h3><p class="hint">Wird als Kopie eingesetzt. Danach kannst du alles ändern, der Baustein bleibt gleich.</p><div class="bs-list">${a.map((b, i) => `<div class="bs-row"><button class="btn" data-u="${i}"><b>${esc(b.name)}</b><small>${info(b)}</small></button><button class="btn ghost icon" data-n="${i}" title="Umbenennen">✎</button><button class="btn ghost icon" data-x="${i}" title="Löschen">✕</button></div>`).join('')}</div><div class="row-btns"><button class="btn" data-close>Abbrechen</button></div>`);
    s.root.querySelectorAll('[data-n]').forEach(x => x.onclick = async () => { s.close(); const b = a[+x.dataset.n], n = await ask('Neuer Name', { input: b.name, ok: 'Speichern' }); if (n && n.trim()) { b.name = n.trim(); this.put(a); } this.pick(pr); });
    s.root.querySelectorAll('[data-x]').forEach(x => x.onclick = async () => { s.close(); const b = a[+x.dataset.x]; if (await ask(`Baustein „${b.name}“ löschen?`, { text: 'Lektionen, in denen er eingesetzt ist, bleiben wie sie sind.', ok: 'Löschen', danger: true })) this.put(a.filter(y => y !== b)); if (this.all().length) this.pick(pr); });
    s.root.querySelectorAll('[data-u]').forEach(x => x.onclick = async () => {
      s.close(); const b = a[+x.dataset.u], has = (pr.form && pr.form.on) || (pr.pre || []).length || (pr.stop && pr.stop.mode);
      if (has && !await ask(`„${b.name}“ einsetzen?`, { text: 'Anfang, Form und Ende dieser Lektion werden ersetzt. Text und Strickschrift bleiben.', ok: 'Einsetzen' })) return;
      const r = this.use(pr, b); saveNow(); Proj.render(); toast(r || `„${b.name}“ eingesetzt`, r ? 4000 : 2000);
    });
  },
  use(pr, b) {
    const c = x => JSON.parse(JSON.stringify(x)), was = pr.abs <= startAbs(pr), old = pr.form || {}; let note = '';
    pr.pre = c(b.pre || []);
    if (b.form) {
      const f = c(b.form), g = f.grow;
      if (pr.cont && !pr.cont.own) { f.start = pr.cont.n; f.at = pr.cont.at; }
      if (g && g.pid && g.pid[0] !== '*') {
        const p = pr.patterns.find(x => x.id === g.pid) || pr.patterns.find(x => x.name === g.name);
        if (p) f.grow = { pid: p.id, n: g.n }; else { f.grow = old.grow || null; note = `Eingesetzt. Muster „${g.name || '?'}“ gibt es hier nicht: bitte bei „Neue Maschen“ auswählen.`; }
      }
      pr.form = f;
    } else if (pr.form) pr.form.on = false;
    pr.stop = b.stop ? c(b.stop) : { mode: '' };
    if (pr.stop.from === 'cont' && !pr.cont) pr.stop.from = 'start';
    if (b.text && !(pr.text || '').trim() && Lek.isLesson(pr)) pr.text = b.text;
    pr.abs = was ? startAbs(pr) : Math.max(pr.abs, startAbs(pr)); pr.vk = null; invalidateMasks(pr);
    return note;
  },
};
