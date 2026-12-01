'use strict';
/* Rechenkern für „Ganzer Pulli“ – ohne Oberfläche.
   Eine Anordnung wird in einzelne Spalten zerlegt, geändert und wieder zu Stücken zusammengesetzt.
   Spalte: { id, s, fr } Zwischenmasche (fr = durch gelöschtes Muster frei geworden)
        oder { id, pid, c, w, off, e, row } Musterspalte c von w (e = Muster aus „Ganzer Pulli“)
   Muster können sich in der Breite wiederholen: Element { kind: 'pat', pid, tf, tn } = tn Maschen ab Musterspalte tf (1 = erste). */
(function (root) {
  const T = typeof module !== 'undefined' ? require('./teile-core.js') : root.TeileCore;
  const DELTA = { k2tog: -1, ssk: -1, p2tog: -1, ssp: -1, cdd: -2, p3tog: -2, yo: 1, m1: 1, m1p: 1 };
  const plainSym = s => (s[0] === 'p' || s === 'ssp' || s === 'm1p' ? 'p' : 'k');
  const mod = (a, n) => ((a % n) + n) % n;

  /* Muster in der Breite wiederholt. Angeschnittene Rapporte am Rand: Ab- und Zunahmen, deren
     Gegenstück fehlt, werden einfache Maschen, damit die Maschenzahl stimmt. */
  function virt(p, tf, tn) {
    const cols = T.tile(p.w, tn, tf), o = T.crop(p, cols, p.name), f = cols[0] || 0;
    o.rw = p.w; o.rf = f;      // Rapportbreite und Anfang, für schräge Ränder
    const first = f ? Math.min(tn, p.w - f) : 0, tail = (tn - first) % p.w, part = [];
    if (first) part.push([0, first]);
    if (tail) part.push([tn - tail, tn]);
    if (!part.length) return o;
    const sum = (q, r, a, z, end) => { let n = 0; for (let c = a; c < z; c++) n += DELTA[q.sym[r][c]] || 0; for (const k in q.ins) { const [x, y] = k.split(',').map(Number); if (x === r && y >= a && (y < z || (end && y === z))) n++; } return n; };
    for (let r = 0; r < p.h; r++) {
      if (sum(p, r, 0, p.w, true)) continue;                 // Muster ändert die Maschenzahl selbst
      for (const [a, z] of part) {
        if (!sum(o, r, a, z, z === tn)) continue;
        for (let c = a; c < z; c++) { const s = o.sym[r][c]; if (DELTA[s]) o.sym[r][c] = plainSym(s); }
        for (const k in o.ins) { const [x, y] = k.split(',').map(Number); if (x === r && y >= a && (y < z || (z === tn && y === z))) delete o.ins[k]; }
      }
    }
    return o;
  }

  /* Schräger Rand: sind in Reihe r vom Rapport um Spalte c nur die Spalten a … z-1 zu sehen und geht dort
     Zu- und Abnehmen nicht auf, werden die Zeichen einfache Maschen. p = in der Breite wiederholtes Muster. */
  function trimmed(p, r, c, a, z) {
    const r0 = Math.max(0, c - mod(p.rf + c, p.rw)), r1 = Math.min(p.w, c - mod(p.rf + c, p.rw) + p.rw), A = Math.max(r0, a), Z = Math.min(r1, z);
    if (A >= Z) return true;
    if (A === r0 && Z === r1) return false;
    let n = 0, all = 0; for (let x = r0; x < r1; x++) { const d = DELTA[p.sym[r][x]] || 0; all += d; if (x >= A && x < Z) n += d; }
    for (const k in p.ins) { const [y, x] = k.split(',').map(Number); if (y !== r || x < r0 || !(x < r1 || (r1 === p.w && x === r1))) continue; all++; if (x >= A && (x < Z || (Z === r1 && x === r1))) n++; }
    return !all && n !== 0;
  }

  // pat(it) = Grundmuster eines Elements (null = fehlt)
  function explode(layout, pat) {
    const out = [];
    for (const it of layout) {
      if (it.kind === 'plain') { for (let c = 0; c < it.n; c++) out.push({ id: it.id, s: it.s, fr: !!it.fr }); continue; }
      const p = pat(it); if (!p) continue;
      const n = it.tn || p.w, f = it.tn ? (it.tf || 1) - 1 : 0;
      for (let c = 0; c < n; c++) out.push({ id: it.id, pid: it.pid, c: mod(f + c, p.w), w: p.w, off: it.off || 0, e: it.e || '' });
    }
    return out;
  }
  function implode(cols, newId) {
    const out = [], seen = new Set();
    let a = 0;
    while (a < cols.length) {
      const x = cols[a]; let z = a + 1, id = x.id;
      const same = (p, q) => {
        if (!!p.pid !== !!q.pid) return false;
        if (p.pid) return p.pid === q.pid && p.off === q.off && (p.e || '') === (q.e || '') && q.c === (p.c + 1) % p.w && (p.id === q.id || !!p.e);
        return p.s === q.s && !!p.fr === !!q.fr && (!q.id || !id || q.id === id);
      };
      while (z < cols.length && same(cols[z - 1], cols[z])) { if (!id) id = cols[z].id; z++; }
      const n = z - a; if (!id || seen.has(id)) id = newId(); seen.add(id);
      if (!x.pid) out.push({ kind: 'plain', n, s: x.s, ...(x.fr ? { fr: true } : {}), id });
      else out.push({ kind: 'pat', pid: x.pid, off: x.off || 0, id, ...(n === x.w && x.c === 0 ? {} : { tf: x.c + 1, tn: n }), ...(x.e ? { e: x.e } : {}) });
      a = z;
    }
    return out;
  }
  // n Spalten vor Spalte x einfügen: wie die Zwischenmaschen daneben, sonst rechts
  function insert(cols, x, n) {
    const l = cols[x - 1], r = cols[x], q = l && !l.pid ? l : r && !r.pid ? r : null;
    const add = Array.from({ length: n }, () => q ? { ...q } : { id: '', s: 'k', fr: false });
    return [...cols.slice(0, x), ...add, ...cols.slice(x)];
  }
  const remove = (cols, x, n) => [...cols.slice(0, x), ...cols.slice(x + n)];
  // wohin wandert Spalte j? (null = gelöscht)
  const moved = (j, x, n) => n >= 0 ? (j >= x ? j + n : j) : (j < x ? j : j < x - n ? null : j + n);

  /* Einzeländerungen (Pinsel) an ihren Maschen lassen, wenn sich die Anordnung ändert.
     width(it) = Breite, to(j) = neue Spalte der alten Spalte j (null = gelöscht) */
  function edits(E, oldL, newL, oldW, newW, to) {
    if (!E) return E;
    const start = (L, w) => { let x = 0; return L.map(it => { const s = [it.id, x, x + w(it)]; x = s[2]; return s; }); };
    const A = start(oldL, oldW), B = start(newL, newW), N = {}, ids = new Set(A.map(a => a[0]));
    for (const k in E) if (!ids.has(k)) N[k] = E[k];                     // z. B. grow:L / grow:R
    const put = (kind, d, j, v, edge) => {
      // Masche außerhalb ihres Elements (Zunahme am Rand) bleibt am selben Rand
      const t = B.find(b => j >= b[1] && j < b[2]) || (j < 0 ? B[0] : B[B.length - 1]); if (!t) return;
      const o = N[t[0]] = N[t[0]] || { s: {}, y: {} }; o[kind][d + ',' + (j - t[1] + edge)] = v;
    };
    for (const [id, a, z] of A) {
      const e = E[id]; if (!e) continue;
      for (const kind of ['s', 'y']) for (const k in e[kind] || {}) {
        const [d, c] = k.split(',').map(Number), w = z - a;
        const inside = Math.max(0, Math.min(w - 1, c)), j = to(a + inside); if (j === null) continue;
        put(kind, d, j, e[kind][k], c < 0 ? c : c > inside ? c - inside : 0);
      }
    }
    return N;
  }
  // Reihen vor dem Muster: Änderungen hängen an der Spaltennummer (bzw. L2 / R1 = neue Spalten der Form)
  function preKeys(pre, to) {
    for (const r of pre || []) if (r.s) r.s = Object.fromEntries(Object.entries(r.s).map(([k, v]) => { const j = to(k); return j === null ? null : [String(j), v]; }).filter(Boolean));
  }
  // Rundstricken: kleinste Änderungen, mit denen der Rapport aufgeht (step = nur Vielfache davon)
  function round(total, w, step) {
    const rest = mod(total, w), lim = w * Math.max(1, step) + w; let up = 0, down = 0;
    if (!rest) return { rest: 0, n: total / w, up: 0, down: 0 };
    for (let d = step; d <= lim; d += step) { if (!up && (total + d) % w === 0) up = d; if (!down && total - d > 0 && (total - d) % w === 0) down = d; }
    return { rest, n: Math.floor(total / w), up, down };
  }
  // Name ohne Zusätze: „A.3 (Teil)“, „A.6 (20 M)“, „A.2 (gespiegelt)“ gehören zusammen
  const baseName = n => { let a = String(n).trim(), b; do { b = a; a = a.replace(/\s*\((Teil|\d+ M|gespiegelt)\)$/i, '').trim(); } while (a !== b); return a || String(n); };

  const api = { trimmed, plainSym, DELTA, virt, explode, implode, insert, remove, moved, edits, preKeys, round, baseName, mod };
  if (typeof module !== 'undefined') module.exports = api; else root.PulliCore = api;
})(typeof self !== 'undefined' ? self : this);
