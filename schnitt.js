'use strict';
/* Schnitte nach Maß: Figuren, Garne, Design in cm, Lektionen, Schneiderpuppe.
   Eigener Speicher „reihenweise-schnitt“ – Projekte und „Meine Muster“ werden nur gelesen. */
(function () {
  const C = SchnittCore, r1 = C.r1;
  const S = {
    db: null, data: { fig: [], garn: [], cut: [] },
    open() {
      return new Promise((res, rej) => {
        const r = indexedDB.open('reihenweise-schnitt', 1);
        r.onupgradeneeded = () => ['fig', 'garn', 'cut'].forEach(n => r.result.createObjectStore(n, { keyPath: 'id' }));
        r.onsuccess = () => { S.db = r.result; res(); }; r.onerror = () => rej(r.error);
      });
    },
    req(st, mode, fn) { return new Promise((res, rej) => { const t = S.db.transaction(st, mode), q = fn(t.objectStore(st)); t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => rej(t.error); }); },
    async load() { for (const st in S.data) S.data[st] = await S.req(st, 'readonly', o => o.getAll()); },
    put(st, o) { return S.req(st, 'readwrite', s => s.put(o)).catch(e => { toast('Nicht gespeichert: ' + (e && e.message), 5000); throw e; }); },
    async add(st, o) { await S.put(st, o); S.data[st].push(o); return o; },
    async del(st, o) { await S.req(st, 'readwrite', s => s.delete(o.id)); S.data[st] = S.data[st].filter(x => x !== o); },
  };
  const fig = id => S.data.fig.find(f => f.id === id);
  const num = v => parseFloat(String(v).replace(',', '.'));
  const de = v => String(r1(v)).replace('.', ',');
  const body = () => $('#cut-body');
  const copy = o => JSON.parse(JSON.stringify(o));
  let tab = 'cut', cur = null, ctab = 'design', view = null;

  const probes = () => S.data.garn.flatMap(g => g.proben.map(p => ({ ...p, garn: g, label: `${g.name} · ${de(p.m)} × ${de(p.r)} · Nadel ${p.nadel || '?'}${p.name ? ` (${p.name})` : ''}` })));
  const probe = id => probes().find(p => p.id === id);
  const group = (g, p) => g.group || C.yarnGroup(p ? p.m : 0);
  const missing = f => C.MEASURES.filter(([k, , a, b]) => !(f && f[k] >= a && f[k] <= b));
  function values(c, f = fig(c.figId)) {
    if (!f || missing(f).length) return null;
    return Object.assign(C.defaults(f, c.ease, c.easeArm), c.over);
  }
  // Breite, auf die eine Zone gerundet wird (nur bei „Weite anpassen“)
  const tile = (c, z) => c.fit[z] && c.fit[z].pat && c.fit[z].mode === 'round' ? c.fit[z].pat.w : 0;
  function planOf(c, pid = c.probeId) {
    const d = values(c), g = probe(pid);
    if (!fig(c.figId)) return { ok: false, err: ['Bitte eine Figur wählen'], warn: [] };
    if (!d) return { ok: false, err: ['Bei dieser Figur fehlen noch Maße: ' + missing(fig(c.figId)).map(m => m[1].replace(/ \(.*/, '')).join(', ')], warn: [] };
    if (!g) return { ok: false, err: ['Bitte ein Garn mit Maschenprobe wählen'], warn: [] };
    return C.plan(d, g, { bodyTile: tile(c, 'body'), sleeveTile: tile(c, 'sleeve') });
  }
  const started = c => Object.keys(c.row).some(k => c.row[k] > 0) || Object.keys(c.done).length > 0 || Object.keys(c.asm).length > 0;
  // Änderungen, die Maschenzahlen betreffen: bei angefangenem Pulli erst nachfragen
  async function change(c, fn) {
    if (started(c) && !await ask('Angefangener Pulli', { text: 'Die Änderung kann alle Maschenzahlen verschieben. Dein Fortschritt in diesem Schnitt wird dafür auf Anfang gesetzt. Zum Ausprobieren lieber den Schnitt duplizieren.', ok: 'Ändern und zurücksetzen', danger: true })) { render(); return; }
    fn(c); c.row = {}; c.done = {}; c.asm = {}; await S.put('cut', c); render();
  }

  /* ---------- Startseite mit drei Reitern ---------- */
  function render() {
    $('#cut-title').textContent = cur ? cur.name : 'Schnitte';
    $('#cut-back').textContent = view ? '‹ Lektionen' : cur ? '‹ Schnitte' : '‹ Projekte';
    if (view) return Piece.render();
    if (cur) return renderCut();
    body().innerHTML = `<div class="ct-tabs">${[['cut', 'Meine Schnitte'], ['fig', 'Figuren'], ['garn', 'Garne']].map(([k, n]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div><div id="ct-in"></div>`;
    body().querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; render(); });
    ({ cut: renderCuts, fig: renderFigs, garn: renderGarn })[tab]($('#ct-in'));
  }
  function renderCuts(el) {
    const need = [!S.data.fig.length && 'eine <b>Figur</b> mit Maßen', !probes().length && 'ein <b>Garn</b> mit Maschenprobe'].filter(Boolean);
    el.innerHTML = `${need.length ? `<div class="ct-note">Für den ersten Pulli brauchst du ${need.join(' und ')}.</div>` : ''}
      <div class="ct-grid">${S.data.cut.map(c => { const p = planOf(c), f = fig(c.figId), g = probe(c.probeId); return `<div class="sec ct-card" data-id="${c.id}"><h3>${esc(c.name)}</h3>
        <p class="hint">Europäische Schulter · ${f ? esc(f.name) : 'keine Figur'}<br>${g ? esc(g.label) : 'kein Garn'}${p.ok ? `<br><b>${p.n.N} Maschen</b> Körper, ${p.n.Na} je Ärmel` : ''}</p>
        <div class="row-btns"><button class="btn primary" data-a="open">Öffnen</button><button class="btn" data-a="dup">Duplizieren</button><button class="btn ghost" data-a="more">⋯</button></div></div>`; }).join('') || '<p class="hint">Noch kein Schnitt.</p>'}</div>
      <div class="row-btns"><button class="btn primary" id="ct-new">+ Neuer Schnitt: europäische Schulter</button></div><p class="hint">Raglan (von oben oder unten, in Runden) kommt als nächster Schnitt.</p>`;
    el.querySelector('#ct-new').onclick = () => cutDialog(null);
    el.querySelectorAll('[data-id]').forEach(card => { const c = S.data.cut.find(x => x.id === card.dataset.id); card.querySelectorAll('[data-a]').forEach(b => b.onclick = () => cutAct(c, b.dataset.a)); });
  }
  const opts = (list, sel, empty) => `<option value="">${empty}</option>` + list.map(o => `<option value="${o.id}" ${o.id === sel ? 'selected' : ''}>${esc(o.label || o.name)}</option>`).join('');
  function cutDialog(src) {
    const s = sheet(`<h3>${src ? 'Schnitt duplizieren' : 'Neuer Schnitt'}</h3>${src ? '<p class="hint">Gleiches Design, anderes Garn: Die App rechnet alle Maschen und Reihen neu, damit der Pulli gleich sitzt.</p>' : ''}
      <label><span>Name</span><input type="text" id="c-n" value="${src ? esc(src.name) + ' (Kopie)' : 'Mein Pulli'}"></label>
      <label><span>Figur</span><select id="c-f">${opts(S.data.fig, src ? src.figId : (S.data.fig[0] || {}).id, 'später wählen')}</select></label>
      <label><span>Garn</span><select id="c-g">${opts(probes(), src ? src.probeId : (probes()[0] || {}).id, 'später wählen')}</select></label>
      <div class="row-btns"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="c-ok">Anlegen</button></div>`);
    s.root.querySelector('#c-ok').onclick = async () => {
      const base = src ? copy(src) : { type: 'eu', ease: 10, easeArm: 8, over: {}, fit: { body: null, sleeve: null }, color: '#d9a58c' };
      const c = Object.assign(base, { id: uid(), name: $('#c-n').value.trim() || 'Pulli', figId: $('#c-f').value, probeId: $('#c-g').value, row: {}, done: {}, asm: {} });
      s.close(); await S.add('cut', c); cur = c; ctab = 'design'; render();
    };
  }
  async function cutAct(c, a) {
    if (a === 'open') { cur = c; ctab = started(c) ? 'lekt' : 'design'; render(); return; }
    if (a === 'dup') { cutDialog(c); return; }
    const s = sheet(`<h3>${esc(c.name)}</h3><div class="menu-list"><button class="btn" data-m="ren">Umbenennen</button><button class="btn danger" data-m="del">Löschen</button><button class="btn ghost" data-close>Abbrechen</button></div>`);
    s.root.querySelectorAll('[data-m]').forEach(b => b.onclick = async () => {
      s.close();
      if (b.dataset.m === 'ren') { const n = await ask('Neuer Name', { input: c.name, ok: 'Speichern' }); if (n && n.trim()) { c.name = n.trim(); await S.put('cut', c); } }
      else if (await ask(`„${c.name}“ löschen?`, { text: 'Design und Fortschritt sind danach weg.', ok: 'Löschen', danger: true })) await S.del('cut', c);
      render();
    });
  }

  /* ---------- Figuren ---------- */
  function renderFigs(el) {
    el.innerHTML = `<div class="ct-note">Die Maße bleiben nur auf diesem Gerät.</div><div class="ct-grid">${S.data.fig.map(f => `<div class="sec ct-card" data-id="${f.id}">${doll(f)}<h3>${esc(f.name)}</h3>
      <p class="hint">${missing(f).length ? `Es fehlen noch ${missing(f).length} Maße` : `Brust ${de(f.bust)} cm · Oberarm ${de(f.upperArm)} cm`}</p><div class="row-btns"><button class="btn primary" data-a="edit">Maße</button><button class="btn danger" data-a="del">Löschen</button></div></div>`).join('') || '<p class="hint">Noch keine Figur.</p>'}</div><div class="row-btns"><button class="btn primary" id="f-new">+ Neue Figur</button></div>`;
    el.querySelector('#f-new').onclick = () => figDialog(null);
    el.querySelectorAll('[data-id]').forEach(card => { const f = fig(card.dataset.id); card.querySelector('[data-a=edit]').onclick = () => figDialog(f); card.querySelector('[data-a=del]').onclick = async () => {
      const used = S.data.cut.filter(c => c.figId === f.id).length;
      if (await ask(`Figur „${f.name}“ löschen?`, { text: used ? `Sie wird in ${used} Schnitt(en) verwendet, die danach eine neue Figur brauchen.` : '', ok: 'Löschen', danger: true })) { await S.del('fig', f); render(); } }; });
  }
  function figDialog(f) {
    const s = sheet(`<h3>${f ? 'Maße ändern' : 'Neue Figur'}</h3><p class="hint">Alles in cm, am Körper gemessen. Wie locker der Pulli sitzt, stellst du im Schnitt ein.</p>
      <label><span>Name</span><input type="text" id="f-n" value="${f ? esc(f.name) : ''}"></label>
      ${C.MEASURES.map(([k, n, a, b]) => `<label><span>${n} <small>${a}–${b}</small></span><input type="text" inputmode="decimal" data-k="${k}" value="${f && f[k] ? de(f[k]) : ''}"></label>`).join('')}
      <div class="row-btns"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="f-ok">Speichern</button></div>`);
    s.root.querySelector('#f-ok').onclick = async () => {
      const name = $('#f-n').value.trim(); if (!name) { toast('Bitte einen Namen eingeben'); return; }
      const o = {}; for (const [k, n, a, b] of C.MEASURES) { const t = s.root.querySelector(`[data-k=${k}]`).value.trim(); if (!t) continue; const v = num(t); if (!(v >= a && v <= b)) { toast(`${n}: bitte ${a}–${b} cm`, 3500); return; } o[k] = v; }
      const busy = f ? S.data.cut.filter(c => c.figId === f.id && started(c)) : [];
      const differs = f && C.MEASURES.some(([k]) => f[k] !== o[k]);
      if (busy.length && differs && !await ask('Maße ändern?', { text: `${busy.length} angefangene(r) Schnitt(e) werden neu gerechnet und auf Anfang gesetzt: ${busy.map(c => c.name).join(', ')}`, ok: 'Ändern und zurücksetzen', danger: true })) return;
      s.close();
      if (f) { C.MEASURES.forEach(([k]) => delete f[k]); Object.assign(f, o, { name }); await S.put('fig', f); if (differs) for (const c of busy) { c.row = {}; c.done = {}; c.asm = {}; await S.put('cut', c); } }
      else await S.add('fig', { id: uid(), name, ...o });
      render();
    };
  }

  /* ---------- Garne ---------- */
  function renderGarn(el) {
    el.innerHTML = `<div class="ct-grid">${S.data.garn.map(g => `<div class="sec ct-card" data-id="${g.id}"><h3>${esc(g.name)} <span class="ct-badge">Gruppe ${esc(group(g, g.proben[0]))}</span></h3>
      ${g.proben.map(p => `<p class="hint">${de(p.m)} Maschen × ${de(p.r)} Reihen auf 10 cm · <b>Nadel ${esc(p.nadel || '?')}</b>${p.name ? ` · ${esc(p.name)}` : ''}</p>`).join('') || '<p class="hint">Noch keine Maschenprobe</p>'}
      <div class="row-btns"><button class="btn primary" data-a="edit">Bearbeiten</button><button class="btn danger" data-a="del">Löschen</button></div></div>`).join('') || '<p class="hint">Noch kein Garn.</p>'}</div><div class="row-btns"><button class="btn primary" id="g-new">+ Neues Garn</button></div>
      <p class="hint">Garngruppe nach Maschen auf 10 cm (wie bei DROPS): A 23–26, B 20–22, C 16–19, D 12–15, E 9–11, F 5–8.</p>`;
    el.querySelector('#g-new').onclick = () => garnDialog(null);
    el.querySelectorAll('[data-id]').forEach(card => { const g = S.data.garn.find(x => x.id === card.dataset.id); card.querySelector('[data-a=edit]').onclick = () => garnDialog(g); card.querySelector('[data-a=del]').onclick = async () => {
      const used = S.data.cut.filter(c => g.proben.some(p => p.id === c.probeId)).length;
      if (await ask(`Garn „${g.name}“ löschen?`, { text: used ? `Es wird in ${used} Schnitt(en) verwendet.` : '', ok: 'Löschen', danger: true })) { await S.del('garn', g); render(); } }; });
  }
  function garnDialog(g) {
    const list = g ? copy(g.proben) : [{ id: uid(), m: '', r: '', nadel: '', name: '' }];
    const s = sheet(`<h3>${g ? 'Garn bearbeiten' : 'Neues Garn'}</h3><label><span>Name</span><input type="text" id="g-n" value="${g ? esc(g.name) : ''}"></label>
      <label><span>Garngruppe</span><select id="g-g"><option value="">automatisch</option>${[...'ABCDEF'].map(x => `<option ${g && g.group === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <h4>Maschenproben auf 10 × 10 cm</h4><div id="g-l"></div><button class="btn" id="g-add">+ Maschenprobe</button>
      <div class="row-btns"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="g-ok">Speichern</button></div>`);
    const el = s.root.querySelector('#g-l');
    const read = () => el.querySelectorAll('[data-i]').forEach(d => d.querySelectorAll('input').forEach(i => list[+d.dataset.i][i.dataset.k] = i.value.trim()));
    const draw = () => {
      el.innerHTML = list.map((p, i) => `<div class="ct-probe" data-i="${i}"><input data-k="m" inputmode="decimal" placeholder="Maschen" value="${esc(String(p.m).replace('.', ','))}"> × <input data-k="r" inputmode="decimal" placeholder="Reihen" value="${esc(String(p.r).replace('.', ','))}"><input data-k="nadel" placeholder="Nadel mm" value="${esc(p.nadel || '')}"><input data-k="name" class="wide" placeholder="z. B. Körper" value="${esc(p.name || '')}"><button class="btn ghost" data-x="${i}" title="Entfernen">✕</button></div>`).join('');
      el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { read(); list.splice(+b.dataset.x, 1); draw(); });
    };
    draw();
    s.root.querySelector('#g-add').onclick = () => { read(); list.push({ id: uid(), m: '', r: '', nadel: '', name: '' }); draw(); };
    s.root.querySelector('#g-ok').onclick = async () => {
      read(); const name = $('#g-n').value.trim(); if (!name) { toast('Bitte einen Namen eingeben'); return; }
      const out = []; for (const p of list) { const m = num(p.m), r = num(p.r); if (!(m >= 3 && m <= 60 && r >= 3 && r <= 80)) { toast('Maschenprobe: Maschen 3–60, Reihen 3–80', 3500); return; } out.push({ ...p, m, r }); }
      if (!out.length) { toast('Mindestens eine Maschenprobe'); return; }
      const changed = g ? g.proben.filter(o => { const n = out.find(p => p.id === o.id); return !n || n.m !== o.m || n.r !== o.r; }).map(p => p.id) : [];
      const busy = S.data.cut.filter(c => changed.includes(c.probeId) && started(c));
      if (busy.length && !await ask('Maschenprobe ändern?', { text: `Angefangene Schnitte werden auf Anfang gesetzt: ${busy.map(c => c.name).join(', ')}`, ok: 'Ändern und zurücksetzen', danger: true })) return;
      s.close(); const o = { name, group: s.root.querySelector('#g-g').value, proben: out };
      if (g) { Object.assign(g, o); await S.put('garn', g); for (const c of busy) { c.row = {}; c.done = {}; c.asm = {}; await S.put('cut', c); } } else await S.add('garn', { id: uid(), ...o });
      render();
    };
  }

  /* ---------- Ein Schnitt: Design, Lektionen, Puppe ---------- */
  function renderCut() {
    body().innerHTML = `<div class="ct-tabs">${[['design', '1 · Design'], ['lekt', '2 · Lektionen'], ['puppe', '3 · Puppe']].map(([k, n]) => `<button data-t="${k}" class="${ctab === k ? 'on' : ''}">${n}</button>`).join('')}</div><div id="ct-in"></div>`;
    body().querySelectorAll('[data-t]').forEach(b => b.onclick = () => { ctab = b.dataset.t; render(); });
    const p = planOf(cur), el = $('#ct-in');
    if (ctab !== 'design' && !p.ok) { el.innerHTML = `<div class="ct-err">${p.err.map(esc).join('<br>')}</div>`; return; }
    ({ design: renderDesign, lekt: renderLekt, puppe: renderPuppe })[ctab](el, p);
  }
  function renderDesign(el, p) {
    const c = cur, f = fig(c.figId), d = values(c), g = probe(c.probeId), base = d ? C.defaults(f, c.ease, c.easeArm) : null;
    const presets = [['eng', 2], ['normal', 10], ['locker', 20], ['oversized', 32]];
    el.innerHTML = `<div class="sec"><h3>Figur und Garn</h3>
      <label class="ct-row"><span>Figur</span><select id="d-f">${opts(S.data.fig, c.figId, 'bitte wählen')}</select></label>
      <label class="ct-row"><span>Garn und Nadel</span><select id="d-g">${opts(probes(), c.probeId, 'bitte wählen')}</select></label>
      <p class="hint">${g ? `Garngruppe ${esc(group(g.garn, g))}` : ''}</p>
      <div class="ct-row"><span>Wie locker?</span><span class="ct-seg">${presets.map(([n, v]) => `<button data-e="${v}" class="${c.ease === v ? 'on' : ''}">${n} +${v}</button>`).join('')}</span></div>
      <label class="ct-row"><span>Bewegungsweite Brust (cm)</span><input id="d-e" inputmode="decimal" value="${de(c.ease)}"></label>
      <label class="ct-row"><span>Bewegungsweite Oberarm (cm)</span><input id="d-ea" inputmode="decimal" value="${de(c.easeArm)}"></label></div>
      ${p.err.length ? `<div class="ct-err">${p.err.map(esc).join('<br>')}</div>` : ''}${p.warn.map(w => `<div class="ct-note">⚠ ${esc(w)}</div>`).join('')}
      ${d ? `<div class="sec"><h3>Design in cm</h3><p class="hint">Vorschläge aus den Maßen. Eigene Werte sind orange, ↺ holt den Vorschlag zurück.</p><div class="ct-fields">${C.DESIGN.map(([k, n, a, b]) => `<label class="${k in c.over ? 'own' : ''}"><span>${n}</span><input data-k="${k}" data-a="${a}" data-b="${b}" data-n="${n}" inputmode="decimal" value="${de(d[k])}">${k in c.over ? `<button class="btn ghost" data-r="${k}" title="Vorschlag ${de(base[k])}">↺</button>` : ''}</label>`).join('')}</div></div>` : ''}
      <div class="sec"><h3>Muster</h3><p class="hint">Muster aus „Meine Muster“ oder deinen Projekten werden als Kopie eingesetzt.</p>${zone('body', 'Körper (Rücken, Vorderteil, Runde)')}${zone('sleeve', 'Ärmel')}<label class="ct-row"><span>Grundfarbe</span><input type="color" id="d-c" value="${c.color}"></label></div>
      ${p.ok ? `<div class="sec"><h3>Ergebnis</h3>${result(p)}</div>` : ''}${d && probes().length ? `<div class="sec"><h3>Derselbe Pulli mit jedem Garn</h3>${compare(c)}</div>` : ''}`;
    const on = (id, fn) => { const x = el.querySelector(id); if (x) x.onchange = () => fn(x.value); };
    on('#d-f', v => change(c, o => o.figId = v)); on('#d-g', v => change(c, o => o.probeId = v));
    const setE = (k, v) => { v = num(v); if (!(v >= -15 && v <= 80)) { toast('Bitte −15 bis 80 cm'); render(); return; } change(c, o => o[k] = v); };
    on('#d-e', v => setE('ease', v)); on('#d-ea', v => setE('easeArm', v));
    el.querySelectorAll('[data-e]').forEach(b => b.onclick = () => setE('ease', b.dataset.e));
    on('#d-c', v => { c.color = v; S.put('cut', c); });
    el.querySelectorAll('input[data-k]').forEach(i => i.onchange = () => { const v = num(i.value); if (!(v >= +i.dataset.a && v <= +i.dataset.b)) { toast(`${i.dataset.n}: bitte ${i.dataset.a}–${i.dataset.b} cm`, 3500); render(); return; } change(c, o => o.over[i.dataset.k] = v); });
    el.querySelectorAll('[data-r]').forEach(b => b.onclick = e => { e.preventDefault(); change(c, o => delete o.over[b.dataset.r]); });
    el.querySelectorAll('[data-z]').forEach(b => b.onclick = () => patDialog(b.dataset.z));
    el.querySelectorAll('[data-zx]').forEach(b => b.onclick = () => change(c, o => o.fit[b.dataset.zx] = null));
  }
  const zone = (z, n) => { const f = cur.fit[z]; return `<div class="ct-row"><span>${n}: <b>${f ? esc(f.pat.name) : 'glatt'}</b>${f ? ` · ${f.mode === 'round' ? 'Weite angepasst' : 'Rand aufgefüllt'}` : ''}</span><button class="btn" data-z="${z}">Muster wählen</button>${f ? `<button class="btn ghost" data-zx="${z}">✕</button>` : ''}</div>`; };
  const tbl = rows => `<table class="ct-tbl">${rows.join('')}</table>`;
  const result = p => tbl(['<tr><th></th><th>Wunsch</th><th>mit diesem Garn</th></tr>', ...p.cm.map(x => `<tr><td>${x.n}</td><td>${de(x.soll)} cm</td><td>${de(x.ist)} cm</td></tr>`)]);
  function compare(c) {
    return tbl(['<tr><th>Garn</th><th>Gruppe</th><th>Nadel</th><th>Anschlag</th><th>Körper</th><th>Ärmel</th><th>Brust cm</th></tr>', ...probes().map(g => { const p = planOf(c, g.id); return `<tr class="${g.id === c.probeId ? 'on' : ''}"><td>${esc(g.garn.name)} ${de(g.m)}×${de(g.r)}</td><td>${esc(group(g.garn, g))}</td><td>${esc(g.nadel || '?')}</td>${p.ok ? `<td>${p.n.Nn}</td><td>${p.n.N}</td><td>${p.n.Na}</td><td>${de(p.cm[0].ist)}</td>` : `<td colspan="4">${esc(p.err[0])}</td>`}</tr>`; })]);
  }
  // Nur Muster, deren Reihen gleich viele Maschen behalten, passen in einen gerechneten Schnitt
  function usable(p) {
    if (Object.keys(p.ins || {}).length) return 'enthält Umschläge';
    for (let r = 0; r < p.h; r++) for (let c = 0; c < p.w; c++) { const s = p.sym[r][c]; if (DELTA[s] || s === 'ns') return 'ändert die Maschenzahl'; if (s === 'cable' && spanDelta(p, r + ',' + c)) return 'ändert die Maschenzahl'; }
    return '';
  }
  function patDialog(z) {
    const seen = new Set(), list = [...library.map(p => [p, 'Meine Muster']), ...projects.flatMap(pr => pr.patterns.map(p => [p, pr.name]))].filter(([p]) => !seen.has(p.id) && seen.add(p.id));
    const s = sheet(`<h3>Muster wählen</h3>${list.length ? '' : '<p class="hint">Noch keine Muster. Zeichne sie unter „Meine Muster“.</p>'}<div class="cus-list">${list.map(([p, w], i) => { const u = usable(p); return `<button class="cus-pick" data-i="${i}" ${u ? 'disabled' : ''}><canvas width="88" height="88" style="width:44px;height:44px"></canvas><span><b>${esc(p.name)}</b><small>${p.w} × ${p.h} · ${esc(w)}${u ? ` · geht nicht: ${u}` : ''}</small></span></button>`; }).join('')}</div><div class="row-btns"><button class="btn" data-close>Abbrechen</button></div>`);
    s.root.querySelectorAll('[data-i]').forEach(b => { const [p] = list[+b.dataset.i]; patThumb(b.querySelector('canvas'), p); b.onclick = () => { s.close(); fitDialog(z, copyPattern(p)); }; });
  }
  function fitDialog(z, pat) {
    const tryMode = mode => { const c = copy(cur); c.fit[z] = { pat, mode }; return planOf(c); };
    const a = tryMode('fill'), b = tryMode('round');
    if (!a.ok && !b.ok) { toast((a.err || b.err)[0], 4000); return; }
    const W = p => z === 'body' ? p.n.H : p.n.Na, cmv = p => z === 'body' ? p.cm[0] : p.cm.find(x => x.n === 'Ärmelweite oben');
    const txt = (p, mode) => { if (!p.ok) return esc(p.err[0]); const n = Math.floor(W(p) / pat.w), rest = W(p) - n * pat.w; return `${n}× Muster${rest ? ` + ${rest} schlichte Maschen am Rand` : ', geht genau auf'} · fertig ${de(cmv(p).ist)} cm (Wunsch ${de(cmv(p).soll)})${p.warn.length ? `<br>⚠ ${esc(p.warn[0])}` : ''}`; };
    const s = sheet(`<h3>${esc(pat.name)}: ${pat.w} Maschen breit</h3><p class="hint">Gerechnet ${z === 'body' ? 'je Vorder- und Rückenteil' : 'je Ärmel'}:</p><div class="menu-list">
      <button class="btn" data-m="fill" ${a.ok ? '' : 'disabled'}><b>Rand auffüllen</b><br><small>${txt(a)}</small></button><button class="btn" data-m="round" ${b.ok ? '' : 'disabled'}><b>Weite anpassen</b><br><small>${txt(b)}</small></button><button class="btn ghost" data-close>Abbrechen</button></div>`);
    s.root.querySelectorAll('[data-m]').forEach(x => x.onclick = () => { s.close(); change(cur, o => o.fit[z] = { pat, mode: x.dataset.m }); });
  }

  /* ---------- Lektionen ---------- */
  const every = (rows, key) => rows.map((r, i) => r[key] ? i + 1 : 0).filter(Boolean);
  const listRows = a => a.length > 14 ? a.slice(0, 10).join(', ') + ` … ${a[a.length - 1]} (${a.length}-mal)` : a.join(', ');
  const incText = (rows, n0) => { const m = Math.max(0, ...rows.map(r => r.iL)); if (m <= 1) return `in Reihe ${listRows(every(rows, 'iL'))} am Anfang und Ende je 1 Masche zunehmen`; return `die Reihenansicht zeigt je Reihe, wie viele Maschen du am Anfang und Ende zunimmst (höchstens ${m})`; };
  function lessons(p) {
    const n = p.n, P = p.pieces, cm = (v, u) => de(v / u) + ' cm';
    const sh = side => [`Rechte Seite des Rückens zu dir. Aus der ${side === 'right' ? 'rechten' : 'linken'} Schulterschräge <b>${n.sh} Maschen</b> über ${n.slope} Reihen verteilt auffassen.`, `<b>${n.f} Reihen</b> stricken (${cm(n.f, p.q)}).${n.e ? ` Für den Ausschnitt in Reihe ${listRows(every(P[side].rows, side === 'right' ? 'iR' : 'iL'))} ${side === 'right' ? 'am Anfang' : 'am Ende'} der Reihe je 1 Masche zunehmen.` : ''}`, `<b>${n.sh + n.e} Maschen</b>. ${side === 'right' ? 'Faden abschneiden und stilllegen.' : 'Faden nicht abschneiden.'}`];
    const tube = P.sleeve.rows.filter(r => !r.cap);
    return [
      { k: 'back', t: 'Rücken bis zur Achsel', views: ['back'], x: [`<b>${n.Nn} Maschen</b> für den Nacken anschlagen.`, `Schulterschräge: ${n.slope} Reihen, dabei auf jeder Seite <b>${n.sh} Maschen</b> zunehmen: ${incText(P.back.rows.slice(0, n.slope))}. Danach <b>${n.Ns} Maschen</b>.`, `${n.back} Reihen weiter bis zur Achsel${n.a ? `, dabei in den letzten ${2 * n.arm} Reihen auf jeder Seite insgesamt ${n.a} Maschen für den Armausschnitt zunehmen` : ''}. <b>${n.Be} Maschen</b>, stilllegen.`] },
      { k: 'right', t: 'Rechte Schulter', views: ['right'], x: sh('right') },
      { k: 'left', t: 'Linke Schulter', views: ['left'], x: sh('left') },
      { k: 'front', t: 'Passe zusammensetzen', views: ['front'], x: [`Über die linke Schulter stricken (${n.sh + n.e}), <b>${n.C} Maschen</b> neu anschlagen, über die rechte Schulter stricken (${n.sh + n.e}): <b>${n.Ns} Maschen</b>. Das ist schon Reihe 1.`, `Insgesamt ${P.front.rows.length} Reihen bis zur Achsel${n.a ? `, Armausschnitt-Zunahmen genau wie am Rücken` : ''}: <b>${n.Be} Maschen</b>. Das Vorderteil hat jetzt ab der Schulter genauso viele Reihen wie der Rücken (${n.total}).`] },
      { k: 'body', t: 'Rund stricken', views: ['body'], x: [`Vorderteil ${n.Be} + Achsel <b>${n.Un}</b> neu + Rücken ${n.Be} + Achsel <b>${n.Un}</b> neu = <b>${n.N} Maschen</b>, zur Runde schließen.`, `${n.bodyR} Runden (${cm(n.bodyR, p.q)})${n.side ? `, dabei ${Math.abs(n.side)}-mal an beiden Seiten je 2 Maschen ${n.side > 0 ? 'zunehmen' : 'abnehmen'} auf ${n.hem}` : ''}.`, n.ribB ? `Bündchen: ${n.ribB} Runden, abketten.` : 'Abketten.'] },
      { k: 'sleeve', t: 'Ärmel (2×)', views: ['sleeveL', 'sleeveR'], x: [`Um den Armausschnitt <b>${n.edge} Maschen</b> auffassen: oben ${n.T} rund um die Schulterspitze, an jeder Seite ${n.X} über etwa ${Math.round(n.sideRows)} Randreihen. Die Mitte liegt ${de(p.n.slope / p.q / 2)} cm vor der Schulternaht, also auf dem Vorderteil.`, n.turns ? `Armkugel mit verkürzten Reihen: über die mittleren ${n.T} Maschen beginnen, dann in ${n.capRows} Reihen jedes Mal 1 bis ${Math.max(...P.sleeve.rows.filter(r => r.cap).map(r => r.turn))} Maschen weiter stricken und wenden (Reihenansicht).` : '', `<b>${n.Un} Maschen</b> aus dem Achselsteg auffassen und zur Runde schließen: <b>${n.Na} Maschen</b>.`, `${n.armR} Runden${n.dec ? `, dabei ${Math.abs(n.dec)}-mal 2 Maschen unter dem Arm ${n.dec > 0 ? 'abnehmen' : 'zunehmen'}: in Runde ${listRows(every(tube, 'shape'))}` : ''}. <b>${n.Nw} Maschen</b>.`, n.ribS ? `Bündchen: ${n.ribS} Runden, abketten.` : 'Abketten.'].filter(Boolean) },
      { k: 'neck', t: 'Halsbündchen', views: [], x: [n.ribN ? `Rund um den Ausschnitt <b>${n.neckPick} Maschen</b> auffassen, ${n.ribN} Runden Bündchen, locker abketten.` : 'Kein Halsbündchen eingestellt.'] },
    ];
  }
  const VN = { back: 'Rücken', right: 'Rechte Schulter', left: 'Linke Schulter', front: 'Vorderteil', body: 'Körper', sleeveL: 'Linker Ärmel', sleeveR: 'Rechter Ärmel' };
  const rowsOf = (p, v) => p.pieces[v.startsWith('sleeve') ? 'sleeve' : v];
  function renderLekt(el, p) {
    const c = cur, g = probe(c.probeId);
    el.innerHTML = `${p.warn.map(w => `<div class="ct-note">⚠ ${esc(w)}</div>`).join('')}<div class="ct-note">Garn: <b>${esc(g.label)}</b>. Die Zahlen sind gerechnet und noch nicht nachgestrickt. Bitte vor dem Anschlagen mit einer Anleitung vergleichen, die dir gut sitzt.</div>` + lessons(p).map((l, i) => `<div class="sec ct-les ${c.done[l.k] ? 'done' : ''}" data-k="${l.k}"><h3><span class="ct-no">${c.done[l.k] ? '✓' : i + 1}</span> ${l.t}</h3><ol>${l.x.map(t => `<li>${t}</li>`).join('')}</ol><div class="row-btns">${l.views.map(v => `<button class="btn primary" data-v="${v}">${l.views.length > 1 ? VN[v] : 'Reihe für Reihe'} (${Math.min(c.row[v] || 0, rowsOf(p, v).rows.length)}/${rowsOf(p, v).rows.length})</button>`).join('')}<button class="btn" data-d>${c.done[l.k] ? 'Wieder öffnen' : 'Lektion fertig'}</button></div></div>`).join('');
    el.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { view = b.dataset.v; render(); });
    el.querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { const k = b.closest('[data-k]').dataset.k; if (c.done[k]) delete c.done[k]; else c.done[k] = true; await S.put('cut', c); render(); });
  }

  /* ---------- Reihenansicht eines Teils ---------- */
  function symAt(p, v, row, x, R) {
    const body = !v.startsWith('sleeve'), f = cur.fit[body ? 'body' : 'sleeve'], W = body ? p.n.H : p.n.Na;
    if (R.rib) return { s: x % 2 ? 'p' : 'k' };
    if (!f) return { s: 'k' };
    const pat = f.pat, n = Math.floor(W / pat.w), m = Math.floor((W - n * pat.w) / 2);
    let x0 = x; if (v === 'body') { if (x >= 2 * W) return { s: 'k' }; x0 = x % W; }
    const u = x0 - m; if (u < 0 || u >= n * pat.w) return { s: 'k' };
    const r = row % pat.h, cc = u % pat.w, base = x - cc, fits = (a, b) => a >= R.L + (R.iL || 0) && b <= R.R - (R.iR || 0);
    let s = pat.sym[r][cc], col = pat.col[r][cc] >= 0 ? pat.palette[pat.col[r][cc]] : null;
    if (s === 'cable' || s === 'cov') { let k = cc; while (k > 0 && pat.sym[r][k] === 'cov') k--; const sp = pat.cab[r + ',' + k]; if (!sp || !fits(base + k, base + k + sp.w - 1)) return { s: 'k', col }; return { s, col, span: s === 'cable' ? sp : null }; }
    return { s, col };
  }
  const Piece = {
    render() {
      const p = planOf(cur); if (!p.ok) { view = null; render(); return; }
      const P = rowsOf(p, view), N = P.rows.length;
      body().innerHTML = `<div class="ct-piece"><div class="ct-phead"><div id="pc-dir" class="dir"><span class="arrow"></span><span class="side-lbl"></span></div><div><b id="pc-row"></b><br><small id="pc-sub"></small></div></div><div class="ct-scroll"><canvas id="pc-cv"></canvas></div><div id="pc-info" class="ct-note"></div><div class="row-btns"><button class="btn" id="pc-prev">↩ zurück</button><button class="btn primary" id="pc-next">✓ Reihe fertig</button></div></div>`;
      $('#pc-prev').onclick = () => this.go(-1); $('#pc-next').onclick = () => this.go(1);
      this.draw();
      if (N && (cur.row[view] || 0) < N) Wake.on();
    },
    async go(d) {
      const N = rowsOf(planOf(cur), view).rows.length, o = cur.row[view] || 0, n = Math.max(0, Math.min(N, o + d)); if (n === o) return;
      cur.row[view] = n; this.draw(); await S.put('cut', cur);
    },
    draw() {
      const p = planOf(cur), P = rowsOf(p, view), N = P.rows.length, i = cur.row[view] || 0, round = !!P.round, fin = i >= N;
      const R = P.rows[Math.min(i, N - 1)], ws = !fin && R.ws, cap = R && R.cap;
      $('#pc-dir').classList.toggle('ws', ws); $('#pc-dir .arrow').textContent = fin ? '✓' : ws ? '→' : '←';
      $('#pc-dir .side-lbl').textContent = fin ? 'fertig' : round && !cap ? 'Runde' : ws ? 'Rückreihe' : 'Hinreihe';
      $('#pc-row').textContent = `${VN[view]}: ${fin ? 'fertig' : `${round && !cap ? 'Runde' : 'Reihe'} ${i + 1} von ${N}`}`;
      $('#pc-sub').textContent = fin ? `${R.n} Maschen` : `${R.n} Maschen nach dieser ${round && !cap ? 'Runde' : 'Reihe'}`;
      const inf = []; if (!fin) {
        // Hinreihe ← beginnt rechts im Diagramm, Rückreihe → links
        const a = ws ? R.iL : R.iR, b = ws ? R.iR : R.iL; if (a) inf.push(`am Anfang ${a} zunehmen`); if (b) inf.push(`am Ende ${b} zunehmen`);
        if (view === 'front' && i === 0) inf.unshift(`linke Schulter, ${p.n.C} Maschen neu anschlagen, rechte Schulter`);
        if (cap) inf.push(i === 0 ? `bis ans linke Ende dieser ${R.n} mittleren Maschen stricken, dann wenden` : `${R.turn} Masche${R.turn > 1 ? 'n' : ''} weiter als beim letzten Mal, dann wenden`);
        if (R.shape) inf.push(view === 'body' ? `an beiden Seiten je ${Math.abs(R.shape) / 2} ${R.shape > 0 ? 'zunehmen' : 'abnehmen'}` : `unter dem Arm ${Math.abs(R.shape)} ${R.shape > 0 ? 'zunehmen' : 'abnehmen'}`);
        if (!inf.length) inf.push(R.rib ? 'Bündchen: 1 rechts, 1 links' : 'ohne Zu- oder Abnahme');
      }
      $('#pc-info').innerHTML = fin ? '🎉 Dieses Teil ist fertig.' : inf.join(' · ') + (ws ? '<br><small>Rückreihe: Die Zeichen der aktuellen Reihe sind schon umgerechnet.</small>' : '');
      const cv = $('#pc-cv'), box = cv.parentElement, all = P.rows; if (!N) return;
      const x0 = Math.min(...all.map(r => r.L)), x1 = Math.max(...all.map(r => r.R)), W = x1 - x0 + 1, gut = 38;
      const cs = clamp(Math.floor((box.clientWidth - gut * 2) / W), 11, 30), vis = Math.max(8, Math.floor(Math.max(260, window.innerHeight - 330) / cs)), lo = Math.max(0, Math.min(i - Math.floor(vis * .3), N - vis)), hi = Math.min(N - 1, lo + vis - 1);
      const d = Math.min(DPR(), 2), w = W * cs + gut * 2, h = (hi - lo + 1) * cs + 8; cv.width = w * d; cv.height = h * d; cv.style.width = w + 'px'; cv.style.height = h + 'px';
      if (w > box.clientWidth) box.scrollLeft = gut + ((R.L + R.R + 1) / 2 - x0) * cs - box.clientWidth / 2;
      const ctx = cv.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, w, h);
      for (let r = lo; r <= hi; r++) {
        const q = all[r], y = (hi - r) * cs + 4, act = r === i, spans = [];
        for (let x = q.L; x <= q.R; x++) {
          const c = symAt(p, view, P.start + r, x, q), X = gut + (x - x0) * cs, isInc = x < q.L + (q.iL || 0) || x > q.R - (q.iR || 0), bg = isInc ? '#ffd9c9' : c.col || '#ffffff';
          ctx.fillStyle = bg; ctx.fillRect(X, y, cs, cs);
          if (c.span) spans.push([X, y, c.span, bg]); else if (c.s !== 'cov') drawGlyph(ctx, act && ws ? SYM[c.s].ws : c.s, X, y, cs, inkFor(bg));
          ctx.strokeStyle = 'rgba(45,38,32,.2)'; ctx.lineWidth = 1; ctx.strokeRect(X + .5, y + .5, cs - 1, cs - 1);
        }
        for (const [X, Y, sp, bg] of spans) drawSpan(ctx, X, Y, cs, sp, bg, inkFor(bg), true);
        if (!act) { ctx.fillStyle = r < i ? 'rgba(246,241,234,.8)' : 'rgba(246,241,234,.45)'; ctx.fillRect(gut, y, W * cs, cs); }
        else { ctx.strokeStyle = '#e4572e'; ctx.lineWidth = 3; ctx.strokeRect(gut + (q.L - x0) * cs, y, q.n * cs, cs); }
        ctx.fillStyle = act ? '#e4572e' : '#8a7d70'; ctx.font = `${act ? 'bold ' : ''}12px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(r + 1, gut / 2, y + cs / 2); ctx.fillText(q.n, w - gut / 2, y + cs / 2);
      }
    },
  };

  /* ---------- Schneiderpuppe ---------- */
  const ASM = [['back', 'Rücken', []], ['right', 'Rechte Schulter', ['back']], ['left', 'Linke Schulter', ['back']], ['front', 'Passe', ['right', 'left']], ['body', 'Körper', ['front', 'back']], ['sleeveL', 'Linker Ärmel', ['body']], ['sleeveR', 'Rechter Ärmel', ['body']], ['neck', 'Halsbündchen', ['front']]];
  // Vorderansicht: getragene rechte Seite links im Bild. Maße in cm, Mitte = 0, Schulterpunkt-Höhe = 0.
  function doll(f, inner = '', box = '-75 -42 150 125') {
    const ok = f && !missing(f).length, b = ok ? f.bust / 2 * .9 : 40, sh = ok ? f.shoulder : 37, nk = ok ? f.neck / Math.PI * 1.02 : 11, ah = ok ? f.armhole : 19, ua = ok ? f.upperArm / Math.PI * 1.1 : 10, wr = ok ? f.wrist / Math.PI * 1.15 : 6, bl = ok ? f.body : 36, al = ok ? f.arm : 44;
    const s = sh / 2, ax = b / 2, t = .52, dx = Math.sin(t), dy = Math.cos(t), sx = s - 1;
    const arm = k => { const X = v => k * v, a = [sx + ua * .25, ah * .25], e = [a[0] + dx * (al + ah * .7), a[1] + dy * (al + ah * .7)]; return `<path d="M${X(sx)} 0 Q${X(sx + ua * .5)} 1 ${X(a[0] + ua * .55)} ${a[1] + 3} L${X(e[0] + wr / 2 * dy)} ${e[1] - wr / 2 * dx} L${X(e[0] - wr / 2 * dy)} ${e[1] + wr / 2 * dx} L${X(ax)} ${ah + 1} Z"/><circle cx="${X(e[0] + dx * 4)}" cy="${e[1] + dy * 4}" r="${wr * .55}"/>`; };
    return `<svg class="ct-doll" viewBox="${box}" role="img" aria-label="Schneiderpuppe"><g fill="${ok ? '#e8d3c0' : '#eee6dc'}" stroke="#b79f89" stroke-width=".5" ${ok ? '' : 'stroke-dasharray="2 2"'}>${arm(1)}${arm(-1)}<ellipse cx="0" cy="-24" rx="9.5" ry="12.5"/><path d="M${-nk / 2} -14 L${-nk / 2} -5 Q${-nk / 2 - 2} -3 ${-s} 0 Q${-ax - 1} ${ah * .6} ${-ax} ${ah} L${-ax * .9} ${ah + bl * .5} L${-ax * 1.02} ${ah + bl + 6} L${ax * 1.02} ${ah + bl + 6} L${ax * .9} ${ah + bl * .5} L${ax} ${ah} Q${ax + 1} ${ah * .6} ${s} 0 Q${nk / 2 + 2} -3 ${nk / 2} -5 L${nk / 2} -14 Z"/></g>${inner}</svg>`;
  }
  function garment(p, f, on, c, backView) {
    const d = values(c), cw = p.cm[0].ist / 2, n = p.n, s = p.s, q = p.q, dr = n.slope / q / 2, ad = (n.back + n.slope / 2) / q, nw = n.Nn / s / 2, xs = n.Ns / s / 2, xc = cw / 2, bl = (n.bodyR + n.ribB) / q, hw = n.hem / s / 4, fn = n.f / q;
    const t = .52, dx = Math.sin(t), dy = Math.cos(t), aw = n.Na / s / 2, ww = n.Nw / s / 2, al = (n.armR + n.ribS) / q, nb = n.C / s / 2;
    const tileOf = (z, id) => { const F = c.fit[z]; if (!F) return c.color; const cv = document.createElement('canvas'), k = 8; cv.width = F.pat.w * k; cv.height = F.pat.h * k; const x = cv.getContext('2d'); for (let r = 0; r < F.pat.h; r++) for (let i = 0; i < F.pat.w; i++) { const sy = F.pat.sym[r][i], col = F.pat.col[r][i]; x.fillStyle = col >= 0 ? F.pat.palette[col] : c.color; x.fillRect(i * k, (F.pat.h - 1 - r) * k, k, k); if (col < 0 && (sy === 'p' || sy === 'cable' || sy === 'cov')) { x.fillStyle = sy === 'p' ? 'rgba(45,38,32,.16)' : 'rgba(255,255,255,.32)'; x.fillRect(i * k, (F.pat.h - 1 - r) * k, k, k); } } defs.push(`<pattern id="${id}" patternUnits="userSpaceOnUse" width="${F.pat.w / s}" height="${F.pat.h / q}" x="${-F.pat.w / s / 2}"><image href="${cv.toDataURL()}" width="${F.pat.w / s}" height="${F.pat.h / q}" preserveAspectRatio="none"/></pattern>`); return `url(#${id})`; };
    const defs = [], fb = tileOf('body', 'ctp-b'), fs = tileOf('sleeve', 'ctp-s'), out = [];
    const add = (k, path, fill) => { const w = on[k]; out.push(`<path data-piece="${k}" d="${path}" fill="${w ? fill : 'none'}" stroke="${w ? '#6b4a38' : '#2d6a8a'}" stroke-width="${w ? .45 : .5}" ${w ? '' : 'stroke-dasharray="1.6 1.4" opacity=".55"'}/>`); };
    const sleeve = (k, g) => { const a = [xs - .5, 0], o = [xs + aw * .62, ad * .28], e = [o[0] + dx * (al + ad * .55), o[1] + dy * (al + ad * .55)], i = [e[0] - ww * dy, e[1] + ww * dx]; add(k, `M${g * a[0]} ${a[1]} Q${g * (xs + aw * .4)} .5 ${g * o[0]} ${o[1]} L${g * e[0]} ${e[1]} L${g * i[0]} ${i[1]} L${g * xc} ${ad} Q${g * xs} ${ad * .7} ${g * a[0]} ${a[1]} Z`, fs); };
    sleeve('sleeveR', backView ? 1 : -1); sleeve('sleeveL', backView ? -1 : 1);
    add('back', `M${-nw} ${-dr} L${nw} ${-dr} L${xs} 0 Q${xs} ${ad * .7} ${xc} ${ad} L${-xc} ${ad} Q${-xs} ${ad * .7} ${-xs} 0 Z`, fb);
    if (!backView) {
      if (on.back) out.push(`<path d="M${-nw} ${-dr} L${nw} ${-dr} L${xs} 0 L${xs} ${fn} L${-xs} ${fn} L${-xs} 0 Z" fill="rgba(45,38,32,.22)" pointer-events="none"/>`);
      add('right', `M${-nw} ${-dr} L${-xs} 0 L${-xs} ${fn - dr} L${-nb} ${fn - dr} Q${-nw} ${fn - dr} ${-nw} ${-dr} Z`, fb); add('left', `M${nw} ${-dr} L${xs} 0 L${xs} ${fn - dr} L${nb} ${fn - dr} Q${nw} ${fn - dr} ${nw} ${-dr} Z`, fb);
      add('front', `M${-xs} ${fn - dr} L${xs} ${fn - dr} Q${xs} ${ad * .7} ${xc} ${ad} L${-xc} ${ad} Q${-xs} ${ad * .7} ${-xs} ${fn - dr} Z`, fb);
      add('neck', `M${-nw} ${-dr} Q${-nw} ${fn - dr} ${-nb} ${fn - dr} L${nb} ${fn - dr} Q${nw} ${fn - dr} ${nw} ${-dr} L${nw - 2} ${-dr} Q${nw - 2} ${fn - dr - 2} ${nb} ${fn - dr - 2} L${-nb} ${fn - dr - 2} Q${-nw + 2} ${fn - dr - 2} ${-nw + 2} ${-dr} Z`, c.color);
    } else add('neck', `M${-nw} ${-dr} L${nw} ${-dr} L${nw - 1} ${-dr - d.ribNeck * .7} L${-nw + 1} ${-dr - d.ribNeck * .7} Z`, c.color);
    add('body', `M${-xc} ${ad} L${xc} ${ad} L${hw} ${ad + bl} L${-hw} ${ad + bl} Z`, fb);
    return `<defs>${defs.join('')}</defs>${out.join('')}`;
  }
  // Naht prüfen: an den wirklich gerechneten Reihen, nicht an den Textangaben
  function seamOk(p, k) {
    const n = p.n, P = p.pieces, end = a => a.length ? a[a.length - 1].n : 0, first = (a, x) => a.length ? a[0].n - a[0].iL - a[0].iR === x : true;
    const slope = P.back.rows.slice(0, n.slope).reduce((a, r) => a + r.iL, 0);
    if (k === 'right' || k === 'left') return first(P[k].rows, n.sh) && slope === n.sh;
    if (k === 'front') return first(P.front.rows, end(P.right.rows) + n.C + end(P.left.rows)) && P.right.rows.length === P.left.rows.length;
    if (k === 'body') return end(P.back.rows) + (end(P.front.rows) || n.Ns) + 2 * n.Un === n.N && P.back.rows.length === P.right.rows.length + P.front.rows.length;
    if (k === 'sleeveL' || k === 'sleeveR') return n.edge + n.Un === n.Na && (!n.capRows || P.sleeve.rows[n.capRows - 1].n === n.edge);
    return true;
  }
  let backView = false, tryFig = null;
  function renderPuppe(el, p) {
    const c = cur, f = fig(tryFig) || fig(c.figId), n = p.n, left = ASM.filter(a => !c.asm[a[0]]);
    const seams = { right: `${n.sh} Maschen an die rechte Schulterschräge`, left: `${n.sh} Maschen an die linke Schulterschräge`, front: `${n.sh + n.e} + ${n.C} + ${n.sh + n.e} = ${n.Ns}`, body: `${n.Be} + ${n.Un} + ${n.Be} + ${n.Un} = ${n.N}`, sleeveL: `${n.edge} + ${n.Un} = ${n.Na}`, sleeveR: `${n.edge} + ${n.Un} = ${n.Na}`, neck: `${n.neckPick} Maschen` };
    const fits = f && !missing(f).length ? [['Brust', p.cm[0].ist - f.bust], ['Oberarm', n.Na / p.s - f.upperArm], ['Handgelenk', n.Nw / p.s - f.wrist], ['Schulter', n.Ns / p.s - f.shoulder], ['Körperlänge', (n.bodyR + n.ribB) / p.q - f.body], ['Armlänge', (n.armR + n.ribS) / p.q - f.arm]] : [];
    const w = Math.max(75, p.cm[0].ist / 4 + 55), box = `${-w} -42 ${2 * w} ${Math.max(125, 55 + (n.back + n.slope / 2) / p.q + (n.bodyR + n.ribB) / p.q + 12)}`;
    el.innerHTML = `<div class="ct-two"><div class="sec" id="pp-drop">${doll(f, garment(p, f, c.asm, c, backView), box)}<div class="row-btns"><button class="btn" id="pp-bv">${backView ? 'Von vorne' : 'Von hinten'}</button></div></div>
      <div><div class="sec"><h3>Zusammensetzen</h3><p class="hint">Teil antippen oder auf die Puppe ziehen. Die App prüft, ob die Maschen zusammenpassen.</p><div class="ct-tray">${left.map(([k, nm]) => `<button class="btn" data-p="${k}">${nm}</button>`).join('') || '<b>Alles zusammengesetzt 🎉</b>'}</div>
      ${ASM.filter(a => c.asm[a[0]]).map(([k, nm]) => `<div class="ct-row"><span>✓ <b>${nm}</b> <small>${seams[k] || `${n.Be} Maschen`}</small></span><button class="btn ghost" data-u="${k}" title="Wieder abnehmen">✕</button></div>`).join('')}
      <div class="row-btns"><button class="btn" id="pp-all">Ganzen Pulli anziehen</button><button class="btn" id="pp-none">Ausziehen</button></div></div>
      <div class="sec"><h3>Anprobe</h3><label class="ct-row"><span>Anziehen an</span><select id="pp-f">${S.data.fig.map(x => `<option value="${x.id}" ${f && x.id === f.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>${fits.length ? tbl(fits.map(([a, v]) => `<tr><td>${a}</td><td><b>${v >= 0 ? '+' : '−'}${de(Math.abs(v))} cm</b></td><td>${/länge/i.test(a) ? (Math.abs(v) < 2 ? 'passt' : v > 0 ? 'länger' : 'kürzer') : v < -2 ? 'spannt' : v < 1 ? 'anliegend' : v < 14 ? 'bequem' : 'weit'}</td></tr>`)) : '<p class="hint">Bei dieser Figur fehlen noch Maße.</p>'}</div></div></div>`;
    el.querySelector('#pp-bv').onclick = () => { backView = !backView; render(); };
    el.querySelector('#pp-f').onchange = e => { tryFig = e.target.value; render(); };
    const set = async o => { c.asm = o; await S.put('cut', c); render(); };
    const attach = k => { const a = ASM.find(x => x[0] === k), need = a[2].filter(x => !c.asm[x]); if (need.length) { toast(`Erst anlegen: ${need.map(x => ASM.find(y => y[0] === x)[1]).join(' und ')}`, 3000); return; } if (!seamOk(p, k)) { toast(`${a[1]}: Die Maschen passen nicht zusammen`, 4000); return; } set({ ...c.asm, [k]: true }).then(() => toast(seams[k] ? `${a[1]} passt: ${seams[k]}` : `${a[1]} angelegt`, 2600)); };
    el.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { const o = { ...c.asm }, drop = k => { delete o[k]; ASM.filter(a => a[2].includes(k) && o[a[0]]).forEach(a => drop(a[0])); }; drop(b.dataset.u); set(o); });
    el.querySelector('#pp-all').onclick = () => set(Object.fromEntries(ASM.map(a => [a[0], true])));
    el.querySelector('#pp-none').onclick = () => set({});
    el.querySelectorAll('[data-p]').forEach(b => {
      let st = null, ghost = null;
      b.onpointerdown = e => { st = { x: e.clientX, y: e.clientY }; b.setPointerCapture(e.pointerId); };
      b.onpointermove = e => { if (!st) return; if (!ghost && Math.hypot(e.clientX - st.x, e.clientY - st.y) > 8) { ghost = b.cloneNode(true); ghost.className = 'btn ct-ghost'; document.body.append(ghost); } if (ghost) { ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px'; } };
      const end = e => { if (!st) return; const g = ghost; st = null; ghost = null; if (g) g.remove(); if (e.type === 'pointercancel') return; if (!g) { attach(b.dataset.p); return; } const r = $('#pp-drop').getBoundingClientRect(); if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) attach(b.dataset.p); };
      b.onpointerup = end; b.onpointercancel = end;
    });
  }

  /* ---------- Einstieg ---------- */
  async function enter() {
    try { if (!S.db) { await S.open(); await S.load(); } render(); }
    catch (e) { body().innerHTML = `<div class="ct-err">Speicher nicht verfügbar: ${esc(e && e.message)}</div>`; }
  }
  $('#cut-back').onclick = () => { Wake.off(); if (view) { view = null; render(); } else if (cur) { cur = null; tryFig = null; render(); } else show('list'); };
  $('#btn-cut').onclick = () => { show('cut'); enter(); };
  window.addEventListener('resize', () => { if (screenNow === 'cut' && view && $('#pc-cv')) Piece.draw(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && screenNow === 'cut' && view) Wake.on(); });
  document.addEventListener('keydown', e => { if (screenNow !== 'cut' || !view || document.querySelector('.sheet-bg')) return; if (e.key === 'ArrowUp') { e.preventDefault(); Piece.go(1); } if (e.key === 'ArrowDown') { e.preventDefault(); Piece.go(-1); } });
  window.Schnitt = { S, planOf, seamOk, symAt, usable, lessons, get cur() { return cur; }, get view() { return view; }, nav(c, t, v) { cur = c; ctab = t || 'design'; view = v || null; render(); } };
})();
