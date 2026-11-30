'use strict';
/* Garne: Bibliothek mit eigenen Maschenproben. Alles trägt die Strickerin selbst ein.
   Speicher „reihenweise-schnitt“ bleibt unverändert bestehen (dort liegen auch frühere Daten);
   hier wird nur „garn“ geschrieben und „guide“ einmalig gelesen. */
const Garn = {
  db: null, list: [],
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('reihenweise-schnitt', 2);
      r.onupgradeneeded = () => ['fig', 'garn', 'cut', 'guide'].forEach(n => { if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: 'id' }); });
      r.onsuccess = () => { this.db = r.result; this.db.onversionchange = () => { this.db.close(); this.db = null; }; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  req(mode, fn, st = 'garn') {
    return new Promise((res, rej) => {
      if (!this.db) { rej(new Error('Speicher nicht bereit – bitte App neu öffnen')); return; }
      const t = this.db.transaction(st, mode), q = fn(t.objectStore(st));
      t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => rej(t.error);
    });
  },
  all(st) { return this.req('readonly', o => o.getAll(), st); },
  async load() { await this.open(); this.list = await this.all('garn'); this.list.forEach(g => { if (!Array.isArray(g.proben)) g.proben = []; }); },
  async put(g) { await this.req('readwrite', o => o.put(g)); },
  async del(g) { await this.req('readwrite', o => o.delete(g.id)); this.list = this.list.filter(x => x !== g); },

  de: v => String(Math.round(v * 10) / 10).replace('.', ','),
  num: v => parseFloat(String(v).replace(',', '.')),
  snap(g, p) { return { id: p.id, name: g.name, group: g.group || '', m: p.m, r: p.r, nadel: p.nadel || '', pn: p.name || '' }; },
  probes() { return this.list.flatMap(g => g.proben.map(p => this.snap(g, p))); },
  // Maschenprobe zu einem gespeicherten Stand; gibt es sie nicht mehr, gilt der Stand selbst
  now(s) { return s ? this.probes().find(p => p.id === s.id) || s : null; },
  label(p) { return `${p.name}${p.group ? ` (${p.group})` : ''} · ${this.de(p.m)} M × ${this.de(p.r)} R${p.nadel ? ` · Nadel ${p.nadel}` : ''}${p.pn ? ` · ${p.pn}` : ''}`; },
  options(sel, none) {
    const ps = this.probes(); if (sel && !ps.some(p => p.id === sel.id)) ps.push(sel);
    return `<option value="">${none}</option>` + ps.map(p => `<option value="${esc(p.id)}" ${sel && sel.id === p.id ? 'selected' : ''}>${esc(this.label(p))}</option>`).join('');
  },
  pick(id, old) { return this.probes().find(p => p.id === id) || (old && old.id === id ? old : null); },

  render() {
    const el = $('#garn-body');
    this.list.sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }));
    el.innerHTML = `${this.list.map(g => `<div class="sec gn-card" data-id="${esc(g.id)}"><h3>${esc(g.name)}${g.group ? ` <span class="gn-badge">Gruppe ${esc(g.group)}</span>` : ''}</h3>
      ${g.proben.map(p => `<p>${this.de(p.m)} Maschen × ${this.de(p.r)} Reihen${p.nadel ? ` · Nadel ${esc(p.nadel)}` : ''}${p.name ? ` · ${esc(p.name)}` : ''}</p>`).join('') || '<p class="hint">Noch keine Maschenprobe</p>'}
      <div class="row-btns"><button class="btn" data-a="edit">Bearbeiten</button><button class="btn ghost" data-a="del">Löschen</button></div></div>`).join('') || '<div class="empty">Noch kein Garn. Trag hier deine Garne mit deiner Maschenprobe ein.</div>'}
      ${this.probes().length > 1 ? `<div class="sec"><h3>Schnell umrechnen</h3>
        <label class="gn-row"><span>von</span><select id="gc-a">${this.options(null, 'Garn wählen')}</select></label>
        <label class="gn-row"><span>nach</span><select id="gc-b">${this.options(null, 'Garn wählen')}</select></label>
        <label class="gn-row"><span>Maschen</span><input id="gc-m" type="number" min="1" inputmode="numeric"><b id="gc-mo"></b></label>
        <label class="gn-row"><span>Reihen</span><input id="gc-r" type="number" min="1" inputmode="numeric"><b id="gc-ro"></b></label></div>` : ''}`;
    el.querySelectorAll('[data-id]').forEach(card => {
      const g = this.list.find(x => x.id === card.dataset.id);
      card.querySelector('[data-a=edit]').onclick = () => this.dialog(g);
      card.querySelector('[data-a=del]').onclick = async () => {
        const used = this.usedBy(g);
        if (!await ask(`Garn „${g.name}“ löschen?`, { text: used.length ? `Es wird benutzt in: ${used.join(', ')}. Dort bleiben die Zahlen, wie sie sind.` : 'Das kann nicht rückgängig gemacht werden.', ok: 'Löschen', danger: true })) return;
        try { await this.del(g); } catch (e) { toast('Löschen fehlgeschlagen: ' + e.message, 4000); }
        this.render();
      };
    });
    const q = s => el.querySelector(s);
    if (q('#gc-a')) {
      const calc = () => {
        const a = this.pick(q('#gc-a').value), b = this.pick(q('#gc-b').value);
        for (const [i, o, k] of [['#gc-m', '#gc-mo', 'M'], ['#gc-r', '#gc-ro', 'R']]) { const n = parseInt(q(i).value); q(o).textContent = a && b && n > 0 ? `→ ${GarnCore.num(n, k, a, b)}` : ''; }
      };
      ['#gc-a', '#gc-b', '#gc-m', '#gc-r'].forEach(s => { q(s).oninput = calc; q(s).onchange = calc; });
    }
  },
  usedBy(g) { const ids = new Set(g.proben.map(p => p.id)); return projects.filter(pr => pr.yarn && ((pr.yarn.a && ids.has(pr.yarn.a.id)) || (pr.yarn.b && ids.has(pr.yarn.b.id)))).map(p => p.name); },
  dialog(g, onDone) {
    const list = g && g.proben.length ? JSON.parse(JSON.stringify(g.proben)) : [{ id: uid(), m: '', r: '', nadel: '', name: '' }];
    const s = sheet(`<h3>${g ? 'Garn bearbeiten' : 'Neues Garn'}</h3>
      <label><span>Name</span><input type="text" id="g-n" value="${g ? esc(g.name) : ''}"></label>
      <label><span>Garngruppe</span><input type="text" id="g-g" maxlength="12" placeholder="z. B. A" value="${g ? esc(g.group || '') : ''}"></label>
      <h4>Deine Maschenprobe auf 10 × 10 cm</h4><div id="g-l"></div><button class="btn ghost" id="g-add">+ weitere Maschenprobe (andere Nadel)</button>
      <div class="row-btns"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="g-ok">Speichern</button></div>`);
    const q = x => s.root.querySelector(x), el = q('#g-l');
    const read = () => el.querySelectorAll('[data-i]').forEach(d => d.querySelectorAll('input').forEach(i => list[+d.dataset.i][i.dataset.k] = i.value.trim()));
    const draw = () => {
      el.innerHTML = list.map((p, i) => `<div class="gn-probe" data-i="${i}">
        <label><small>Maschen</small><input data-k="m" inputmode="decimal" value="${esc(String(p.m).replace('.', ','))}"></label>
        <label><small>Reihen</small><input data-k="r" inputmode="decimal" value="${esc(String(p.r).replace('.', ','))}"></label>
        <label><small>Nadel</small><input data-k="nadel" value="${esc(p.nadel || '')}"></label>
        <label class="wide"><small>Notiz</small><input data-k="name" value="${esc(p.name || '')}"></label>
        ${list.length > 1 ? `<button class="btn ghost icon" data-x="${i}" title="Entfernen">✕</button>` : ''}</div>`).join('');
      el.querySelectorAll('[data-x]').forEach(b => b.onclick = () => { read(); list.splice(+b.dataset.x, 1); draw(); });
    };
    draw();
    q('#g-add').onclick = () => { read(); list.push({ id: uid(), m: '', r: '', nadel: '', name: '' }); draw(); };
    q('#g-ok').onclick = async () => {
      read();
      const name = q('#g-n').value.trim(); if (!name) { toast('Bitte einen Namen eingeben'); return; }
      const out = [];
      for (const p of list) { const m = this.num(p.m), r = this.num(p.r); if (!(m >= 1 && m <= 100 && r >= 1 && r <= 150)) { toast('Bitte Maschen und Reihen der Maschenprobe eintragen', 3500); return; } out.push({ ...p, m, r }); }
      const changed = g && g.proben.some(o => { const n = out.find(p => p.id === o.id); return n && (n.m !== o.m || n.r !== o.r); }), used = g ? this.usedBy(g) : [];
      if (changed && used.length && !await ask('Maschenprobe ändern?', { text: `Die umgerechneten Zahlen ändern sich in: ${used.join(', ')}`, ok: 'Ändern' })) return;
      const o = { ...(g || { id: uid() }), name, group: q('#g-g').value.trim(), proben: out };
      try { await this.put(o); } catch (e) { toast('Nicht gespeichert: ' + e.message, 5000); return; }
      if (g) Object.assign(g, o); else this.list.push(o);
      s.close(); if (onDone) onDone(g || o); else this.render();
    };
  },
};
