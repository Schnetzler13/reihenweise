'use strict';
/* Mehrere Teile zusammenfügen (z. B. rechtes Vorderteil + 12 neue Maschen + linkes Vorderteil).
   sh = von Hand verschoben (Maschen, + nach rechts)
   l.cont.join = { blocks: [{ t: 'part'|'new', src, n, from, row, name, sh }], ws: ''|'H'|'R', sig, lay, w, ends }
   src = 'les:<id>' Lektion · 'pat:<id>' Muster dieser Lektion · '*k' / '*p' rechts / links
   n, from, row leer = automatisch. Reihenfolge der Blöcke: von links nach rechts in der Strickschrift.
   Daraus entsteht eine normale Anordnung; Elemente heißen j<Block>_<Nr>. */
const Join = {
  src(l, b) {
    if (b.src === '*k' || b.src === '*p') return { plain: b.src[1] };
    const id = b.src.slice(4);
    if (b.src.startsWith('les:')) { const X = Basis.find(l, id); return X && X.layout.length ? { X } : {}; }
    const p = patById(l, id); return p ? { p } : {};
  },
  nameOf(l, b) { const s = this.src(l, b); return s.X ? s.X.name : b.name || (b.t === 'part' ? 'Teil' : 'neue Maschen'); },
  num: v => { const n = parseInt(v); return Number.isFinite(n) && n > 0 ? n : 0; },
  // alle Maschen der Lektion X vor Reihe i, von links nach rechts
  cols(X, i) {
    const k = Math.max(0, i), lay = knitLayout(X, k + 4), list = [];
    for (const sg of lay.segs) for (let c = sg.m.L[k]; c < sg.p.w - sg.m.R[k]; c++) if (lay.vis(k, sg.x0 + c)) list.push({ sg, c, gc: sg.x0 + c });
    return { lay, list };
  },
  first(l) { return l.cont.join.blocks.find(b => b.t === 'part') || null; },
  // Reihe, mit der ein Block weitergeht (Index in seiner Lektion bzw. Musterreihe ab 0)
  next(l, b) {
    const s = this.src(l, b), row = this.num(b.row);
    if (b.t === 'part') return s.X ? (row ? Math.max(0, FormCore.index(s.X.pre, row)) : Basis.end(s.X)) + 1 : row;
    if (!s.X) return row ? row - 1 : 0;
    if (row) return Math.max(0, FormCore.index(s.X.pre, row));
    // „weiter wie in Lektion X“: dieselbe Musterreihe wie das erste Teil
    const f = this.first(l), fs = f && this.src(l, f), n = f ? this.next(l, f) : 0, base = x => (x && x.cont && x.cont.base) || 0;
    return Math.max(0, n + base(fs && fs.X) - base(s.X));
  },
  // ein Block fertig gerechnet: Stücke mit Muster, Breite und Startversatz
  block(l, b) {
    const s = this.src(l, b), from = this.num(b.from), out = { items: [], w: 0, avail: 0, from: from || 1, err: '', s, next: 0 };
    if (!s.X && !s.p && !s.plain) { out.err = b.t === 'part' ? 'Bitte auswählen, welches Teil das ist.' : 'Bitte ein Muster auswählen.'; return out; }
    const i = out.next = this.next(l, b); let n = this.num(b.n);
    if (!s.X && !n) { out.err = 'Bitte die Maschen eintragen.'; return out; }
    if (n > 1000) { out.err = 'Das sind mehr als 1000 Maschen.'; return out; }
    if (s.plain) { out.items.push({ kind: 'plain', n, s: s.plain, w: n }); out.w = n; return out; }
    if (s.p) {
      const per = Object.keys(s.p.cab || {}).length ? s.p.w : FormCore.period(s.p), c = TeileCore.tile(per, n, out.from), whole = n === s.p.w && out.from === 1;
      out.avail = s.p.w; out.w = n;
      out.items.push({ kind: 'pat', p: whole ? s.p : TeileCore.crop(s.p, c, `${s.p.name} (${n} M)`), own: whole, off: -i, w: n });
      if (n % per) out.warn = `„${s.p.name}“ wiederholt sich alle ${per} Maschen und geht in ${n} nicht ganz auf.`;
      return out;
    }
    const { lay, list } = this.cols(s.X, i); out.avail = list.length; out.lay = lay;
    if (!list.length) { out.err = 'Dieses Teil hat keine Maschen.'; return out; }
    if (!n) n = b.t === 'part' ? list.length - out.from + 1 : Math.min(12, list.length);
    if (!from && b.t === 'new') out.from = Math.floor((list.length - n) / 2) + 1;
    if (out.from < 1 || out.from + n - 1 > list.length || n < 1) { out.err = `Hier gibt es nur ${list.length} Maschen.`; return out; }
    const take = list.slice(out.from - 1, out.from - 1 + n); out.gc = take[0].gc; out.w = n;
    for (let a = 0; a < take.length;) {
      let z = a + 1; while (z < take.length && take[z].sg === take[a].sg) z++;
      const g = take.slice(a, z), sg = g[0].sg, cols = g.map(x => x.c);
      if (sg.plain) out.items.push({ kind: 'plain', n: cols.length, s: sg.it.s, w: cols.length });
      else {
        const whole = !sg.ext && cols.length === sg.p.w && cols[0] === 0;
        out.items.push({ kind: 'pat', p: whole ? sg.p : TeileCore.crop(sg.p, cols, sg.p.name + ' (Teil)'), off: sg.off - i, w: cols.length });
      }
      a = z;
    }
    return out;
  },
  plan(l) {
    const bs = l.cont.join.blocks.map(b => this.block(l, b)), err = bs.some(b => b.err) || !bs.length;
    return { bs, err, w: bs.reduce((a, b) => a + b.w, 0), sig: TeileCore.hash(JSON.stringify(bs.map(b => b.items.map(it => it.kind === 'plain' ? [it.n, it.s] : [TeileCore.key(it.p), it.off])))) };
  },
  layKey: l => TeileCore.hash(JSON.stringify(l.layout.map(it => [it.id, it.kind, it.pid, it.n, it.s, it.off || 0]))),
  // Anordnung bauen. Was von Hand gezeichnet oder geändert wurde, bleibt in den Mustern liegen.
  make(l, pl = this.plan(l)) {
    const J = l.cont.join; if (pl.err) return false;
    const add = p => { const k = TeileCore.key(p), x = l.patterns.find(y => TeileCore.key(y) === k); if (x) return x.id; const c = JSON.parse(JSON.stringify(p)); for (const f of ['folder', 'src', 'imgOff']) delete c[f]; Object.assign(c, { id: uid(), img: null, ve: null, auto: k }); l.patterns.push(c); return c.id; };
    l.layout = pl.bs.flatMap((b, i) => b.items.map((it, k) => it.kind === 'plain' ? { kind: 'plain', n: it.n, s: it.s, id: `j${i}_${k}` } : { kind: 'pat', pid: it.own ? it.p.id : add(it.p), off: it.off || 0, id: `j${i}_${k}` }));
    l.patterns = l.patterns.filter(p => !p.auto || p.auto !== TeileCore.key(p) || patUses(l, p.id) || J.blocks.some(b => b.src === 'pat:' + p.id));
    const f = l.form, edge = [pl.bs[0], pl.bs[pl.bs.length - 1]].map(b => b.s.X && b.s.X.form && b.s.X.form.on && b.s.X.form.edgeSym !== '' ? b.s.X.form : null);
    if (f && f.on) { if (!(+f.start) || f.start === J.w) Object.assign(f, { start: pl.w, at: 0 }); }
    else if (J.w == null && edge[0] && edge[1] && edge[0].edgeSym === edge[1].edgeSym && +edge[0].edge === +edge[1].edge) l.form = { on: true, start: pl.w, at: 0, edge: edge[0].edge, edgeSym: edge[0].edgeSym, lean: edge[0].lean || '', grow: null, steps: [] };
    delete l.mir;
    delete J.rev; delete J.design; J.blocks.forEach(b => { delete b.sh; }); Object.assign(J, { sig: pl.sig, lay: this.layKey(l), w: pl.w });
    this.values(l, pl); invalidateMasks(l); l.vk = null;
    return true;
  },
  // Reihenzahl, Hin-/Rückreihe, Markierer: vom ersten Teil
  values(l, pl) {
    const J = l.cont.join, k = J.blocks.findIndex(b => b.t === 'part'), b = J.blocks[k], X = k >= 0 ? pl.bs[k].s.X : null, d = { rows: 0, k: null, ws: !!l.firstWS, end: -1 };
    if (X) {
      const e = pl.bs[k].next - 1, w = Weiter.data(X, true, e);
      Object.assign(d, { rows: w.rows, k: w.k, ws: w.ws, end: e }); if (!J.rd) l.round = X.round;
    } else if (b) { d.rows = this.num(b.row); d.ws = !l.round && d.rows % 2 === 1; }
    if (J.ws) d.ws = J.ws === 'R';
    J.blocks.forEach((b, i) => { if (pl.bs[i].s.X) b.name = pl.bs[i].s.X.name; });
    J.ends = J.blocks.map((b, i) => b.t === 'part' ? pl.bs[i].next - 1 : null);
    Object.assign(l.cont, d, { id: X ? X.id : '', name: J.blocks.filter(b => b.t === 'part').map(b => this.nameOf(l, b)).join(' + '), own: true, base: 0, n: pl.w, at: 0, sure: true });
    l.firstWS = d.ws;
  },
  endOf(l, id) { const J = l.cont.join, i = J.blocks.findIndex(b => b.src === 'les:' + id); return J.ends ? J.ends[i] : NaN; },
  // passt die Anordnung noch zu den Einstellungen?
  stale(l, pl) { return !pl.err && pl.sig !== l.cont.join.sig; },
  refresh(l) {
    for (const b of l.cont.join.blocks) { const s = this.src(l, b); if (s.X) invalidateMasks(s.X); }
    const J = l.cont.join, pl = this.plan(l), old = JSON.stringify(l.cont);
    if (pl.err) return pl;
    delete J.pos; J.wid = pl.bs.map(b => b.w);
    if (!J.design && this.stale(l, pl) && !Weiter.begun(l) && J.sig !== '' && (!J.lay || J.lay === this.layKey(l))) this.make(l, pl);
    else if (!Weiter.begun(l) && (J.sig || J.design)) this.values(l, pl);
    if (JSON.stringify(l.cont) !== old) saveSoon();
    return pl;
  },
  start(l) {
    const c = Basis.cands(l).filter(x => x.layout.length), prev = l.cont && !l.cont.join && c.find(x => x.id === l.cont.id), part = x => ({ t: 'part', src: x ? 'les:' + x.id : '*k', n: '', from: '', row: '', name: '' });
    const two = prev ? [prev, c.filter(x => x !== prev).pop()] : c.slice(-2);
    // liegen beide auf derselben Lektion, steht links zuerst, was dort links liegt
    const pos = x => { const ly = knitLayout(x, 4), u = Basis.under(x, ly)[0]; return u ? Basis.span(ly, 0)[0] + Basis.gx(x, ly, u.lay, u.end) : 0; };
    if (two.length === 2 && two.every(x => x && x.cont && !x.cont.join) && two[0].cont.id === two[1].cont.id && pos(two[0]) > pos(two[1])) two.reverse();
    l.cont = { id: '', name: '', own: true, end: -1, base: 0, rows: 0, k: null, n: 0, at: 0, ws: !!l.firstWS, sure: true, join: { blocks: [part(two[0]), { t: 'new', src: '*k', n: 12, from: '', row: '', name: '' }, part(two[1])], ws: '', sig: null, lay: '' } };
    delete l.place; if (l.form && l.form.on) l.form.at = null;
  },

  /* ---------- Oberfläche in der Lektion ---------- */
  options(l, b) {
    const o = (v, t) => `<option value="${esc(v)}" ${b.src === v ? 'selected' : ''}>${esc(t)}</option>`, group = (t, a) => a.length ? `<optgroup label="${esc(t)}">${a.join('')}</optgroup>` : '';
    const s = this.src(l, b), les = Basis.cands(l).filter(x => x.layout.length).map(x => o('les:' + x.id, x.name));
    const own = l.patterns.filter(p => !p.auto || b.src === 'pat:' + p.id).map(p => o('pat:' + p.id, p.name)), seen = new Set(l.patterns.filter(p => !p.auto).map(TeileCore.key));
    const others = Basis.all(l).filter(x => x !== l).flatMap(x => x.patterns.filter(p => { if (p.auto) return false; const k = TeileCore.key(p); if (seen.has(k)) return false; seen.add(k); return true; }).map(p => o('cp:' + x.id + ':' + p.id, `${p.name} (${x.name})`)));
    const lib = [...library].sort((x, y) => (x.folder || '').localeCompare(y.folder || '', 'de') || x.name.localeCompare(y.name, 'de', { numeric: true })).map(p => o('lib:' + p.id, (p.folder ? p.folder + ': ' : '') + p.name));
    const kp = [o('*k', 'rechts (V)'), o('*p', 'links (Ω)')], make = '<option value="new">+ Neues Muster zeichnen …</option>', lost = !s.X && !s.p && !s.plain ? '<option value="" selected>– bitte wählen –</option>' : '';
    return b.t === 'part' ? lost + group('Lektion in der App', les) + group('Schon gestrickt, nicht in der App. Muster:', [...own, ...others, ...kp]) + group('Meine Muster', lib) + make
      : lost + kp.join('') + make + group('Muster dieser Lektion', own) + group('Muster aus anderen Lektionen', others) + group('Meine Muster', lib) + group('Weiter wie in der Lektion', les);
  },
  html(l) {
    const J = l.cont.join, pl = this.refresh(l), n = J.blocks.length, f = this.first(l);
    const inp = (k, f, v, ph, t, u) => `<label>${t} <input type="number" min="1" max="5000" inputmode="numeric" data-jn="${k}" data-f="${f}" value="${esc(v || '')}" placeholder="${esc(ph)}">${u ? ' ' + u : ''}</label>`;
    const rows = J.blocks.map((b, k) => {
      const r = pl.bs[k], X = r.s.X, nx = r.next, auto = X ? rowNo(X, b.t === 'part' ? Basis.end(X) : nx) || 1 : b.t === 'part' ? '' : 1;
      return `<div class="jn-b ${b.t}"><div class="jn-h"><b>${b.t === 'new' ? 'Neue Maschen' : 'Teil'}</b><span></span><button class="btn ghost icon" data-ja="up" data-k="${k}" title="Weiter nach links" ${k ? '' : 'disabled'}>▲</button><button class="btn ghost icon" data-ja="down" data-k="${k}" title="Weiter nach rechts" ${k < n - 1 ? '' : 'disabled'}>▼</button><button class="btn ghost icon" data-ja="del" data-k="${k}" title="Entfernen">✕</button></div>
        <div class="fm-row"><label>${b.t === 'new' ? 'Muster' : 'Was'} <select data-jn="${k}" data-f="src">${this.options(l, b)}</select></label>${b.t === 'part' && !X ? `<label>Name <input type="text" class="t" data-jn="${k}" data-f="name" value="${esc(b.name || '')}" placeholder="z. B. Rechtes Vorderteil"></label>` : ''}</div>
        <div class="fm-row">${inp(k, 'n', b.n, r.w || (X ? r.avail : '–'), 'Maschen')}
        ${r.s.plain ? '' : inp(k, 'from', b.from, r.from || 1, 'ab Masche')}
        ${r.s.plain && b.t === 'new' ? '' : inp(k, 'row', b.row, auto || '–', b.t === 'part' ? X ? 'gestrickt bis Reihe' : 'gestrickt bis Musterreihe' : X ? 'beginnt wie in Reihe' : 'beginnt mit Musterreihe')}</div>
        ${r.err ? `<p class="fm-err">${esc(r.err)}</p>` : r.warn ? `<p class="fm-warn">${esc(r.warn)}</p>` : ''}</div>`;
    }).join('');
    const wait = !J.design && (this.stale(l, pl) || J.sig === ''), auto = f && pl.bs[J.blocks.indexOf(f)].s.X ? (Weiter.data(pl.bs[J.blocks.indexOf(f)].s.X, true, pl.bs[J.blocks.indexOf(f)].next - 1).ws ? 'Rückreihe' : 'Hinreihe') : '';
    return `<p class="hint">Die Teile liegen von links nach rechts, so wie du sie in der Strickschrift siehst. Leere Felder rechnet die App selbst aus.</p>${rows}
      <div class="row-btns"><button class="btn" data-ja="part">+ Teil</button><button class="btn" data-ja="new">+ Neue Maschen</button><button class="btn" data-ja="flip">Seiten tauschen</button></div>
      <div class="fm-row"><label>Gestrickt wird <select data-jn="-1" data-f="rd"><option value="0">hin und zurück</option><option value="1" ${l.round ? 'selected' : ''}>in Runden</option></select></label></div>
      ${l.round ? '' : `<div class="fm-row"><label>Erste Reihe <select data-jn="-1" data-f="ws">${[['', auto ? `automatisch (${auto})` : 'wie eingestellt'], ['H', 'Hinreihe'], ['R', 'Rückreihe']].map(([v, t]) => `<option value="${v}" ${(J.ws || '') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>`}
      ${pl.err ? '<p class="fm-err">Es fehlt noch etwas, siehe oben.</p>' : `<p class="fm-ok">${pl.bs.map(b => b.w).join(' + ')} = ${pl.w} Maschen${J.blocks.some(b => b.sh) ? ' · Teile von Hand verschoben' : ''}${l.cont.rows ? ` · insgesamt Reihe ${l.cont.rows + 1}` : ''}</p>`}
      ${!pl.err && wait ? `<p class="fm-warn">${Weiter.begun(l) ? 'Hier ist schon gestrickt' : 'Du hast die Anordnung selbst geändert'}, darum bleibt sie erst einmal so.</p>` : ''}${this.warn(l, pl) ? `<p class="fm-warn">${this.warn(l, pl)} Gehen Maschen in ein anderes Muster mit hinein, prüf die Zahl der neuen Maschen oben.</p><div class="row-btns"><button class="btn ghost" data-ja="fine">Stimmt so, nicht mehr anzeigen</button></div>` : ''}
      ${!pl.err && (wait || this.diff(l, pl)) ? '<div class="row-btns"><button class="btn" data-ja="make">Neu zusammensetzen</button></div>' : ''}`;
  },
  bind(body, l, done) {
    const J = l.cont.join, B = J.blocks, ch = () => { this.refresh(l); done(); };
    body.querySelectorAll('[data-jn]').forEach(el => el.onchange = () => {
      const k = +el.dataset.jn, f = el.dataset.f, v = el.value.trim();
      if (f === 'rd') { J.rd = true; l.round = v === '1'; invalidateMasks(l); ch(); return; }
      if (f === 'ws') { J.ws = v; if (!Weiter.begun(l)) { if (v) l.firstWS = v === 'R'; } else l.firstWS = v ? v === 'R' : l.firstWS; invalidateMasks(l); ch(); return; }
      if (f === 'src') { this.pick(l, B[k], v, ch); return; }
      B[k][f] = f === 'name' ? v : this.num(v) || ''; ch();
    });
    body.querySelectorAll('[data-ja]').forEach(el => el.onclick = async () => {
      const a = el.dataset.ja, k = +el.dataset.k;
      if (a === 'up') [B[k - 1], B[k]] = [B[k], B[k - 1]];
      if (a === 'down') [B[k + 1], B[k]] = [B[k], B[k + 1]];
      if (a === 'del') B.splice(k, 1);
      if (a === 'flip') B.reverse();
      if (a === 'fine') J.fine = this.diffText(l, this.plan(l));
      if (a === 'part') B.push({ t: 'part', src: '', n: '', from: '', row: '', name: '' });
      if (a === 'new') B.push({ t: 'new', src: '*k', n: 12, from: '', row: '', name: '' });
      if (a === 'make') { if (!await ask('Neu zusammensetzen?', { text: 'Die Anordnung dieser Lektion wird aus den Teilen neu gebaut. Deine gezeichneten Muster bleiben.', ok: 'Zusammensetzen' })) return; const old = [...l.layout]; if (this.make(l)) { Schieben.push(l, old); Proj.sel = -1; } }
      ch();
    });
  },
  // Auswahl im Musterfeld: fremde Muster werden als Kopie in diese Lektion geholt
  pick(l, b, v, ch) {
    const reset = s => { if (s.startsWith('les:') !== b.src.startsWith('les:')) Object.assign(b, { from: '', row: '' }); b.src = s; };
    const take = p => { const k = TeileCore.key(p); let c = l.patterns.find(x => TeileCore.key(x) === k); if (!c) { c = copyPattern(p); c.src = p.id; l.patterns.push(c); } delete c.auto; reset('pat:' + c.id); if (!b.n) b.n = c.w; };
    if (v === 'new') {
      let ok = false;
      patternDialog('Neues Muster', 'Anlegen & zeichnen', o => { ok = true; const p = newPattern(o); l.patterns.push(p); reset('pat:' + p.id); if (!b.n) b.n = p.w; this.refresh(l); saveNow(); curPat = p; show('edit'); }, { name: 'A.' + (l.patterns.length + 1), w: this.num(b.n) || 12, h: 8 });
      if (!ok) ch(); return;
    }
    if (v.startsWith('lib:')) { const p = library.find(x => x.id === v.slice(4)); if (p) take(p); }
    else if (v.startsWith('cp:')) { const [, x, id] = v.split(':'), o = Basis.find(l, x), p = o && patById(o, id); if (p) take(p); }
    else { if (v.startsWith('pat:') && !b.n) { const p = patById(l, v.slice(4)); if (p) b.n = p.w; } if (v.startsWith('les:') && b.t === 'part') b.n = ''; reset(v); }
    ch();
  },

  /* ---------- Strick-Ansicht ---------- */
  /* Wo die Teile darunter liegen, steht durch das Gestrickte fest: erst Block 1, dann Block 2 … (J.wid = Breiten).
     Die Anordnung darüber darf geändert werden, die Teile bleiben liegen. */
  pos(l, k) {
    const J = l.cont.join; if (!J.wid || J.wid.length !== J.blocks.length) J.wid = this.plan(l).bs.map(b => b.w);
    const w = J.wid, i = J.rev ? w.length - 1 - k : k, o = J.rev ? [...w].reverse() : w;
    return [o.slice(0, i).reduce((a, b) => a + b, 0), w[k]];
  },
  at(l, lay, k) { return (lay.shape.on ? lay.shape.lo(0) : 0) + this.pos(l, k)[0] + (+l.cont.join.blocks[k].sh || 0); },
  // Platz zwischen den beiden Nachbarteilen eines Blocks mit neuen Maschen: [erste Spalte, Breite]
  gap(l, lay, k) {
    const B = l.cont.join.blocks, d = l.cont.join.rev ? -1 : 1, p = B[k - d], q = B[k + d], a = this.at(l, lay, k), w = this.pos(l, k)[1];
    if (!p || !q || p.t !== 'part' || q.t !== 'part') return [a, w];
    const x = this.at(l, lay, k - d) + this.pos(l, k - d)[1]; return [x, this.at(l, lay, k + d) - x];
  },
  // Hat die Strickschrift so viele Maschen wie die Teile zusammen?
  diff(l, pl) { if (pl.err || !l.layout.length) return 0; invalidateMasks(l); return rowStitchCols(knitLayout(l, 4), 0).length - pl.w; },
  warn(l, pl) { const t = this.diffText(l, pl); return t && t !== l.cont.join.fine ? t : ''; },
  diffText(l, pl) { const d = this.diff(l, pl); return d ? `Die Strickschrift hat ${pl.w + d} Maschen, die Teile ergeben zusammen ${pl.w}. ${d < 0 ? (d < -1 ? `Es fehlen ${-d} Maschen.` : 'Es fehlt 1 Masche.') : d > 1 ? `Das sind ${d} Maschen zu viel.` : 'Das ist 1 Masche zu viel.'}` : ''; },
  fakes: new Map(),
  // Teil, das nicht in der App liegt: aus Muster und Reihenzahl nachgebaut
  fake(l, b, r) {
    const rows = this.num(b.row); if (!rows || !r.items.length) return null;
    const k = l.id + JSON.stringify([b, r.items[0].p ? TeileCore.key(r.items[0].p) : r.items[0].s, l.firstWS]); let x = this.fakes.get(k);
    if (!x) { const it = r.items[0]; x = { id: 'fake', name: this.nameOf(l, b), round: l.round, firstWS: !l.round && (rows % 2 === 1) !== !!l.firstWS, patterns: it.p ? [it.p] : [], layout: [it.p ? { kind: 'pat', pid: it.p.id, off: 0, id: 'f' } : { kind: 'plain', n: it.n, s: it.s, id: 'f' }], abs: rows, done: true, fin: rows - 1, lessons: [] }; if (this.fakes.size > 60) this.fakes.clear(); this.fakes.set(k, x); }
    return x;
  },
  under(l, lay) {
    const out = [], J = l.cont.join, B = J.blocks;
    B.forEach((b, k) => {
      if (b.t !== 'part') return;
      const a = this.at(l, lay, k), r = this.block(l, b); if (r.err) return;
      const e = r.next - 1, gc = Basis.gcAt(lay, a);
      if (r.s.X) out.push({ k, X: r.s.X, lay: r.lay, end: e, dx: gc - r.gc, dy: startAbs(l) - 1 - e });
      else { const X = this.fake(l, b, r); if (X) { const lx = knitLayout(X, e + 4); out.push({ k, X, lay: lx, end: e, dx: gc - lx.g[0], dy: startAbs(l) - 1 - e }); } }
    });
    return out;
  },
  // neue Maschen unter der ersten Reihe kennzeichnen
  mark(V, ctx, lay) {
    const l = lay.pr, y = V.rowY(V.dMin) + V.v.cs;
    l.cont.join.blocks.forEach((b, k) => {
      if (b.t !== 'new') return;
      const [a, w] = this.gap(l, lay, k); if (w < 1) return;
      const x0 = V.colX(Basis.gcAt(lay, a)), x1 = V.colX(Basis.gcAt(lay, a + w - 1) + 1), t = w === this.pos(l, k)[1] ? `${w} neue M` : `${w} M Platz`;
      ctx.fillStyle = '#185FA5'; ctx.fillRect(x0, y + 1, x1 - x0, 4);
      ctx.font = `bold 11px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const tw = ctx.measureText(t).width + 10;
      pill(ctx, (x0 + x1) / 2 - tw / 2, y + 8, { w: tw, h: 18 }, '#185FA5'); ctx.fillStyle = '#fff'; ctx.fillText(t, (x0 + x1) / 2, y + 18);
    });
  },
  /* Blasse Teile nach links und rechts verschieben */
  sel: 0,
  parts(l) { return Basis.pieces(l, knitLayout(l, Math.max(0, l.abs) + 4)).filter(b => b.top); },
  hit(V, x, y) {
    const l = cur, cs = V.v.cs, gc = (x - V.M.l - V.v.ox) / cs, v = Math.ceil((V.M.t + V.v.oy - y) / cs); if (v >= startAbs(l)) return -1;
    const P = this.parts(l).map(b => [b.k, b.lay.lo(Math.max(0, b.end)) + b.dx, b.lay.hi(Math.max(0, b.end)) + b.dx]), p = P.find(q => gc >= q[1] && gc < q[2]);
    return p ? p[0] : -1;
  },
  shift(k, d) { const l = cur, b = l.cont.join.blocks[k]; if (!b || !d) return; if (l.place && l.place.fix) { toast('Fixiert. Zum Schieben erst lösen.'); return; } b.sh = clamp((+b.sh || 0) + d, -300, 300); if (!b.sh) delete b.sh; saveSoon(); knitView.draw(); this.bar($('#mv-knit'), l); },
  frame(V, ctx, lay) {
    const b = this.under(lay.pr, lay).find(x => x.k === this.sel); if (!b) return;
    const e = Math.max(0, b.end), x0 = V.colX(b.lay.lo(e) + b.dx), x1 = V.colX(b.lay.hi(e) + b.dx), y0 = V.rowY(b.end + b.dy), y1 = Math.min(V.rowY(startAbs(b.X) + b.dy) + V.v.cs, V.H - V.M.b - 2);
    ctx.strokeStyle = '#2d6a8a'; ctx.lineWidth = 3; ctx.setLineDash([9, 6]); ctx.strokeRect(x0, y0 + 2, x1 - x0, Math.max(10, y1 - y0 - 2)); ctx.setLineDash([]); ctx.lineWidth = 1;
  },
  bar(el, l) {
    const B = l.cont.join.blocks, P = B.map((b, k) => k).filter(k => B[k].t === 'part'); if (!P.length) return;
    if (!P.includes(this.sel)) this.sel = P[P.length - 1];
    const b = B[this.sel], s = +b.sh || 0, lay = knitLayout(l, 4), n = B.findIndex((x, k) => x.t === 'new' && this.gap(l, lay, k)[1] !== this.pos(l, k)[1]), g = n < 0 ? 0 : this.gap(l, lay, n)[1];
    el.hidden = false;
    el.innerHTML = `<select data-p>${P.map(k => `<option value="${k}" ${k === this.sel ? 'selected' : ''}>${esc(this.nameOf(l, B[k]))}</option>`).join('')}</select>
      <button class="btn" data-v="-1" title="Nach links">◀</button><button class="btn" data-v="1" title="Nach rechts">▶</button>
      <span>${s ? `${Math.abs(s)} M nach ${s < 0 ? 'links' : 'rechts'}` : 'nicht verschoben'}</span>${s ? '<button class="btn ghost" data-0>Zurück auf 0</button>' : ''}
      ${g > 0 ? `<button class="btn" data-n>${g} neue Maschen eintragen</button>` : ''}
      <button class="btn primary" data-fix>🔒 Hier fixieren</button><button class="btn ghost" data-x>Fertig</button>`;
    const q = x => el.querySelector(x);
    q('[data-p]').onchange = e => { this.sel = +e.target.value; this.bar(el, l); knitView.draw(); };
    el.querySelectorAll('[data-v]').forEach(x => x.onclick = () => this.shift(this.sel, +x.dataset.v));
    if (q('[data-0]')) q('[data-0]').onclick = () => this.shift(this.sel, -s);
    if (q('[data-n]')) q('[data-n]').onclick = () => this.setGap(l, n, g);
    q('[data-fix]').onclick = () => Basis.fix();
    q('[data-x]').onclick = () => { Basis.moving = false; saveNow(); Basis.bar(); Lek.strip(); knitView.draw(); };
  },
  // Platz zwischen den Teilen als neue Maschen übernehmen. Die Teile bleiben dabei, wo sie liegen.
  setGap(l, n, g) {
    const B = l.cont.join.blocks, at = B.map((b, k) => this.pos(l, k)[0] + (+b.sh || 0));
    B[n].n = g; const pl = this.plan(l); if (!pl.err) l.cont.join.wid = pl.bs.map(b => b.w);
    B.forEach((b, k) => { if (b.t !== 'part') { delete b.sh; return; } const s = at[k] - this.pos(l, k)[0]; if (s) b.sh = s; else delete b.sh; });
    this.refresh(l); saveNow(); Knit.update(); Lek.strip(); this.bar($('#mv-knit'), l); toast(`${g} neue Maschen eingetragen`);
  },
  // Reihenfolge beim Stricken der ersten Reihe
  note(l) {
    const B = l.cont.join.blocks, ws = wsOfAbs(l, 0), right = (SET.rsArrow === '→') !== ws, pl = this.plan(l); if (pl.err) return '';
    const t = B.map((b, k) => b.t === 'new' ? `${pl.bs[k].w} M neu anschlagen` : `${pl.bs[k].w} M „${esc(this.nameOf(l, b))}“`); if (!right) t.reverse();
    return `<p class="gz-note">Erste Reihe${l.round ? '' : ws ? ' (Rückreihe)' : ' (Hinreihe)'}: ${t.join(', dann ')}.</p>${this.warn(l, pl) ? `<p class="fm-warn">${this.warn(l, pl)}</p>` : ''}`;
  },
};
