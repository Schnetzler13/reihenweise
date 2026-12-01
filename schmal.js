'use strict';
/* Einzelne Lektion: Maschen löschen und Muster in der Breite wiederholen */
const Schmal = {
  dialog(pr) {
    const W = Basis.width(pr);
    const s = sheet(`<h3>Maschen löschen</h3><p class="hint">Nur in dieser Lektion. Für alle Lektionen zusammen nimm „Ganzer Pulli“.</p>
      <label><span>Anzahl Maschen</span><input type="number" id="sm-n" min="1" max="${W - 1}" value="1" inputmode="numeric"></label>
      <label><span>Wo</span><select id="sm-w"><option value="L">links</option><option value="R">rechts</option><option value="B">links und rechts je so viele</option><option value="M">in der Mitte</option><option value="A">ab Masche …</option></select></label>
      <label id="sm-l" hidden><span>ab Masche (von links)</span><input type="number" id="sm-a" min="1" max="${W}" value="1" inputmode="numeric"></label><p class="fm-err" id="sm-e" hidden></p>
      <div class="row-btns"><button class="btn" data-close>Abbrechen</button><button class="btn danger-fill" data-ok>Löschen</button></div>`), q = x => s.root.querySelector(x);
    q('#sm-w').onchange = () => { q('#sm-l').hidden = q('#sm-w').value !== 'A'; };
    q('[data-ok]').onclick = () => {
      const n = parseInt(q('#sm-n').value), w = q('#sm-w').value, a = parseInt(q('#sm-a').value) - 1, bad = t => { q('#sm-e').hidden = false; q('#sm-e').textContent = t; };
      if (!(n >= 1) || n * (w === 'B' ? 2 : 1) >= W) return bad(`Bitte eine Zahl eintragen. Es gibt ${W} Maschen.`);
      if (w === 'A' && !(a >= 0 && a + n <= W)) return bad(`Ab dort gibt es keine ${n} Maschen mehr.`);
      const cuts = { L: [[0, n]], R: [[W - n, n]], B: [[W - n, n], [0, n]], M: [[Math.floor((W - n) / 2), n]], A: [[a, n]] }[w];
      s.close(); this.apply(pr, cuts); toast(`${n * cuts.length} M gelöscht`);
    };
  },
  // Bereiche [Platz, Anzahl] von rechts nach links löschen
  apply(pr, cuts) {
    const root = rootOf(pr), old = [...pr.layout], keep = { edits: pr.edits, form: pr.form && { ...pr.form }, place: pr.place, und: pr.und, undKey: pr.undKey, pre: JSON.parse(JSON.stringify(pr.pre || [])) };
    for (const [p, n] of cuts) {
      invalidateMasks(pr); const s = layItems(pr).shape, node = { X: pr, W: Basis.width(pr) }, f = pr.form && pr.form.on && s.on ? pr.form : null;
      if (f) {   // gelöscht wird nur, was zur Form gehört, damit die Maschenzahl stimmt
        let a = Infinity, b = -Infinity; for (let d = 0; d <= s.rows + 1; d++) { a = Math.min(a, s.lo(d) - s.eL); b = Math.max(b, s.hi(d) - s.eL); }
        const hid = n - Math.max(0, Math.min(p + n, b) - Math.max(p, a)); if (hid) f.start = +f.start + hid; if (p < a && f.at != null) f.at -= Math.min(n, a - p);
      }
      Pulli.cut(node, p, -n);
    }
    void root; invalidateMasks(pr); const err = knitLayout(pr, 4).shape.err;
    if (err) { Object.assign(pr, { layout: old, edits: keep.edits, form: keep.form, place: keep.place, pre: keep.pre }); if (keep.und) Object.assign(pr, { und: keep.und, undKey: keep.undKey }); invalidateMasks(pr); toast(err, 4000); } else Schieben.push(pr, old);
    Proj.sel = -1; pr.vk = null; saveNow(); Proj.render();
  },
  // ein eingesetztes Muster breiter oder schmaler: es wiederholt sich von selbst
  width(pr, i) {
    const it = pr.layout[i], p = patById(pr, it.pid); if (!p) return;
    const s = sheet(`<h3>${esc(p.name)}: Breite</h3><p class="hint">Das Muster ist ${p.w} M breit. Ist die Breite größer, wiederholt es sich von selbst.</p>
      <label><span>Breite in Maschen</span><input type="number" id="sw-n" min="1" max="600" value="${it.tn || p.w}" inputmode="numeric"></label>
      <label><span>beginnt mit Mustermasche</span><input type="number" id="sw-f" min="1" max="${p.w}" value="${it.tf || 1}" inputmode="numeric"></label>
      <div class="row-btns"><button class="btn" data-mid>Muster in die Mitte</button></div><p class="hint" id="sw-h"></p>
      <div class="row-btns"><button class="btn" data-close>Abbrechen</button><button class="btn primary" data-ok>Speichern</button></div>`), q = x => s.root.querySelector(x), n = () => clamp(parseInt(q('#sw-n').value) || p.w, 1, 600);
    const say = () => { const r = n() % p.w; q('#sw-h').textContent = r ? `${Math.floor(n() / p.w)} Rapporte, ${r} M bleiben übrig und werden angeschnitten.` : `${n() / p.w} Rapporte, geht genau auf.`; };
    q('#sw-n').oninput = say; say(); q('[data-mid]').onclick = () => { q('#sw-f').value = PulliCore.mod(-Math.floor((n() - p.w) / 2), p.w) + 1; };
    q('[data-ok]').onclick = () => { const w = n(), f = clamp(parseInt(q('#sw-f').value) || 1, 1, p.w), x = { ...it }; delete x.e; delete x.tn; delete x.tf; if (w !== p.w || f !== 1) Object.assign(x, { tn: w, tf: f }); const old = [...pr.layout]; pr.layout = pr.layout.map((q0, k) => (k === i ? x : q0)); Schieben.push(pr, old); pr.vk = null; invalidateMasks(pr); s.close(); saveNow(); Proj.render(); };
  },
};
