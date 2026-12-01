'use strict';
/* =====================================================================
   Reihenweise – Strickschrift-Begleiter
   Rechte Masche = V, linke Masche = Ω.
   Ein Projekt (z. B. „Pullover“) enthält mehrere Muster, die nebeneinander liegen.
   Jedes Muster wiederholt sich mit seiner eigenen Höhe endlos nach oben.
   Rückreihen: Symbole der aktiven Reihe werden umgerechnet (nicht gespiegelt).
   ===================================================================== */

/* ---------- Symbole ---------- */
// g = Zeichen, mk = kleines Ω als Zusatz (Links-Variante), ws = Rückseiten-Übersetzung
const SYM = {
  k:     { g: 'V',  name: 'Rechte Masche', ws: 'p', how: '1 Masche rechts stricken' },
  p:     { g: 'Ω',  name: 'Linke Masche', ws: 'k', how: '1 Masche links stricken' },
  k2tog: { g: '/',  name: '2 rechts zusammen', ws: 'p2tog', how: '2 Maschen rechts zusammenstricken (neigt nach rechts)' },
  ssk:   { g: '\\', name: 'Überzug – 2 zusammen, neigt nach links', ws: 'ssp', how: '2 Maschen einzeln wie zum Rechtsstricken abheben, zurück auf die linke Nadel und rechts verschränkt zusammenstricken' },
  cdd:   { g: 'Λ',  name: '3 zusammen (doppelter Überzug)', ws: 'p3tog', how: '2 Maschen zusammen wie zum Rechtsstricken abheben, 1 Masche rechts, die abgehobenen Maschen darüberziehen' },
  yo:    { g: 'O',  name: 'Umschlag', ws: 'yo', how: '1 Umschlag: Faden von vorne nach hinten um die rechte Nadel legen (+1 Masche)' },
  m1:    { g: 'Y',  name: 'Zunahme rechts', ws: 'm1p', how: 'Querfaden aufnehmen und rechts verschränkt abstricken (+1 Masche)' },
  sl:    { g: 'S',  name: 'Abheben', ws: 'sl', how: '1 Masche ungestrickt abheben, Faden HINTER der Arbeit', howWS: '1 Masche ungestrickt abheben, Faden VOR der Arbeit (zu dir hin)' },
  ns:    { g: '',   name: 'Keine Masche', ws: 'ns', how: 'Hier gibt es keine Masche – einfach überspringen' },
  p2tog: { g: '/',  mk: 1, name: '2 links zusammen', ws: 'k2tog', how: '2 Maschen links zusammenstricken' },
  ssp:   { g: '\\', mk: 1, name: '2 links verschränkt zusammen', ws: 'ssk', how: '2 Maschen links verschränkt zusammenstricken' },
  p3tog: { g: 'Λ',  mk: 1, name: '3 links zusammen', ws: 'cdd', how: '3 Maschen links zusammenstricken' },
  m1p:   { g: 'Y',  mk: 1, name: 'Zunahme links', ws: 'm1', how: 'Querfaden aufnehmen und links verschränkt abstricken (+1 Masche)' },
};
const SYM_ORDER = ['k', 'p', 'k2tog', 'ssk', 'cdd', 'yo', 'm1', 'sl', 'p2tog', 'ssp', 'p3tog', 'm1p', 'ns'];

// Zöpfe: w = Breite, held = Maschen auf der Hilfsnadel, dir R/L, purl = Hintergrund links
const CABLES = [
  { w: 2, held: 1, dir: 'R', purl: false }, { w: 2, held: 1, dir: 'L', purl: false },
  { w: 4, held: 2, dir: 'R', purl: false }, { w: 4, held: 2, dir: 'L', purl: false },
  { w: 6, held: 3, dir: 'R', purl: false }, { w: 6, held: 3, dir: 'L', purl: false },
  { w: 8, held: 4, dir: 'R', purl: false }, { w: 8, held: 4, dir: 'L', purl: false },
  { w: 3, held: 1, dir: 'R', purl: true },  { w: 3, held: 2, dir: 'L', purl: true },
  { w: 4, held: 2, dir: 'R', purl: true },  { w: 4, held: 2, dir: 'L', purl: true },
];
function cabName(c) {
  const front = c.dir === 'R' ? c.w - c.held : c.held, back = c.w - front;
  return `Zopf ${front}/${back} nach ${c.dir === 'R' ? 'rechts' : 'links'}${c.purl ? ' (mit li. M)' : ''}`;
}
function cabHow(c, ws) {
  const a = c.held, b = c.w - c.held, bg = c.purl;
  if (!ws) {
    if (c.dir === 'R') return `${a} M auf die Hilfsnadel HINTER die Arbeit, ${b} M rechts, dann die ${a} M der Hilfsnadel ${bg ? 'links' : 'rechts'}`;
    return `${a} M auf die Hilfsnadel VOR die Arbeit, ${b} M ${bg ? 'links' : 'rechts'}, dann die ${a} M der Hilfsnadel rechts`;
  }
  // Auf der Rückseite gearbeitet: vorne/hinten und rechts/links getauscht, andere Gruppe zuerst
  if (c.dir === 'R') return `${b} M auf die Hilfsnadel HINTER die Arbeit, ${a} M ${bg ? 'rechts' : 'links'}, dann die ${b} M der Hilfsnadel links`;
  return `${b} M auf die Hilfsnadel VOR die Arbeit, ${a} M links, dann die ${b} M der Hilfsnadel ${bg ? 'rechts' : 'links'}`;
}

/* ---------- Helfer ---------- */
const $ = s => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const grid = (h, w, v) => Array.from({ length: h }, () => Array(w).fill(v));
const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const DPR = () => Math.min(window.devicePixelRatio || 1, 3);
const FONT = '-apple-system, "Segoe UI", system-ui, sans-serif';
function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}
const inkFor = bg => lum(bg) > 0.55 ? '#2d2620' : '#ffffff';
function hexToHsl(hex) {
  const n = parseInt((hex || '#888888').slice(1), 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  let h = 0, s = 0;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}
function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return '#' + [f(0), f(8), f(4)].map(x => x.toString(16).padStart(2, '0')).join('');
}
let toastT;
function toast(msg, ms = 2200) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, ms);
}

/* ---------- Einstellungen (global) ---------- */
// Wer die App schon benutzt, behält die bisherige Leserichtung; neu ist rechts nach links voreingestellt
const SET = Object.assign({ btnLeft: false, rsArrow: localStorage.getItem('rw-seeded') ? '→' : '←' }, JSON.parse(localStorage.getItem('rw-set') || '{}'));
const saveSet = () => localStorage.setItem('rw-set', JSON.stringify(SET));
if (!localStorage.getItem('rw-set')) saveSet();   // Vorgabe festhalten, damit sie beim nächsten Start gleich bleibt

/* ---------- Speicher (IndexedDB) ---------- */
const DB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      // Version 2: zusätzlich „lib“ = Meine Muster (Bibliothek)
      const r = indexedDB.open('reihenweise', 2);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('p')) db.createObjectStore('p', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('lib')) db.createObjectStore('lib', { keyPath: 'id' });
      };
      r.onsuccess = () => {
        this.db = r.result;
        // eine neuere App-Version will den Speicher umbauen → diese Verbindung freigeben
        this.db.onversionchange = () => { this.db.close(); this.db = null; toast('Neue Version – bitte App neu öffnen', 6000); };
        res();
      };
      r.onerror = () => rej(r.error);
      r.onblocked = () => toast('Bitte die App überall schließen und neu öffnen (Update)', 6000);
    });
  },
  tx(mode, st) {
    if (!this.db) throw new Error('Speicher nicht bereit – bitte App neu öffnen');
    return this.db.transaction(st, mode).objectStore(st);
  },
  all(st = 'p') { return new Promise((res, rej) => { const q = this.tx('readonly', st).getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
  put(p, st = 'p') { return new Promise((res, rej) => { const q = this.tx('readwrite', st).put(p); q.onsuccess = res; q.onerror = () => rej(q.error); }); },
  del(id, st = 'p') { return new Promise((res, rej) => { const q = this.tx('readwrite', st).delete(id); q.onsuccess = res; q.onerror = () => rej(q.error); }); },
};

let projects = [];
let library = [];    // „Meine Muster“: gespeicherte Muster, die in jedes Projekt kopiert werden können
let cur = null;      // aktuelles Projekt (z. B. „Pullover“)
let curPat = null;   // Muster, das gerade im Editor bearbeitet wird
let libEdit = false; // true = Editor bearbeitet ein Muster aus „Meine Muster“
let saveT;
// Lektionen liegen in ihrem Projekt – gespeichert wird immer das ganze Projekt
const rootOf = pr => (pr && projects.find(p => p.lessons && p.lessons.includes(pr))) || pr;
function saveSoon() {
  if (!cur && !(libEdit && curPat)) return;
  clearTimeout(saveT);
  saveT = setTimeout(saveNow, 400);
}
function saveNow() {
  clearTimeout(saveT);
  if (libEdit && curPat) {
    curPat.updated = Date.now();
    DB.put(curPat, 'lib').catch(e => toast('Speichern fehlgeschlagen: ' + e.message, 4000));
    return;
  }
  if (!cur) return;
  const root = rootOf(cur), draft = localStorage.getItem(Lek.DRAFT);
  root.updated = Date.now();
  DB.put(root).then(() => { if (draft && localStorage.getItem(Lek.DRAFT) === draft) localStorage.removeItem(Lek.DRAFT); }).catch(e => toast('Speichern fehlgeschlagen: ' + e.message, 4000));
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });
window.addEventListener('pagehide', saveNow);

/* ---------- Modell: Projekt → Muster + Anordnung ---------- */
const PALETTE = ['#f3e9dc', '#2d2620', '#c0392b', '#2e86c1', '#f1c40f', '#27ae60'];
function newPattern({ name, w, h }) {
  return {
    id: uid(), name, w, h,
    sym: grid(h, w, 'k'), col: grid(h, w, -1), cab: {}, ins: {},
    palette: [...PALETTE], rep: { from: 1, to: h, times: 0 },
    img: null, imgOp: 0.5, crop: { l: 0, r: 0, t: 0, b: 0 }, ve: null,
  };
}
function newProject({ name, round = false, firstWS = false }) {
  return {
    id: uid(), name, round, firstWS, created: Date.now(), updated: Date.now(),
    patterns: [], layout: [],   // layout: {kind:'pat', pid} | {kind:'plain', n, s:'k'|'p'}
    abs: 0, view: 'both', box: null, boxOn: false, vk: null,
  };
}
// Fortschritt auf Anfang (mit Reihen vor dem Muster beginnt es darunter)
const toStart = pr => { if (pr.layout.length) { const e = Number.isFinite(pr.fin) ? pr.fin : pr.abs - (pr.done ? 0 : 1); if (e > 0) pr.plan = e; } pr.abs = startAbs(pr); pr.vk = null; if (pr.stop) pr.stop.extra = 0; delete pr.fin; };
const patById = (pr, id) => pr.patterns.find(p => p.id === id);
// Muster eines Elements. Wiederholt es sich in der Breite (tn Maschen ab Musterspalte tf), als eigenes breites Muster
const tileCache = new WeakMap();
function itPat(pr, it) {
  const p = patById(pr, it.pid); if (!p || !it.tn) return p;
  const k = [it.tf, it.tn, p.w, p.h].join('/'); let t = tileCache.get(it);
  if (!t || t.src !== p || t.k !== k) tileCache.set(it, t = { src: p, k, p: PulliCore.virt(p, it.tf || 1, it.tn) });
  return t.p;
}
// unabhängige Kopie (spätere Änderungen am Original wirken sich nicht aus)
const copyPattern = p => { const c = Object.assign(JSON.parse(JSON.stringify(p)), { id: uid(), ve: null }); delete c.folder; delete c.src; return c; };
const patUses = (pr, id) => pr.layout.filter(it => it.kind === 'pat' && it.pid === id).length;
function fixPattern(p) {
  if (!p.ins) p.ins = {};
  if (!p.cab) p.cab = {};
  if (!p.palette) p.palette = [...PALETTE];
  if (!p.rep) p.rep = { from: 1, to: p.h, times: 0 };
  if (!p.crop) p.crop = { l: 0, r: 0, t: 0, b: 0 };
  if (p.imgOp == null) p.imgOp = 0.5;
  return p;
}
// Alte Speicherstände (ein Muster = ein Projekt) auf das neue Modell bringen
function migrate(o) {
  if (Array.isArray(o.patterns)) {
    o.patterns.forEach(fixPattern);
    if (!Array.isArray(o.layout)) o.layout = o.patterns.map(p => ({ kind: 'pat', pid: p.id }));
    o.layout.forEach(it => { if (!it.id) it.id = uid(); });
    if (o.abs == null) o.abs = 0;
    if (Array.isArray(o.lessons)) { o.lessons = o.lessons.filter(l => l && Array.isArray(l.patterns)); o.lessons.forEach(migrate); }
    return o;
  }
  const pat = fixPattern({
    id: uid(), name: o.name, w: o.w, h: o.h, sym: o.sym, col: o.col, cab: o.cab, ins: o.ins,
    palette: o.palette, rep: o.rep, img: o.img || null, imgOp: o.imgOp, crop: o.crop, ve: o.ve || null,
  });
  return {
    id: o.id || uid(), name: o.name, round: !!o.round, firstWS: !!o.firstWS,
    created: o.created || Date.now(), updated: o.updated || Date.now(),
    patterns: [pat], layout: [{ kind: 'pat', pid: pat.id }],
    abs: o.abs != null ? o.abs : (Array.isArray(o.hist) ? o.hist.length : 0),
    view: o.view || 'both', box: o.box || null, boxOn: !!o.boxOn, vk: null,
  };
}

// Wiederholung eines Musters: rep.times 0 = endlos
function totalRows(p) {
  const f = p.rep.from - 1, t = p.rep.to - 1, L = t - f + 1, n = p.rep.times;
  return n === 0 ? Infinity : f + L * n + (p.h - 1 - t);
}
// absolute Reihe a → Reihe im Muster + Mustersatz (sat -1 = davor)
function rowAt(p, a) {
  const f = p.rep.from - 1, t = p.rep.to - 1, L = t - f + 1, n = p.rep.times;
  if (a < f) return { r: a, sat: -1 };
  const k = a - f;
  if (n === 0 || k < L * n) return { r: f + (k % L), sat: Math.floor(k / L) };
  return { r: Math.min(p.h - 1, t + 1 + (k - L * n)), sat: n };
}
/* Startversatz: Muster beginnt off Reihen später (off > 0) bzw. früher (off < 0).
   Das Muster selbst bleibt gleich – davor läuft es einfach versetzt weiter. */
function rowAtOff(p, a, off = 0) {
  const b = a - off;
  if (b >= 0) return rowAt(p, b);
  const f = p.rep.from - 1, L = p.rep.to - p.rep.from + 1;
  return { r: f + ((((b - f) % L) + L) % L), sat: -1 };
}
// Projekt endet erst, wenn alle Muster eine feste Anzahl haben und fertig sind
function projectTotal(pr) {
  const st = stopOf(pr); if (st.on) return st.i + 1;
  let T = 0;
  for (const it of pr.layout) {
    if (it.kind !== 'pat') continue;
    const p = patById(pr, it.pid); if (!p) continue;
    T = Math.max(T, totalRows(p) + (pr.cont && (pr.cont.base || pr.cont.join) ? offOf(pr, it) : Math.max(0, it.off || 0)));
  }
  return T || Infinity;
}
// Startversatz eines Musters; beim Weiterstricken einer Lektion läuft die Musterreihe weiter
const offOf = (pr, it) => (it.kind === 'pat' ? it.off || 0 : 0) - (Pulli.planning && Pulli.pb.has(pr) ? Pulli.pb.get(pr) : (pr.cont && pr.cont.base) || 0);
// Hin-/Rückreihe gehört zum Projekt (absolute Reihe), im Editor zur Musterreihe
const wsOfAbs = (pr, i) => !!pr && FormCore.isWS(pr.pre, pr.firstWS, pr.round, i);
// Reihen vor dem Muster haben negative Nummern (pr.abs < 0); das Muster selbst beginnt immer bei 0
const startAbs = pr => FormCore.start(pr.pre);
const rowNo = (pr, i) => FormCore.rowNo(pr.pre, i);
const gaugeR = pr => { const y = Lek.yarns(rootOf(pr)), g = y.b || y.a; return g ? g.r : 0; };
const stopOf = pr => FormCore.stop(pr.stop && pr.stop.from === 'cont' ? { ...pr.stop, k: pr.cont ? pr.cont.k : null } : pr.stop, pr.pre, pr.firstWS, pr.round, gaugeR(pr));
// Zeichen einer Vorreihe an Spalte b (Ansicht von der schönen Seite)
const preSym = (pr, row, b) => (row.s && row.s[b]) || (row.how ? (row.k === 'R' && !pr.round ? SYM[row.how].ws : row.how) : '');
const isWS = pr => wsOfAbs(pr, pr.abs);
const chartRowWS = (p, r) => wsOfAbs(cur, r);
const stitchNo = (p, c) => SET.rsArrow === '→' ? c + 1 : p.w - c;
// Maschenzahl-Änderung je Symbol: Abnahmen −, Zunahmen +
const DELTA = { k2tog: -1, ssk: -1, p2tog: -1, ssp: -1, cdd: -2, p3tog: -2, yo: 1, m1: 1, m1p: 1 };

/* ---------- Eigene Zeichen (Linien, Dreiecke, Buchstaben) – global gespeichert ---------- */
const CUS_KINDS = {
  up:     'Linie steigend ╱',
  down:   'Linie fallend ╲',
  roof:   'Dach ∧',
  valley: 'Tal ∨',
  triR:   'Dreieck oben, breit rechts ◥',
  triL:   'Dreieck oben, breit links ◤',
  triRb:  'Dreieck unten, breit rechts ◢',
  triLb:  'Dreieck unten, breit links ◣',
  glyph:  'Eigener Buchstabe / Zeichen',
};
let CUSTOM = JSON.parse(localStorage.getItem('rw-custom') || '[]');
const saveCustom = () => localStorage.setItem('rw-custom', JSON.stringify(CUSTOM));
const cusDef = id => CUSTOM.find(d => d.id === id);
function spanDelta(p, key) {
  const d = p.cab[key];
  if (!d || !d.custom) return 0;
  const def = cusDef(d.custom);
  return def ? (+def.delta || 0) : 0;
}

/* Rand-Maske je Muster: Maschenzahl folgt den Ab- und Zunahmen, immer am Rand DIESES Musters.
   Nach einer Hinreihe ändert sich der rechte Rand, nach einer Rückreihe der linke.
   Abnahme → ab der nächsten Reihe fällt dort eine Masche weg.
   Zunahme (Umschlag O, Zunahme Y) → ab der nächsten Reihe kommt dort eine Masche dazu.
   L[i] / R[i] > 0: so viele Maschen am Rand weg; < 0: so viele zusätzlich außerhalb. */
const MAXEXT = 200;
// Umschläge zwischen den Linien: p.ins["r,c"] = Umschlag auf der Linie links von Kästchen c (c = 0..w)
function insByRow(p) {
  const m = {};
  for (const k in p.ins || {}) { const [r, c] = k.split(',').map(Number); (m[r] = m[r] || []).push(c); }
  return m;
}
/* Einzeländerungen im Projekt (Pinsel in der Strick-Ansicht) – gelten nur in genau dieser Reihe,
   das gezeichnete Muster bleibt unverändert.
   pr.edits[itemId] = { s: { "d,c": Symbol }, y: { "d,c": 1 } }   d = Reihe gesamt (0 = Reihe 1), c = Spalte im Muster */
const itemEdits = (pr, it) => (pr && pr.edits && it && pr.edits[it.id]) || null;
function ensureEdits(pr, it) {
  if (!pr.edits) pr.edits = {};
  if (!pr.edits[it.id]) pr.edits[it.id] = { s: {}, y: {} };
  return pr.edits[it.id];
}
function editsByRow(ed) {
  const s = {}, y = {};
  if (ed) {
    for (const k in ed.s) { const [d, c] = k.split(',').map(Number); (s[d] = s[d] || {})[c] = ed.s[k]; }
    for (const k in ed.y) { const [d, c] = k.split(',').map(Number); (y[d] = y[d] || []).push(c); }
  }
  return { s, y };
}
function edgeMaskSeq(p, n, rowOf, wsOf, ed = null) {
  const L = new Array(n).fill(0), R = new Array(n).fill(0), ins = insByRow(p), E = editsByRow(ed);
  let extL = 0, extR = 0;
  for (let i = 0; i < n - 1; i++) {
    const r = rowOf(i), a = L[i], b = p.w - R[i], o = E.s[i];
    let net = 0;
    for (let c = a; c < b; c++) {
      if (o && o[c] !== undefined) { net += DELTA[o[c]] || 0; continue; }   // Einzeländerung
      if (c < 0 || c >= p.w) continue;                                      // zugenommene Masche (V/Ω)
      const s = p.sym[r][c];
      net += s === 'cable' ? spanDelta(p, r + ',' + c) : (DELTA[s] || 0);
    }
    for (const c of ins[r] || []) if (c >= Math.max(0, a) && c <= Math.min(p.w, b)) net++;
    for (const c of E.y[i] || []) if (c >= a && c <= b) net++;
    let l = L[i], rr = R[i];
    const ws = wsOf(i);
    for (; net < 0; net++) { if (p.w - l - rr <= 1) break; if (ws) l++; else rr++; }
    for (; net > 0; net--) { if (ws) { if (l > -MAXEXT) l--; } else { if (rr > -MAXEXT) rr--; } }
    L[i + 1] = l; R[i + 1] = rr;
    extL = Math.max(extL, -l); extR = Math.max(extR, -rr);
  }
  return { L, R, extL, extR };
}
// Editor: nur das gezeichnete Muster
const edgeMask = p => edgeMaskSeq(p, p.h, r => r, r => chartRowWS(p, r));
// Strick-Modus: Maske je eingesetztem Element (Versatz + Einzeländerungen), über alle Reihen hinweg
const maskCache = new WeakMap();
function itemMask(pr, it, p, n) {
  let m = maskCache.get(it);
  if (!m || m.n < n || m.p !== p) {
    const N = Math.max(n, m && m.p === p ? m.n * 2 : 0, 64), off = offOf(pr, it);
    m = edgeMaskSeq(p, N, i => rowAtOff(p, i, off).r, i => wsOfAbs(pr, i) !== !!pr.mir, itemEdits(pr, it));
    m.n = N; m.p = p; maskCache.set(it, m);
  }
  return m;
}
const invalidateMasks = pr => { if (pr) { growCache.delete(pr); pr.layout.forEach(it => { maskCache.delete(it); tileCache.delete(it); }); } };
const masked = (m, p, i, c) => c < m.L[i] || c >= p.w - m.R[i];
function stitchCount(p, m, i, r = i) {
  let n = 0;
  for (let c = m.L[i]; c < p.w - m.R[i]; c++) if (c < 0 || c >= p.w || p.sym[r][c] !== 'ns') n++;
  return n;
}
// Zugenommene Masche außerhalb des Musters: wie die Randmasche daneben (V oder Ω)
function extSym(p, r, c) {
  const s = p.sym[r][c < 0 ? 0 : p.w - 1];
  return s === 'p' || s === 'k' ? s : 'k';
}
// Zwischenmaschen („3 M links“) als kleines 1-Reihen-Muster – so gelten Ab-/Zunahmen auch dort
const plainCache = new WeakMap();
function plainPat(it) {
  let p = plainCache.get(it);
  if (!p || p.w !== it.n || p.sym[0][0] !== it.s) {
    p = { id: 'plain:' + it.id, name: plainName(it), plain: true, w: it.n, h: 1,
      sym: [Array(it.n).fill(it.s)], col: [Array(it.n).fill(-1)], cab: {}, ins: {}, palette: [], rep: { from: 1, to: 1, times: 0 } };
    plainCache.set(it, p);
  }
  return p;
}

/* Neue Maschen der Form: Braucht die Form mehr Maschen als die Strickschrift hat, wird sie außen breiter.
   form.grow = { pid, n }: in diesem Muster (wiederholt alle n Maschen) oder '*k' / '*p' = rechts / links.
   Die zusätzlichen Spalten sind ein eigenes Stück neben dem Muster, das Muster selbst bleibt unverändert. */
const growCache = new WeakMap();
const canGrow = p => !!p && !Object.keys(p.ins || {}).length && p.sym.every(r => r.every(s => s !== 'cable' && s !== 'cov' && s !== 'ns' && !DELTA[s]));
// Wo kommen die neuen Spalten hin? L/R = Index in items, vor bzw. nach dem sie eingefügt werden
function growPos(pr, items) {
  const f = pr.form, g = f && f.on && f.grow; if (!g || !g.pid) return {};
  const edge = f.edgeSym === '' ? 0 : Math.max(0, Math.round(+f.edge) || 0), n = items.length, star = g.pid[0] === '*';
  if (!star && !canGrow(patById(pr, g.pid))) return {};
  const hit = k => items[k].it.kind === 'pat' && items[k].it.pid === g.pid, o = {};
  for (let k = 0, w = 0; k < n && w <= edge; w += items[k++].p.w) if (star) o.L = k; else if (hit(k)) { o.L = k; break; }
  for (let k = n - 1, w = 0; k >= 0 && w <= edge; w += items[k--].p.w) if (star) o.R = k; else if (hit(k)) { o.R = k; break; }
  return o;
}
function growItem(pr, side, e, at) {
  const g = pr.form.grow, star = g.pid[0] === '*', src = star ? null : patById(pr, g.pid);
  const tl = at.it.tn || 0, tf = (at.it.tf || 1) - 1;
  const key = [side, e, g.pid, g.n, tl, tf, src ? src.w + 'x' + src.h : ''].join('|');
  let c = growCache.get(pr); if (!c) growCache.set(pr, c = {});
  if (!c[side] || c[side].key !== key || c[side].src !== src) {
    const s = g.pid === '*p' ? 'p' : 'k', w = src ? src.w : 1, h = src ? src.h : 1, n = src ? g.n || FormCore.period(src) : 1;
    const row = a => Array.from({ length: h }, (_, r) => Array.from({ length: e }, (_, j) => a(r, tl ? PulliCore.mod(tf + (side === 'L' ? j - e : tl + j), w) : FormCore.growCol(w, n, side === 'L' ? j - e : w + j))));
    const p = src ? { ...src, w: e, sym: row((r, x) => src.sym[r][x]), col: row((r, x) => src.col[r][x]), cab: {}, ins: {}, img: null }
      : { id: 'plain:*' + s, name: s === 'p' ? 'links' : 'rechts', plain: true, w: e, h: 1, sym: [Array(e).fill(s)], col: [Array(e).fill(-1)], cab: {}, ins: {}, palette: [], rep: { from: 1, to: 1, times: 0 } };
    c[side] = { key, src, p, it: { kind: src ? 'pat' : 'plain', id: 'grow:' + side, pid: g.pid, n: e, s, off: 0 } };
  }
  const o = c[side]; o.it.off = src ? at.it.off || 0 : 0;
  return { it: o.it, idx: at.idx, p: o.p, ext: side, plain: !src };
}
// Anordnung samt der Spalten, die durch die Form dazukommen
function layItems(pr) {
  let items = [];
  pr.layout.forEach((it, idx) => {
    if (!it.id) it.id = uid();
    const plain = it.kind === 'plain', p = plain ? plainPat(it) : itPat(pr, it);
    if (p) items.push({ it, idx, p, plain });
  });
  const pos = growPos(pr, items), shape = FormCore.shape(pr.form, items.reduce((a, s) => a + s.p.w, 0), { L: pos.L !== undefined, R: pos.R !== undefined });
  if (shape.on) {
    // Einzeländerungen in den neuen Spalten bleiben an ihrer Masche, wenn links mehr oder weniger dazukommt
    const e = pr.edits && pr.edits['grow:L'], d = e ? shape.eL - (pr.form.eL || 0) : 0;
    if (d) for (const k of ['s', 'y']) e[k] = Object.fromEntries(Object.entries(e[k] || {}).map(([a, v]) => { const [r, c] = a.split(',').map(Number); return [r + ',' + (c + d), v]; }));
    if (shape.eL || pr.form.eL) pr.form.eL = shape.eL;
  }
  if (shape.eL || shape.eR) {
    const L = shape.eL ? growItem(pr, 'L', shape.eL, items[pos.L]) : null, R = shape.eR ? growItem(pr, 'R', shape.eR, items[pos.R]) : null;
    items = items.flatMap((s, k) => [...(L && k === pos.L ? [L] : []), s, ...(R && k === pos.R ? [R] : [])]);
  }
  return { items, shape };
}

/* Anordnung im Strick-Modus: Muster und Zwischenmaschen nebeneinander (globale Spalten).
   Jedes Element bekommt Platz für seine Breite plus zugenommene Maschen links/rechts. */
function knitLayout(pr, n) {
  const segs = [], { items, shape } = layItems(pr); let x = 0;
  for (const { it, idx, p, ext, plain } of items) {
    const off = plain ? 0 : offOf(pr, it), m = itemMask(pr, it, p, n), start = x;
    x += m.extL; const x0 = x; x += p.w + m.extR;
    segs.push({ it, idx, p, m, off, plain, ext, ed: itemEdits(pr, it), start, x0, end: x });
  }
  const lay = { segs, total: x, pr, shape };
  layForm(lay);
  return lay;
}
/* Form (z. B. Trapez): welche globalen Spalten in Reihe d sichtbar sind */
function layForm(lay) {
  const g = [], keys = []; let b = 0;   // keys: Spaltenname für die Reihen vor dem Muster, unabhängig von neuen Spalten
  for (const sg of lay.segs) for (let c = 0; c < sg.p.w; c++) { g.push(sg.x0 + c); keys.push(sg.ext === 'L' ? 'L' + (sg.p.w - c) : sg.ext === 'R' ? 'R' + (c + 1) : b++); }
  const s = lay.shape, W = g.length;
  lay.g = g; lay.keys = keys;
  lay.lo = d => { const a = s.lo(d); return a <= 0 ? 0 : g[a]; };
  lay.hi = d => { const z = s.hi(d); return z >= W ? lay.total : g[z - 1] + 1; };
  lay.vis = (d, gc) => !s.on || (gc >= lay.lo(d) && gc < lay.hi(d));
  // Randmasche, die mit der Form mitwandert
  lay.edge = (d, gc) => s.on && s.edge > 0 && lay.pr.form.edgeSym !== '' && (gc < lay.lo(d) + s.edge || gc >= lay.hi(d) - s.edge);
  // passt ein Zopf/Zeichen ganz in den sichtbaren Teil?
  // in der Breite wiederholte Muster am schrägen Rand: halbe Rapporte ohne einzelne Zu-/Abnahmen
  const span = d => { const e = lay.pr.form.edgeSym !== '' ? s.edge : 0; return [lay.lo(d) + e, lay.hi(d) - e]; };
  lay.sym = (d, sg, c, x) => { if (!s.on || !sg.p.rw || !DELTA[x]) return x; const [a, z] = span(d); return PulliCore.trimmed(sg.p, rowAtOff(sg.p, d, sg.off).r, c, a - sg.x0, z - sg.x0) ? PulliCore.plainSym(x) : x; };
  lay.ins = (d, sg, c) => { if (!s.on || !sg.p.rw) return true; const [a, z] = span(d); return !PulliCore.trimmed(sg.p, rowAtOff(sg.p, d, sg.off).r, Math.min(c, sg.p.w - 1), a - sg.x0, z - sg.x0); };
  lay.fits = (d, gc, w) => !s.on || (gc >= lay.lo(d) + (lay.pr.form.edgeSym !== '' ? s.edge : 0) && gc + w <= lay.hi(d) - (lay.pr.form.edgeSym !== '' ? s.edge : 0));
  lay.edgeSym = lay.pr.form && lay.pr.form.edgeSym === 'p' ? 'p' : 'k';
}
// Symbol an Reihe d / Spalte c eines Elements (Einzeländerung vor Muster)
function segSym(sg, d, c, r = rowAtOff(sg.p, d, sg.off).r) {
  const o = sg.ed ? sg.ed.s[d + ',' + c] : undefined;
  if (o !== undefined) return o;
  return c < 0 || c >= sg.p.w ? extSym(sg.p, r, c) : sg.p.sym[r][c];
}
// echte Maschen einer Reihe, von links nach rechts (globale Spalten)
function rowStitchCols(lay, d) {
  const cols = [];
  if (d < 0) {
    for (const s of lay.segs) for (let c = 0; c < s.p.w; c++) if (lay.vis(0, s.x0 + c)) cols.push(s.x0 + c);
    return cols;
  }
  for (const s of lay.segs) {
    const r = rowAtOff(s.p, d, s.off).r, L = s.m.L[d], R = s.m.R[d];
    for (let c = L; c < s.p.w - R; c++) {
      if (!lay.vis(d, s.x0 + c) || (segSym(s, d, c, r) === 'ns' && !lay.edge(d, s.x0 + c))) continue;
      cols.push(s.x0 + c);
    }
  }
  return cols;
}
const plainName = it => `${it.n} M ${it.s === 'p' ? 'links' : 'rechts'}`;
// Text zum Startversatz eines eingesetzten Musters
const offText = it => cur && cur.cont && (cur.cont.base || cur.cont.join) && patById(cur, it.pid) ? `beginnt mit Musterreihe ${rowAtOff(patById(cur, it.pid), 0, offOf(cur, it)).r + 1}` : !it.off ? '' : it.off > 0 ? `startet in Reihe ${cur ? rowNo(cur, it.off) : it.off + 1}` : `beginnt in Reihe ${cur ? rowNo(cur, 0) : 1} mit Musterreihe ${1 - it.off}`;

function clearCableAt(p, r, c) {
  const s = p.sym[r][c];
  if (s !== 'cable' && s !== 'cov') return;
  let c0 = c;
  while (c0 > 0 && p.sym[r][c0] === 'cov') c0--;
  const d = p.cab[r + ',' + c0];
  const w = d ? d.w : 1;
  for (let i = c0; i < Math.min(p.w, c0 + w); i++) p.sym[r][i] = 'k';
  delete p.cab[r + ',' + c0];
}
function setSym(p, r, c, id) { clearCableAt(p, r, c); p.sym[r][c] = id; }
function placeCable(p, r, c, def) {
  if (c + def.w > p.w) { toast('Das Zeichen passt hier nicht mehr in die Reihe'); return false; }
  for (let i = 0; i < def.w; i++) clearCableAt(p, r, c + i);
  p.sym[r][c] = 'cable';
  p.cab[r + ',' + c] = { ...def };
  for (let i = 1; i < def.w; i++) p.sym[r][c + i] = 'cov';
  return true;
}
// Größe ändern; Maschen kommen rechts/links dazu (bzw. weg), Reihen oben/unten
function resizePattern(p, W, H, colSide = 'right', rowSide = 'top') {
  const dx = colSide === 'left' ? W - p.w : 0, dy = rowSide === 'bottom' ? H - p.h : 0;
  const sym = grid(H, W, 'k'), col = grid(H, W, -1), cab = {}, ins = {};
  for (let r = 0; r < p.h; r++) for (let c = 0; c < p.w; c++) {
    const R = r + dy, C = c + dx;
    if (R < 0 || R >= H || C < 0 || C >= W) continue;
    const s = p.sym[r][c];
    sym[R][C] = s === 'cable' || s === 'cov' ? 'k' : s;   // Zöpfe unten neu eingesetzt
    col[R][C] = p.col[r][c];
  }
  for (const k in p.cab) {
    const [r, c] = k.split(',').map(Number), d = p.cab[k], R = r + dy, C = c + dx;
    if (R < 0 || R >= H || C < 0 || C + d.w > W) continue;   // fällt raus → weg
    sym[R][C] = 'cable'; cab[R + ',' + C] = d;
    for (let i = 1; i < d.w; i++) sym[R][C + i] = 'cov';
  }
  for (const k in p.ins || {}) {
    const [r, c] = k.split(',').map(Number), R = r + dy, C = c + dx;
    if (R >= 0 && R < H && C >= 0 && C <= W) ins[R + ',' + C] = p.ins[k];
  }
  const oldH = p.h, fullRep = p.rep.from === 1 && p.rep.to === oldH;
  Object.assign(p, { sym, col, cab, ins, w: W, h: H });
  if (fullRep) p.rep = { ...p.rep, from: 1, to: H };       // „ganzes Muster wiederholen“ wächst mit
  else { p.rep.from = clamp(p.rep.from + dy, 1, H); p.rep.to = clamp(p.rep.to + dy, p.rep.from, H); }
}
// Größe-Dialog im Editor: Maschen/Reihen mit + und −, Seite wählbar
function sizeDialog() {
  const p = curPat;
  let W = p.w, H = p.h;
  const s = sheet(`<h3>Größe ändern</h3>
    <p class="hint">Verzählt? Hier Maschen oder Reihen dazugeben oder wegnehmen – das Gezeichnete bleibt erhalten.</p>
    <div class="sz-row"><span>Maschen</span><button class="btn" data-d="w-">−</button><input type="number" id="sz-w" value="${W}" min="1" max="300" inputmode="numeric"><button class="btn" data-d="w+">+</button></div>
    <label><span>Neue/wegfallende Maschen</span><select id="sz-cs"><option value="right">rechts</option><option value="left">links</option></select></label>
    <div class="sz-row"><span>Reihen</span><button class="btn" data-d="h-">−</button><input type="number" id="sz-h" value="${H}" min="1" max="500" inputmode="numeric"><button class="btn" data-d="h+">+</button></div>
    <label><span>Neue/wegfallende Reihen</span><select id="sz-rs"><option value="top">oben</option><option value="bottom">unten</option></select></label>
    <div class="row-btns"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="sz-ok">Übernehmen</button></div>`);
  const r = s.root, iw = r.querySelector('#sz-w'), ih = r.querySelector('#sz-h');
  r.querySelectorAll('[data-d]').forEach(b => b.onclick = () => {
    const k = b.dataset.d;
    if (k[0] === 'w') iw.value = clamp((parseInt(iw.value) || W) + (k[1] === '+' ? 1 : -1), 1, 300);
    else ih.value = clamp((parseInt(ih.value) || H) + (k[1] === '+' ? 1 : -1), 1, 500);
  });
  r.querySelector('#sz-ok').onclick = async () => {
    W = clamp(parseInt(iw.value) || p.w, 1, 300); H = clamp(parseInt(ih.value) || p.h, 1, 500);
    if (W === p.w && H === p.h) { s.close(); return; }
    const cs = r.querySelector('#sz-cs').value, rs = r.querySelector('#sz-rs').value;
    s.close();
    if ((W < p.w || H < p.h) && !await ask('Muster verkleinern?', { text: `Kästchen ${W < p.w ? (cs === 'left' ? 'links' : 'rechts') : ''}${W < p.w && H < p.h ? ' bzw. ' : ''}${H < p.h ? (rs === 'top' ? 'oben' : 'unten') : ''} gehen verloren (mit ↶ rückgängig machbar).`, ok: 'Verkleinern', danger: true })) return;
    Editor.pushUndo(Editor.snapshot());
    resizePattern(p, W, H, cs, rs); p.ve = null;
    if (cur) cur.vk = null;
    editView.fit(); editView.draw(); saveSoon();
    toast(`Jetzt ${p.w} Maschen × ${p.h} Reihen`);
  };
}

/* ---------- Zeichnen ---------- */
function drawGlyph(ctx, key, x, y, cs, color) {
  const S = SYM[key];
  if (!S || !S.g || cs < 7) return;
  ctx.save();
  ctx.strokeStyle = color; ctx.fillStyle = color;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const gs = S.mk ? cs * 0.8 : cs;
  ctx.lineWidth = Math.max(1.3, gs * 0.09);
  const path = pts => {
    ctx.beginPath();
    pts.forEach(([a, b], i) => i ? ctx.lineTo(x + a * gs, y + b * gs) : ctx.moveTo(x + a * gs, y + b * gs));
    ctx.stroke();
  };
  switch (S.g) {
    case 'V': path([[.27, .28], [.5, .76], [.73, .28]]); break;
    case '/': path([[.28, .76], [.72, .24]]); break;
    case '\\': path([[.28, .24], [.72, .76]]); break;
    case 'Λ': path([[.24, .76], [.5, .24], [.76, .76]]); break;
    case 'Y': path([[.28, .25], [.5, .5], [.72, .25]]); path([[.5, .5], [.5, .78]]); break;
    case 'O': ctx.beginPath(); ctx.arc(x + .5 * gs, y + .5 * gs, .22 * gs, 0, Math.PI * 2); ctx.stroke(); break;
    default:
      ctx.font = `${Math.round(gs * .64)}px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(S.g, x + gs / 2, y + gs * .54);
  }
  if (S.mk) {
    ctx.font = `bold ${Math.round(cs * .4)}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Ω', x + cs * .77, y + cs * .75);
  }
  ctx.restore();
}
function drawCable(ctx, x, y, cs, c, bg, color, showSym) {
  const W = c.w * cs;
  ctx.fillStyle = bg; ctx.fillRect(x, y, W, cs);
  if (showSym && cs >= 7) {
    ctx.save();
    ctx.lineCap = 'round';
    const lw = Math.max(2, cs * .19);
    const A = [[x + W * .18, y + cs * .82], [x + W * .82, y + cs * .18]]; // unten-links → oben-rechts
    const B = [[x + W * .82, y + cs * .82], [x + W * .18, y + cs * .18]]; // unten-rechts → oben-links
    const front = c.dir === 'R' ? A : B, back = c.dir === 'R' ? B : A;
    const line = ([[x1, y1], [x2, y2]]) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
    ctx.strokeStyle = color;
    ctx.lineWidth = c.purl ? lw * .55 : lw;
    if (c.purl) ctx.setLineDash([lw * .5, lw * .7]);
    line(back);
    ctx.setLineDash([]);
    ctx.strokeStyle = bg; ctx.lineWidth = lw * 2.3; line(front);
    ctx.strokeStyle = color; ctx.lineWidth = lw; line(front);
    ctx.restore();
  }
  ctx.strokeStyle = color; ctx.lineWidth = 1.5;
  ctx.strokeRect(x + .75, y + .75, W - 1.5, cs - 1.5);
}
// Eigenes Zeichen über w Maschen (Raster bleibt sichtbar, wie in Strickschriften)
function drawCustom(ctx, x, y, cs, def, w, bg, color, showSym) {
  const W = w * cs;
  ctx.fillStyle = bg; ctx.fillRect(x, y, W, cs);
  ctx.save();
  ctx.strokeStyle = 'rgba(45,38,32,.22)'; ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 1; i < w; i++) { const xx = Math.round(x + i * cs) + .5; ctx.moveTo(xx, y); ctx.lineTo(xx, y + cs); }
  ctx.stroke();
  if (showSym && cs >= 6) {
    ctx.strokeStyle = color; ctx.fillStyle = color;
    ctx.lineWidth = Math.max(1.6, cs * .13); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const L = x + cs * .12, R = x + W - cs * .12, T = y + cs * .2, B = y + cs * .8, M = x + W / 2;
    const path = (pts, fill) => { ctx.beginPath(); pts.forEach(([a, b], i) => i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)); if (fill) { ctx.closePath(); ctx.fill(); } else ctx.stroke(); };
    switch (def ? def.kind : '?') {
      case 'up': path([[L, B], [R, T]]); break;
      case 'down': path([[L, T], [R, B]]); break;
      case 'roof': path([[L, B], [M, T], [R, B]]); break;
      case 'valley': path([[L, T], [M, B], [R, T]]); break;
      // Keil wie in DROPS-Strickschriften: gerade Kante oben (bzw. unten), spitz auf einer Seite
      case 'triR':  path([[x + 1.5, y + 1.5], [x + W - 1.5, y + 1.5], [x + W - 1.5, y + cs * .82]], true); break;
      case 'triL':  path([[x + W - 1.5, y + 1.5], [x + 1.5, y + 1.5], [x + 1.5, y + cs * .82]], true); break;
      case 'triRb': path([[x + 1.5, y + cs - 1.5], [x + W - 1.5, y + cs - 1.5], [x + W - 1.5, y + cs * .18]], true); break;
      case 'triLb': path([[x + W - 1.5, y + cs - 1.5], [x + 1.5, y + cs - 1.5], [x + 1.5, y + cs * .18]], true); break;
      default:
        ctx.font = `bold ${Math.round(cs * .62)}px ${FONT}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(def ? (def.ch || '?') : '?', x + W / 2, y + cs * .54);
    }
  }
  ctx.restore();
}
// Zopf oder eigenes Zeichen
function drawSpan(ctx, x, y, cs, c, bg, color, showSym) {
  if (c.custom) drawCustom(ctx, x, y, cs, cusDef(c.custom), c.w, bg, color, showSym);
  else drawCable(ctx, x, y, cs, c, bg, color, showSym);
}
const spanName = c => c.custom ? (cusDef(c.custom)?.name || 'Eigenes Zeichen (gelöscht)') : cabName(c);
function spanHow(c, ws) {
  if (!c.custom) return cabHow(c, ws);
  const d = cusDef(c.custom);
  if (!d) return 'Dieses eigene Zeichen wurde gelöscht.';
  if (ws) return d.howWS ? d.howWS : `${d.how || ''} (keine eigene Rückreihen-Angabe hinterlegt)`;
  return d.how || '';
}
function cellBg(p, r, c, view) {
  const s = p.sym[r][c];
  if (s === 'ns') return '#b9b2aa';
  const ci = p.col[r][c];
  return view !== 'sym' && ci >= 0 && p.palette[ci] ? p.palette[ci] : '#ffffff';
}
// weggefallene Randmaschen: grau schraffiert
function drawHatch(ctx, x, y, w, cs) {
  ctx.fillStyle = '#cfc7be'; ctx.fillRect(x, y, w, cs);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, cs); ctx.clip();
  ctx.strokeStyle = 'rgba(45,38,32,.25)'; ctx.lineWidth = 1; ctx.beginPath();
  for (let k = -cs; k < w + cs; k += Math.max(5, cs / 3)) { ctx.moveTo(x + k, y + cs); ctx.lineTo(x + k + cs, y); }
  ctx.stroke(); ctx.restore();
  ctx.strokeStyle = 'rgba(45,38,32,.22)'; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, w - 1, cs - 1);
}
// zugenommene Masche außerhalb des Musters: hellgrün
function drawExtCell(ctx, x, y, cs, key, view) {
  ctx.fillStyle = '#e6f2dc'; ctx.fillRect(x, y, cs, cs);
  ctx.strokeStyle = 'rgba(45,38,32,.3)'; ctx.lineWidth = 1; ctx.strokeRect(Math.round(x) + .5, Math.round(y) + .5, cs - 1, cs - 1);
  if (view !== 'col') drawGlyph(ctx, key, x, y, cs, '#2d2620');
}
// Umschlag auf der Linie zwischen zwei Maschen
function drawIns(ctx, x, ym, cs) {
  ctx.beginPath(); ctx.arc(x, ym, Math.max(3, cs * .27), 0, Math.PI * 2);
  ctx.fillStyle = '#fff'; ctx.fill();
  ctx.lineWidth = Math.max(1.4, cs * .08); ctx.strokeStyle = '#2d2620'; ctx.stroke();
}
function pill(ctx, x, y, h, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x, y, h.w, h.h, 6) : ctx.rect(x, y, h.w, h.h); ctx.fill();
}
function glyphCanvas(key, size = 30, cable = null) {
  const cv = document.createElement('canvas');
  const d = DPR();
  if (cable && cable.custom) {               // eigenes Zeichen: echte quadratische Kästchen
    const cs = Math.min(size, Math.floor(120 / cable.w)), w = cs * cable.w;
    cv.width = w * d; cv.height = cs * d; cv.style.width = w + 'px'; cv.style.height = cs + 'px';
    const ctx = cv.getContext('2d'); ctx.scale(d, d);
    drawCustom(ctx, 0, 0, cs, cusDef(cable.custom) || cable.def, cable.w, '#fff', '#2d2620', true);
    ctx.strokeStyle = '#2d2620'; ctx.lineWidth = 1; ctx.strokeRect(.5, .5, w - 1, cs - 1);
    return cv;
  }
  const w = cable ? size * Math.min(cable.w, 4) / 1.4 : size;
  cv.width = w * d; cv.height = size * d;
  cv.style.width = w + 'px'; cv.style.height = size + 'px';
  const ctx = cv.getContext('2d'); ctx.scale(d, d);
  if (cable) drawCable(ctx, 0, 0, w / cable.w, { ...cable }, '#fff', '#2d2620', true);
  else {
    ctx.fillStyle = key === 'ns' ? '#b9b2aa' : '#fff'; ctx.fillRect(0, 0, size, size);
    drawGlyph(ctx, key, 0, 0, size, '#2d2620');
  }
  return cv;
}
// kleine Vorschau eines Musters (Farben/Struktur)
function patThumb(cv, p) {
  const ctx = cv.getContext('2d'), S = cv.width, cs = Math.min(S / p.w, S / p.h);
  const ox = (S - p.w * cs) / 2, oy = (S - p.h * cs) / 2;
  ctx.clearRect(0, 0, S, S);
  for (let r = 0; r < p.h; r++) for (let c = 0; c < p.w; c++) {
    const s = p.sym[r][c];
    let f = cellBg(p, r, c, 'both');
    if (f === '#ffffff') f = s === 'p' ? '#e3d8cb' : (s === 'cable' || s === 'cov') ? '#c9a27e' : '#fffdf9';
    ctx.fillStyle = f; ctx.fillRect(ox + c * cs, oy + (p.h - 1 - r) * cs, Math.ceil(cs), Math.ceil(cs));
  }
}
// Vorschau der ganzen Anordnung (Muster nebeneinander, nach oben wiederholt)
// labels: große Übersicht im Projekt (Namen, Reihennummern, Start-Markierung, Auswahl)
function layoutThumb(cv, pr, { labels = false, maxCell = 10, sel = -1 } = {}) {
  const ctx = cv.getContext('2d');
  const li = layItems(pr);
  const items = li.items.map(s => ({ it: s.it, idx: s.idx, p: s.plain ? null : s.p, w: s.p.w, ext: s.ext }));
  const total = items.reduce((a, s) => a + s.w, 0);
  const hMax = Math.max(8, ...items.filter(s => s.p).map(s => s.p.h));
  const maxOff = Math.max(0, ...items.map(s => Math.abs(s.it.off || 0)));
  const shp = li.shape, stp = labels ? stopOf(pr) : { on: false };
  const rows = !labels ? hMax : stp.on ? Math.min(160, stp.i + 1) : Math.min(shp.on ? 120 : 64, Math.max(hMax * 2, hMax + maxOff + 2, shp.on ? shp.rows + 6 : 0));
  const d = DPR(), gut = labels ? 22 : 0;
  const W = cv.parentElement && labels ? Math.max(cv.parentElement.clientWidth - 16 - gut, 200) : cv.width;
  const cs = labels ? clamp(Math.floor(W / Math.max(total, 1)), 3, maxCell) : Math.min(cv.width / Math.max(total, 1), cv.height / rows);
  const top = labels ? 18 : 0;
  if (labels) {
    const cw = Math.max(total * cs, 10) + gut, ch = rows * cs + top + 4;
    cv.width = cw * d; cv.height = ch * d; cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }
  ctx.clearRect(0, 0, cv.width, cv.height);
  const geo = { segs: [], cs, ox: 0 };
  if (!total) return geo;
  const ox = labels ? gut : (cv.width - total * cs) / 2, oy = labels ? top : (cv.height - rows * cs) / 2;
  geo.ox = ox;
  let x = 0;
  for (const s of items) {
    for (let i = 0; i < rows; i++) for (let c = 0; c < s.w; c++) {
      let f;
      if (!s.p) f = s.it.s === 'p' ? '#e3d8cb' : '#fffdf9';
      else {
        const r = rowAtOff(s.p, i, offOf(pr, s.it)).r, sy = s.p.sym[r][c];
        f = cellBg(s.p, r, c, 'both');
        if (f === '#ffffff') f = sy === 'p' ? '#e3d8cb' : (sy === 'cable' || sy === 'cov') ? '#c9a27e' : '#fffdf9';
      }
      if (labels && shp.on) { if (x + c < shp.lo(i) || x + c >= shp.hi(i)) continue; if (pr.form.edgeSym !== '' && (x + c < shp.lo(i) + shp.edge || x + c >= shp.hi(i) - shp.edge)) f = '#b9aa9b'; }
      ctx.fillStyle = f; ctx.fillRect(ox + (x + c) * cs, oy + (rows - 1 - i) * cs, Math.ceil(cs), Math.ceil(cs));
    }
    geo.segs.push({ idx: s.it.kind === 'pat' && !s.ext ? s.idx : -1, at: s.ext ? -1 : s.idx, x0: ox + x * cs, x1: ox + (x + s.w) * cs });
    if (labels) {
      ctx.strokeStyle = '#2d2620'; ctx.lineWidth = 1; ctx.strokeRect(ox + x * cs + .5, oy + .5, s.w * cs - 1, rows * cs - 1);
      // Start-Markierung: hier beginnt Musterreihe 1 (bei verschobenen Mustern)
      if (s.p && !s.ext && s.it.off && !(pr.cont && (pr.cont.base || pr.cont.join))) {
        for (let i = 0; i < rows; i++) {
          const rr = rowAtOff(s.p, i, s.it.off);
          if (rr.r === 0 && rr.sat === 0) {
            const y = oy + (rows - i) * cs;
            ctx.fillStyle = '#e4572e'; ctx.fillRect(ox + x * cs, y - 1.5, s.w * cs, 3);
          }
        }
      }
      const name = s.ext ? '' : s.p ? s.p.name : `${s.it.n}${s.it.s === 'p' ? ' li' : ' re'}`;
      ctx.fillStyle = '#2d2620'; ctx.font = `11px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const maxW = s.w * cs - 2;
      let t = name; while (t.length > 1 && ctx.measureText(t).width > maxW) t = t.slice(0, -1);
      if (maxW > 8) ctx.fillText(t, ox + (x + s.w / 2) * cs, 9);
      if (s.idx === sel && !s.ext) { ctx.strokeStyle = '#e4572e'; ctx.lineWidth = 3; ctx.strokeRect(ox + x * cs - 1.5, oy - 1.5, s.w * cs + 3, rows * cs + 3); }
    }
    x += s.w;
  }
  if (labels) {   // Reihennummern links
    ctx.fillStyle = '#8a7d70'; ctx.font = `10px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    const step = cs >= 9 ? 2 : 4;
    for (let i = 0; i < rows; i++) if (rowNo(pr, i) % step === 0 || i === 0) ctx.fillText(rowNo(pr, i), gut - 4, oy + (rows - 1 - i) * cs + cs / 2);
  }
  return geo;
}

/* ---------- Ansichten: Grundgerüst (Größe, Zoom, Touch) ---------- */
const imgCache = { src: null, el: null };
function getImg(p, onload) {
  if (!p.img) return null;
  if (imgCache.src !== p.img) {
    imgCache.src = p.img; imgCache.el = new Image();
    imgCache.el.onload = onload; imgCache.el.src = p.img;
  }
  return imgCache.el.complete && imgCache.el.naturalWidth ? imgCache.el : null;
}

class ViewBase {
  constructor(wrap, cv, isEdit) {
    this.wrap = wrap; this.cv = cv; this.isEdit = isEdit;
    this.ctx = cv.getContext('2d');
    this.M = { l: 32, r: 32, t: 8, b: 24 };
    this.W = 0; this.H = 0; this.raf = 0;
    new ResizeObserver(() => this.resize()).observe(wrap);
    this.pointers();
  }
  resize() {
    const r = this.wrap.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const d = DPR();
    const changed = this.W && Math.abs(r.width - this.W) > 40; // iPad gedreht → neu einpassen
    this.W = r.width; this.H = r.height;
    this.cv.width = Math.round(r.width * d); this.cv.height = Math.round(r.height * d);
    if (this.ok() && (!this.v || changed || !this.v.w0 || Math.abs(this.v.w0 - r.width) > 40)) this.fit();
    this.drawNow();
  }
  get cw() { return this.W - this.M.l - this.M.r; }
  get ch() { return this.H - this.M.t - this.M.b; }
  colX(c) { return this.M.l + this.v.ox + c * this.v.cs; }
  zoomBy(f, cx = this.M.l + this.cw / 2, cy = this.M.t + this.ch / 2) {
    const v = this.v, cs = clamp(v.cs * f, 5, 90);
    const px = (cx - this.M.l - v.ox) / v.cs, py = (cy - this.M.t - v.oy) / v.cs;
    v.cs = cs; v.ox = cx - this.M.l - px * cs; v.oy = cy - this.M.t - py * cs;
    this.draw(); saveSoon();
  }
  draw() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.drawNow(); }); }
  /* Touch: 1 Finger = schieben/malen/antippen, 2 Finger = zoomen */
  pointers() {
    const cv = this.cv, pts = new Map();
    let g = null;
    const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.addEventListener('pointerdown', e => {
      if (!this.ok() || !this.v) return;
      cv.setPointerCapture(e.pointerId);
      const q = pos(e); pts.set(e.pointerId, q);
      if (pts.size === 1) {
        g = { type: 'one', sx: q.x, sy: q.y, ox: this.v.ox, oy: this.v.oy, t0: Date.now(), moved: false, paint: false, mv: this.isEdit ? null : Basis.grab(this, q.x, q.y) };
        if (this.isEdit && editMode !== 'pan') { g.paint = true; Editor.strokeStart(); Editor.paintLine(this, q.x, q.y); }
      } else if (pts.size === 2) {
        if (g && g.paint) Editor.strokeCancel();
        const [a, b] = [...pts.values()];
        g = { type: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, cs0: this.v.cs, m0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, ox0: this.v.ox, oy0: this.v.oy };
      }
    });
    cv.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId) || !g) return;
      const q = pos(e); pts.set(e.pointerId, q);
      const v = this.v;
      if (g.type === 'one') {
        const dx = q.x - g.sx, dy = q.y - g.sy;
        if (Math.abs(dx) + Math.abs(dy) > 7) g.moved = true;
        if (g.paint) { if (tool.kind !== 'cab') Editor.paintLine(this, q.x, q.y); return; }
        if (g.mv) { if (g.moved) Basis.drag(g.mv, Math.round(dx / v.cs), -Math.round(dy / v.cs)); return; }
        if (g.moved) { v.ox = g.ox + dx; v.oy = g.oy + dy; this.draw(); }
      } else if (g.type === 'pinch' && pts.size >= 2) {
        const [a, b] = [...pts.values()];
        const dd = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const cs = clamp(g.cs0 * dd / g.d0, 5, 90);
        const px = (g.m0.x - this.M.l - g.ox0) / g.cs0, py = (g.m0.y - this.M.t - g.oy0) / g.cs0;
        v.cs = cs; v.ox = m.x - this.M.l - px * cs; v.oy = m.y - this.M.t - py * cs;
        this.draw();
      }
    });
    const end = e => {
      if (!pts.has(e.pointerId)) return;
      const q = pts.get(e.pointerId);
      pts.delete(e.pointerId);
      if (g && g.type === 'one') {
        if (g.paint) Editor.strokeEnd();
        else if (!g.moved && Date.now() - g.t0 < 450 && !this.isEdit && Knit.editing) Knit.paint(this.hit(q.x, q.y));
        else if (!g.moved && Date.now() - g.t0 < 450 && !this.isEdit) {
          // Doppelklick/Doppeltipp (selbst erkannt, klappt mit Maus und Finger)
          const now = Date.now(), lt = this.lastTap;
          if (lt && now - lt.t < 400 && Math.hypot(q.x - lt.x, q.y - lt.y) < 25) { this.lastTap = null; Knit.dbl(this.hit(q.x, q.y)); }
          else { this.lastTap = { t: now, x: q.x, y: q.y }; Knit.tap(this.hit(q.x, q.y)); }
        }
      }
      if (pts.size === 0) { g = null; saveSoon(); }
      else if (g && g.type === 'pinch') g = { type: 'none' };
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('wheel', e => {
      e.preventDefault();
      if (!this.ok() || !this.v) return;
      if (e.ctrlKey) { const q = pos(e); this.zoomBy(Math.exp(-e.deltaY * 0.01), q.x, q.y); }
      else { this.v.ox -= e.deltaX; this.v.oy -= e.deltaY; this.draw(); saveSoon(); }
    }, { passive: false });
  }
}

/* ---------- Editor-Ansicht: ein Muster ---------- */
class EditView extends ViewBase {
  constructor(wrap, cv) { super(wrap, cv, true); }
  ok() { return !!curPat; }
  get p() { return curPat; }
  get v() { return curPat ? curPat.ve : null; }
  set v(x) { curPat.ve = x; }
  rowY(r) { return this.M.t + this.v.oy + (this.p.h - 1 - r) * this.v.cs; }
  cellAt(sx, sy) {
    const p = this.p, { cs, ox, oy } = this.v;
    if (sx < this.M.l || sx > this.W - this.M.r || sy < this.M.t || sy > this.H - this.M.b) return null;
    const c = Math.floor((sx - this.M.l - ox) / cs);
    const r = p.h - 1 - Math.floor((sy - this.M.t - oy) / cs);
    const bx = Math.round((sx - this.M.l - ox) / cs), nearLine = Math.abs((sx - this.M.l - ox) / cs - bx) < 0.3;
    return (c >= 0 && c < p.w && r >= 0 && r < p.h) ? { r, c, bx, nearLine } : null;
  }
  fit() {
    const p = this.p; if (!p || !this.W) return;
    const m = edgeMask(p), W = p.w + m.extL + m.extR;
    const cs = clamp(Math.floor(Math.min(this.cw / W, this.ch / p.h)), 6, 40);
    this.v = { cs, ox: Math.max(0, (this.cw - W * cs) / 2) + m.extL * cs, oy: Math.max(0, (this.ch - p.h * cs) / 2), w0: this.W };
    this.extKey = m.extL + ',' + m.extR;
  }
  drawNow() {
    const p = this.p; if (!p || !this.W || !this.v) return;
    const ctx = this.ctx, d = DPR(), M = this.M, { cs, ox, oy } = this.v;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = '#f6f1ea'; ctx.fillRect(0, 0, this.W, this.H);
    const top = p.h - 1;
    const c0 = clamp(Math.floor(-ox / cs), 0, p.w - 1), c1 = clamp(Math.floor((this.cw - ox) / cs), 0, p.w - 1);
    const dHi = clamp(top - Math.floor(-oy / cs), 0, top), dLo = clamp(top - Math.floor((this.ch - oy) / cs), 0, top);
    const gx = this.colX(0), gy = this.rowY(top), gw = p.w * cs, gh = p.h * cs;
    const mask = edgeMask(p), eL = mask.extL, eR = mask.extR;
    const fx = this.colX(-eL), fw = (p.w + eL + eR) * cs;
    const ec0 = clamp(Math.floor(-ox / cs), -eL, p.w - 1 + eR), ec1 = clamp(Math.floor((this.cw - ox) / cs), -eL, p.w - 1 + eR);

    ctx.save();
    ctx.beginPath(); ctx.rect(M.l, M.t, this.cw, this.ch); ctx.clip();
    const spans = [];
    for (let r = dLo; r <= dHi; r++) {
      const y = this.rowY(r);
      for (let c = c0; c <= c1; c++) {
        const s = p.sym[r][c];
        if (s === 'cov' || masked(mask, p, r, c)) continue;
        const x = this.colX(c), bg = cellBg(p, r, c, 'both');
        if (s === 'cable') { spans.push([x, y, p.cab[r + ',' + c], bg]); continue; }
        ctx.fillStyle = bg; ctx.fillRect(x, y, cs, cs);
        if (s !== 'ns') drawGlyph(ctx, s, x, y, cs, inkFor(bg));
      }
      if (p.sym[r][c0] === 'cov') {
        let cc = c0; while (cc > 0 && p.sym[r][cc] === 'cov') cc--;
        if (p.sym[r][cc] === 'cable') spans.push([this.colX(cc), y, p.cab[r + ',' + cc], cellBg(p, r, cc, 'both')]);
      }
      for (let c = ec0; c <= ec1; c++) {
        if ((c >= 0 && c < p.w) || masked(mask, p, r, c)) continue;
        drawExtCell(ctx, this.colX(c), y, cs, extSym(p, r, c), 'both');
      }
    }
    // Vorlagenbild
    const img = getImg(p, () => this.draw());
    if (img) {
      const cr = p.crop, iw = img.naturalWidth, ih = img.naturalHeight;
      const sx = iw * cr.l / 100, sy = ih * cr.t / 100;
      const sw = Math.max(1, iw * (1 - (cr.l + cr.r) / 100)), sh = Math.max(1, ih * (1 - (cr.t + cr.b) / 100));
      ctx.globalAlpha = p.imgOp; ctx.drawImage(img, sx, sy, sw, sh, gx, gy, gw, gh); ctx.globalAlpha = 1;
    }
    // Rasterlinien
    ctx.beginPath();
    for (let c = c0; c <= c1 + 1; c++) { const x = Math.round(this.colX(c)) + .5; ctx.moveTo(x, gy); ctx.lineTo(x, gy + gh); }
    for (let r = dLo - 1; r <= dHi; r++) { const y = Math.round(this.rowY(r)) + .5; ctx.moveTo(gx, y); ctx.lineTo(gx + gw, y); }
    ctx.strokeStyle = 'rgba(45,38,32,.22)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath();
    for (let c = c0; c <= c1 + 1; c++) if (c % 10 === 0) { const x = Math.round(this.colX(c)) + .5; ctx.moveTo(x, gy); ctx.lineTo(x, gy + gh); }
    for (let r = 0; r <= p.h; r += 10) { const y = Math.round(this.rowY(r - 1)) + .5; ctx.moveTo(gx, y); ctx.lineTo(gx + gw, y); }
    ctx.strokeStyle = 'rgba(45,38,32,.5)'; ctx.stroke();
    for (const [x, y, c, bg] of spans) if (c) drawSpan(ctx, x, y, cs, c, bg, inkFor(bg), true);
    for (let r = dLo; r <= dHi; r++) {
      const y = this.rowY(r);
      if (mask.L[r] > 0) drawHatch(ctx, this.colX(0), y, mask.L[r] * cs, cs);
      if (mask.R[r] > 0) drawHatch(ctx, this.colX(p.w - mask.R[r]), y, mask.R[r] * cs, cs);
    }
    ctx.strokeStyle = '#2d2620'; ctx.lineWidth = 1.5; ctx.strokeRect(gx, gy, gw, gh);
    const insR = insByRow(p);
    for (let r = dLo; r <= dHi; r++) for (const c of insR[r] || []) drawIns(ctx, this.colX(c), this.rowY(r) + cs / 2, cs);
    ctx.restore();

    // Ränder: links Reihennummer, rechts Maschenzahl (blau), unten Maschennummer
    ctx.fillStyle = '#f6f1ea';
    ctx.fillRect(0, 0, M.l, this.H); ctx.fillRect(this.W - M.r, 0, M.r, this.H); ctx.fillRect(0, this.H - M.b, this.W, M.b);
    const step = cs >= 16 ? 1 : cs >= 9 ? 2 : 5;
    const lx = clamp(fx - M.l / 2 - 1, M.l / 2, this.W - M.r / 2), rx = clamp(fx + fw + M.r / 2 + 1, M.l / 2, this.W - M.r / 2);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    // Maschenzahl rechts nur, wenn sie sich durch Ab-/Zunahmen ändert (sonst verwirrend)
    const counts = [...Array(p.h).keys()].map(r => stitchCount(p, mask, r));
    const anyChange = counts.some(n => n !== counts[0]);
    for (let r = dLo; r <= dHi; r++) {
      const y = this.rowY(r) + cs / 2;
      if ((r + 1) % step === 0 || r === 0) { ctx.fillStyle = '#8a7d70'; ctx.font = `12px ${FONT}`; ctx.fillText(r + 1, lx, y); }
      if (!anyChange || (r > 0 && counts[r] === counts[r - 1])) continue;
      ctx.fillStyle = '#2d6a8a'; ctx.font = `bold 11px ${FONT}`; ctx.fillText(counts[r], rx, y);
    }
    if (anyChange) { ctx.fillStyle = '#2d6a8a'; ctx.font = `9px ${FONT}`; ctx.fillText('Mas.', rx, Math.max(M.t + 6, gy - 8)); }
    const ny = Math.min(gy + gh + 12, this.H - 12);
    ctx.fillStyle = '#f6f1ea'; ctx.fillRect(M.l, ny - 10, this.cw, 20);
    ctx.fillStyle = '#8a7d70'; ctx.font = `11px ${FONT}`;
    for (let c = c0; c <= c1; c++) {
      const n = stitchNo(p, c);
      if (n % step !== 0 && n !== 1) continue;
      const x = this.colX(c) + cs / 2;
      if (x >= M.l && x <= this.W - M.r) ctx.fillText(n, x, ny);
    }
  }
}

/* ---------- Strick-Ansicht: alle Muster nebeneinander, endlos nach oben ---------- */
class KnitView extends ViewBase {
  constructor(wrap, cv) { super(wrap, cv, false); }
  ok() { return !!cur && screenNow === 'knit'; }
  get v() { return cur ? cur.vk : null; }
  set v(x) { cur.vk = x; }
  // Anzeigereihe = absolute Reihe d (0 = erste Reihe, wächst nach oben)
  rowY(d) { return this.M.t + this.v.oy - d * this.v.cs; }
  get dMin() { return startAbs(cur); }
  get dMax() { const T = projectTotal(cur); return isFinite(T) ? Math.max(T - 1, cur.abs) : cur.abs + 500; }
  fit() {
    const pr = cur; if (!pr || !this.W) return;
    const lay = knitLayout(pr, Math.max(0, pr.abs) + 60), W = Math.max(lay.total, 1);
    const cs = clamp(Math.floor(this.cw / W), 12, 46);
    this.v = { cs, ox: Math.max(0, (this.cw - W * cs) / 2), oy: 0, w0: this.W };
    this.placeRow(pr.abs, this.H * 0.62);
  }
  placeRow(d, sy) { const v = this.v; v.oy = sy - v.cs / 2 - this.M.t + d * v.cs; }
  hit(sx, sy) {
    if (!this.v || !this.lay) return null;
    const { cs, ox, oy } = this.v;
    if (sx < this.M.l || sx > this.W - this.M.r || sy < this.M.t || sy > this.H - this.M.b) return null;
    const d = Math.ceil((this.M.t + oy - sy) / cs);
    const fx = (sx - this.M.l - ox) / cs, gc = Math.floor(fx), bx = Math.round(fx);
    if (d < this.dMin || d > this.dMax || gc < 0 || gc >= this.lay.total) return null;
    return { d, gc, bx, nearLine: Math.abs(fx - bx) < 0.3 };
  }
  drawNow() {
    const pr = cur; if (!pr || !this.W || !this.v) return;
    const ctx = this.ctx, dpr = DPR(), M = this.M, { cs, ox, oy } = this.v;
    const view = pr.view, active = pr.abs, ws = isWS(pr), dMax = this.dMax, dMin = this.dMin;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#f6f1ea'; ctx.fillRect(0, 0, this.W, this.H);
    const dHi = clamp(Math.floor(oy / cs) + 1, dMin, dMax), dLo = clamp(Math.ceil((oy - this.ch) / cs) - 1, dMin, dMax), pLo = Math.max(0, dLo);
    const lay = this.lay = knitLayout(pr, Math.max(dHi, active, 0) + 3);
    const total = lay.total;
    if (!total) return;
    const gc0 = clamp(Math.floor(-ox / cs), 0, total - 1), gc1 = clamp(Math.floor((this.cw - ox) / cs), 0, total - 1);
    const fx = this.colX(0), fw = total * cs, gTop = this.rowY(dMax), gBot = this.rowY(dMin) + cs, pBot = this.rowY(0) + cs;

    ctx.save();
    ctx.beginPath(); ctx.rect(M.l, M.t, this.cw, this.ch); ctx.clip();
    // Zellen
    const spans = [], edits = [];
    for (let dd = pLo; dd <= dHi; dd++) {
      const y = this.rowY(dd), wsRow = ws && dd === active;
      for (const sg of lay.segs) {
        if (sg.end <= gc0 || sg.start > gc1) continue;
        const a = Math.max(sg.start, gc0), b = Math.min(sg.end - 1, gc1);
        const p = sg.p, r = rowAtOff(p, dd, sg.off).r, m = sg.m, o = sg.ed && sg.ed.s;
        for (let gc = a; gc <= b; gc++) {
          const c = gc - sg.x0, x = this.colX(gc), ov = o ? o[dd + ',' + c] : undefined;
          if (!lay.vis(dd, gc)) continue;
          if (ov === undefined && lay.edge(dd, gc)) {   // mitwandernde Randmasche
            ctx.fillStyle = '#fff'; ctx.fillRect(x, y, cs, cs);
            if (view !== 'col') drawGlyph(ctx, wsRow ? SYM[lay.edgeSym].ws : lay.edgeSym, x, y, cs, '#2d2620');
            continue;
          }
          if (c < 0 || c >= p.w) {                      // Platz für Zunahmen
            if (!masked(m, p, dd, c)) {
              const s = ov !== undefined ? ov : extSym(p, r, c);
              drawExtCell(ctx, x, y, cs, wsRow ? SYM[s].ws : s, view);
              if (ov !== undefined) edits.push([x, y]);
            }
            continue;
          }
          if (masked(m, p, dd, c)) continue;
          if (ov !== undefined) {                       // Einzeländerung (Pinsel) – nur in dieser Reihe
            const bg = ov === 'ns' ? '#b9b2aa' : cellBg(p, r, c, view);
            ctx.fillStyle = bg; ctx.fillRect(x, y, cs, cs);
            if (view !== 'col' && ov !== 'ns') drawGlyph(ctx, wsRow ? SYM[ov].ws : ov, x, y, cs, inkFor(bg));
            edits.push([x, y]);
            continue;
          }
          const s = lay.sym(dd, sg, c, p.sym[r][c]);
          if (lay.shape.on && (s === 'cable' || s === 'cov')) {   // Zopf erst, wenn alle seine Maschen da sind
            let cc = c; while (cc > 0 && p.sym[r][cc] === 'cov') cc--;
            const df = p.cab[r + ',' + cc];
            if (df && !lay.fits(dd, sg.x0 + cc, df.w)) {
              const bg = cellBg(p, r, c, view); ctx.fillStyle = bg; ctx.fillRect(x, y, cs, cs);
              if (view !== 'col') drawGlyph(ctx, wsRow ? 'p' : 'k', x, y, cs, inkFor(bg));
              continue;
            }
          }
          if (s === 'cov') {
            if (gc === a) { let cc = c; while (cc > 0 && p.sym[r][cc] === 'cov') cc--; if (p.sym[r][cc] === 'cable') spans.push([this.colX(sg.x0 + cc), y, p.cab[r + ',' + cc], cellBg(p, r, cc, view)]); }
            continue;
          }
          const bg = cellBg(p, r, c, view);
          if (s === 'cable') { spans.push([x, y, p.cab[r + ',' + c], bg]); continue; }
          ctx.fillStyle = bg; ctx.fillRect(x, y, cs, cs);
          if (view !== 'col' && s !== 'ns') drawGlyph(ctx, wsRow ? SYM[s].ws : s, x, y, cs, inkFor(bg));
        }
      }
    }
    // Rasterlinien
    ctx.beginPath();
    for (let gc = gc0; gc <= gc1 + 1; gc++) { const x = Math.round(this.colX(gc)) + .5; ctx.moveTo(x, gTop); ctx.lineTo(x, pBot); }
    for (let dd = pLo; dd <= dHi + 1; dd++) { const y = Math.round(this.rowY(dd) + cs) + .5; ctx.moveTo(fx, y); ctx.lineTo(fx + fw, y); }
    ctx.strokeStyle = 'rgba(45,38,32,.22)'; ctx.lineWidth = 1; ctx.stroke();
    for (const [x, y, c, bg] of spans) if (c) drawSpan(ctx, x, y, cs, c, bg, inkFor(bg), view !== 'col');
    // weggefallene Maschen (grau) bzw. leerer Platz außerhalb
    for (let dd = pLo; dd <= dHi; dd++) {
      const y = this.rowY(dd);
      for (const sg of lay.segs) {
        const p = sg.p, L = sg.m.L[dd], R = sg.m.R[dd];
        if (L > 0) drawHatch(ctx, this.colX(sg.x0), y, L * cs, cs);
        if (R > 0) drawHatch(ctx, this.colX(sg.x0 + p.w - R), y, R * cs, cs);
        const emptyL = (sg.x0 - sg.start) - Math.max(0, -L), emptyR = (sg.end - sg.x0 - p.w) - Math.max(0, -R);
        ctx.fillStyle = '#f6f1ea';
        if (emptyL > 0) ctx.fillRect(this.colX(sg.start), y - .5, emptyL * cs, cs + 1);
        if (emptyR > 0) ctx.fillRect(this.colX(sg.end - emptyR), y - .5, emptyR * cs, cs + 1);
      }
    }
    // Trennlinien zwischen den Mustern + Linie, wo ein Mustersatz neu beginnt
    ctx.beginPath();
    for (const sg of lay.segs) for (const gx of [sg.start, sg.end]) { if (sg.ext && !sg.plain && gx === (sg.ext === 'L' ? sg.end : sg.start)) continue; const x = Math.round(this.colX(gx)) + .5; ctx.moveTo(x, gTop); ctx.lineTo(x, pBot); }
    ctx.strokeStyle = '#2d2620'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.lineWidth = 1;
    ctx.beginPath();
    for (const sg of lay.segs) {
      if (sg.plain) continue;
      for (let dd = Math.max(1, dLo); dd <= dHi + 1; dd++) {
        if (rowAtOff(sg.p, dd, sg.off).r !== rowAtOff(sg.p, dd - 1, sg.off).r + 1) { const y = Math.round(this.rowY(dd - 1)) + .5; ctx.moveTo(this.colX(sg.start), y); ctx.lineTo(this.colX(sg.end), y); }
      }
    }
    ctx.strokeStyle = '#2d6a8a'; ctx.lineWidth = 2.5; ctx.setLineDash([8, 5]); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
    // Umschläge
    for (const sg of lay.segs) {
      const insR = insByRow(sg.p), ey = sg.ed ? editsByRow(sg.ed).y : {};
      for (let dd = pLo; dd <= dHi; dd++) {
        const see = c => !lay.shape.on || (sg.x0 + c >= lay.lo(dd) && sg.x0 + c <= lay.hi(dd));
        for (const c of (insR[rowAtOff(sg.p, dd, sg.off).r] || []).filter(c => see(c) && lay.ins(dd, sg, c))) drawIns(ctx, this.colX(sg.x0 + c), this.rowY(dd) + cs / 2, cs);
        for (const c of (ey[dd] || []).filter(see)) { drawIns(ctx, this.colX(sg.x0 + c), this.rowY(dd) + cs / 2, cs); edits.push([this.colX(sg.x0 + c) - cs / 2, this.rowY(dd)]); }
      }
    }
    // Einzeländerungen markieren: kleines oranges Dreieck oben rechts im Kästchen
    ctx.fillStyle = '#e4572e';
    for (const [x, y] of edits) { ctx.beginPath(); ctx.moveTo(x + cs, y); ctx.lineTo(x + cs, y + cs * .38); ctx.lineTo(x + cs - cs * .38, y); ctx.closePath(); ctx.fill(); }
    // Form: was außerhalb liegt, abdecken; Zu-/Abnahmen der Form markieren
    if (lay.shape.on) {
      for (let dd = pLo; dd <= dHi; dd++) {
        const y = this.rowY(dd), xl = this.colX(lay.lo(dd)), xr = this.colX(lay.hi(dd));
        ctx.fillStyle = '#f6f1ea';
        if (lay.lo(dd) > 0) ctx.fillRect(fx - 2, y - 1, xl - fx + 2, cs + 2);
        if (lay.hi(dd) < total) ctx.fillRect(xr + 1, y - 1, fx + fw - xr + 2, cs + 2);
      }
      ctx.strokeStyle = '#2d2620'; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let dd = pLo; dd <= dHi; dd++) { const y = this.rowY(dd); for (const x of [lay.lo(dd), lay.hi(dd)]) { const X = Math.round(this.colX(x)) + .5; ctx.moveTo(X, y); ctx.lineTo(X, y + cs); } }
      ctx.stroke();
      if (view !== 'col') for (let dd = pLo; dd <= dHi; dd++) {
        const e = lay.shape.ev(dd); if (!e) continue;
        for (const [n, gx] of [[e.l, lay.lo(dd) + lay.shape.edge], [e.r, lay.hi(dd) - lay.shape.edge]]) if (n) FormUI.mark(ctx, this.colX(gx), this.rowY(dd) + cs / 2, cs, n, FormUI.leanAt(pr, gx === lay.lo(dd) + lay.shape.edge));
      }
    }
    // Reihen vor dem Muster
    for (let dd = dLo; dd <= Math.min(-1, dHi); dd++) FormUI.drawPre(this, ctx, lay, dd, edits, ws && dd === active);
    // Blass machen: fertig = stark, kommend = leicht; aktive Reihe kräftig umrandet
    const ay = this.rowY(active);
    ctx.fillStyle = 'rgba(246,241,234,.5)'; ctx.fillRect(fx - cs, gTop - 2, fw + 2 * cs, ay - gTop + 2);
    ctx.fillStyle = 'rgba(246,241,234,.82)'; ctx.fillRect(fx - cs, ay + cs, fw + 2 * cs, gBot - ay - cs + 2);
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#e4572e'; ctx.strokeRect(this.colX(lay.lo(Math.max(0, active))) - 2, ay - 2, (lay.hi(Math.max(0, active)) - lay.lo(Math.max(0, active))) * cs + 4, cs + 4);
    FormUI.drawLines(this, ctx, lay, gTop);
    // per Doppelklick ausgewähltes Muster (zum Hoch-/Runterschieben): kräftig umrahmt
    const selSg = lay.segs.find(s => s.idx === Knit.sel && !s.plain && !s.ext);
    if (selSg) {
      const x0 = this.colX(selSg.start), w = (selSg.end - selSg.start) * cs, y0 = Math.max(gTop, M.t - 4), y1 = Math.min(gBot, this.H);
      ctx.fillStyle = 'rgba(45,106,138,.10)'; ctx.fillRect(x0, y0, w, y1 - y0);
      ctx.lineWidth = 3; ctx.strokeStyle = '#2d6a8a'; ctx.setLineDash([10, 6]); ctx.strokeRect(x0 - 1.5, y0, w + 3, y1 - y0); ctx.setLineDash([]);
      // Start (Musterreihe 1) markieren
      for (let dd = pLo; dd <= dHi; dd++) {
        const rr = rowAtOff(selSg.p, dd, selSg.off);
        if (rr.r === 0 && rr.sat === 0) { ctx.fillStyle = '#2d6a8a'; ctx.fillRect(x0, this.rowY(dd) + cs - 2, w, 4); }
      }
    }
    Basis.draw(this, ctx, lay);
    // Schildchen über der aktiven Reihe: welches Muster, welche Musterreihe
    if (active >= 0 && lay.segs.some(s => !s.plain)) {
      ctx.font = `bold 11px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const sg of lay.segs) {
        if (sg.plain || sg.ext || sg.end <= lay.lo(active) || sg.start >= lay.hi(active)) continue;
        const r = rowAtOff(sg.p, active, sg.off).r, wPx = (sg.end - sg.start) * cs;
        let t = `${sg.p.name} ${r + 1}/${sg.p.h}`;
        if (ctx.measureText(t).width > wPx - 6) t = `${r + 1}/${sg.p.h}`;
        if (ctx.measureText(t).width > wPx - 4) t = `${r + 1}`;
        const tw = ctx.measureText(t).width + 10, cx = this.colX(sg.start) + wPx / 2, y0 = ay - 22;
        pill(ctx, cx - tw / 2, y0, { w: tw, h: 17 }, '#2d6a8a');
        ctx.fillStyle = '#fff'; ctx.fillText(t, cx, y0 + 9);
      }
    }
    ctx.restore();

    // Ränder: Reihennummer (gesamt)
    ctx.fillStyle = '#f6f1ea';
    ctx.fillRect(0, 0, M.l, this.H); ctx.fillRect(this.W - M.r, 0, M.r, this.H); ctx.fillRect(0, this.H - M.b, this.W, M.b);
    const step = cs >= 16 ? 1 : cs >= 9 ? 2 : 5;
    const lx = clamp(fx - M.l / 2 - 1, M.l / 2, this.W - M.r / 2), rx = clamp(fx + fw + M.r / 2 + 1, M.l / 2, this.W - M.r / 2);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    for (let dd = dLo; dd <= dHi; dd++) {
      const y = this.rowY(dd) + cs / 2, isA = dd === active;
      const no = rowNo(pr, dd);
      if (!isA && no % step !== 0 && dd !== (pr.pre && pr.pre.length ? dMin + 1 : 0)) continue;
      if (!isA && dd < 0 && step > 1) continue;
      if (!no && !isA) continue;
      if (isA) for (const cx of [lx, rx]) pill(ctx, cx - M.l / 2 + 1, y - 11, { w: M.l - 3, h: 22 }, '#e4572e');
      ctx.fillStyle = isA ? '#fff' : '#8a7d70';
      ctx.font = `${isA ? 'bold ' : ''}12px ${FONT}`;
      ctx.fillText(no || '•', lx, y); ctx.fillText(no || '•', rx, y);
    }
  }
}

/* ---------- Bildschirme ---------- */
let screenNow = 'list';
function show(name) {
  screenNow = name;
  for (const s of ['list', 'lib', 'garn', 'proj', 'edit', 'knit', 'les', 'end']) $('#scr-' + s).hidden = s !== name;
  if (name === 'garn') { saveNow(); cur = null; curPat = null; libEdit = false; Garn.render(); }
  if (name === 'lib') { saveNow(); libEdit = true; cur = null; curPat = null; Lib.render(); }
  if (name === 'proj') libEdit = false;
  $('#info').hidden = true;
  if (name === 'knit') Knit.enter(); else if (name === 'les') { Lek.renderLes(); Wake.on(); } else Wake.off();
  if (name === 'edit') Editor.enter();
  if (name === 'proj') Proj.render();
  if (name === 'end') Pulli.enter();
  if (name === 'list') { saveNow(); cur = null; curPat = null; libEdit = false; List.render(); }
}
document.querySelectorAll('[data-act=home]').forEach(b => b.onclick = () => Lek.home());
// Zurück aus dem Editor: zur Bibliothek oder zum Projekt
document.querySelectorAll('[data-act=proj]').forEach(b => b.onclick = () => { saveNow(); show(libEdit ? 'lib' : Pulli.editing ? 'end' : 'proj'); });

/* ---------- Meine Muster (Bibliothek) ---------- */
const Lib = {
  folder: null,   // geöffneter Ordner (null = Übersicht)
  SYNC: 'rw-folders',
  // Der Ordner steht als Name am Muster (p.folder); nur leere Ordner brauchen die eigene Liste
  empties() { try { const a = JSON.parse(localStorage.getItem(this.SYNC) || '[]'); return Array.isArray(a) ? a.filter(x => typeof x === 'string' && x) : []; } catch (e) { return []; } },
  setEmpties(a) { localStorage.setItem(this.SYNC, JSON.stringify([...new Set(a)])); },
  folders() { return [...new Set([...this.empties(), ...library.map(p => p.folder).filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'de', { numeric: true })); },
  inFolder: f => library.filter(p => (p.folder || '') === (f || '')).sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true })),
  render() {
    const el = $('#lib-body'), f = this.folder, fs = this.folders(), list = this.inFolder(f);
    $('#lib-title').textContent = f || 'Meine Muster';
    $('#lib-home').textContent = f ? '‹ Meine Muster' : '‹ Projekte';
    $('#btn-libnew').textContent = f ? '+ Neues Muster' : '+ Neuer Ordner';
    const cards = list.map(p => `
      <div class="card" data-id="${esc(p.id)}"><canvas width="152" height="152"></canvas>
        <div class="meta"><b>${esc(p.name)}</b><small>${p.w} Maschen × ${p.h} Reihen</small></div>
        <div class="acts"><button class="btn primary" data-a="edit">Bearbeiten</button><button class="btn ghost" data-a="more">⋯</button></div>
      </div>`).join('');
    if (f) el.innerHTML = cards || '<div class="empty">Dieser Ordner ist noch leer.</div>';
    else {
      const can = projects.some(pr => this.patternsOf(pr).length);
      el.innerHTML = fs.map((n, k) => `
        <div class="card" data-f="${k}"><div class="fold-ic">📁</div>
          <div class="meta"><b>${esc(n)}</b><small>${this.inFolder(n).length} Muster</small></div>
          <div class="acts"><button class="btn primary" data-a="open">Öffnen</button><button class="btn ghost" data-a="more">⋯</button></div>
        </div>`).join('') + cards
        + (fs.length || list.length ? '' : '<div class="empty">Noch keine Muster gespeichert.</div>')
        + (can ? '<div class="lib-take"><button class="btn" id="lib-take">Muster aus einem Projekt übernehmen</button></div>' : '');
    }
    el.querySelectorAll('[data-f]').forEach(card => {
      const n = fs[+card.dataset.f];
      card.querySelector('[data-a=open]').onclick = card.querySelector('.fold-ic').onclick = () => { this.folder = n; this.render(); };
      card.querySelector('[data-a=more]').onclick = () => this.folderMenu(n);
    });
    el.querySelectorAll('[data-id]').forEach(card => {
      const p = library.find(x => x.id === card.dataset.id);
      patThumb(card.querySelector('canvas'), p);
      card.querySelector('[data-a=edit]').onclick = () => { curPat = p; libEdit = true; show('edit'); };
      card.querySelector('[data-a=more]').onclick = () => this.menu(p);
    });
    const take = el.querySelector('#lib-take'); if (take) take.onclick = () => this.takePicker();
  },
  menu(p) {
    const s = sheet(`<h3>${esc(p.name)}</h3><div class="menu-list">
      <button class="btn" data-m="ren">Umbenennen</button>
      <button class="btn" data-m="move">In einen Ordner verschieben</button>
      <button class="btn" data-m="dup">Duplizieren</button>
      <button class="btn danger" data-m="del">Löschen</button>
      <button class="btn ghost" data-close>Abbrechen</button></div>`);
    s.root.querySelectorAll('[data-m]').forEach(b => b.onclick = async () => {
      s.close();
      const m = b.dataset.m;
      if (m === 'ren') { const n = await ask('Neuer Name', { input: p.name, ok: 'Speichern' }); if (n && n.trim()) { p.name = n.trim(); await DB.put(p, 'lib'); this.render(); } }
      if (m === 'move') this.pickFolder('In welchen Ordner?', async f => { this.keep(p.folder); p.folder = f; await DB.put(p, 'lib'); this.render(); toast(f ? `In „${f}“ verschoben` : 'Liegt jetzt ohne Ordner'); }, { loose: true, not: p.folder || '' });
      if (m === 'dup') { const c = copyPattern(p); c.name = p.name + ' (Kopie)'; c.folder = p.folder || ''; library.push(c); await DB.put(c, 'lib'); this.render(); }
      if (m === 'del' && await ask(`„${p.name}“ aus Meine Muster löschen?`, { text: 'Kopien in deinen Projekten bleiben erhalten.', ok: 'Löschen', danger: true })) {
        this.keep(p.folder); await DB.del(p.id, 'lib'); library = library.filter(x => x.id !== p.id); this.render();
      }
    });
  },
  // Ordner bleibt bestehen, auch wenn sein letztes Muster geht
  keep(f) { if (f) this.setEmpties([...this.empties(), f]); },
  async newFolder(def = '') {
    const n = ((await ask('Neuer Ordner', { text: 'Zum Beispiel der Name deines Pullis.', input: def, ok: 'Anlegen' })) || '').trim();
    if (!n) return null;
    if (this.folders().includes(n)) { toast('Diesen Ordner gibt es schon', 2500); return null; }
    this.keep(n); return n;
  },
  folderMenu(n) {
    const s = sheet(`<h3>${esc(n)}</h3><div class="menu-list">
      <button class="btn" data-m="ren">Umbenennen</button>
      <button class="btn danger" data-m="del">Ordner auflösen</button>
      <button class="btn ghost" data-close>Abbrechen</button></div>`);
    s.root.querySelectorAll('[data-m]').forEach(b => b.onclick = async () => {
      s.close();
      const m = b.dataset.m, list = this.inFolder(n);
      let to = '';
      if (m === 'ren') {
        to = ((await ask('Neuer Name', { input: n, ok: 'Speichern' })) || '').trim();
        if (!to || to === n) return;
        if (this.folders().includes(to)) { toast('Diesen Ordner gibt es schon', 2500); return; }
      } else if (!await ask(`Ordner „${n}“ auflösen?`, { text: list.length ? `Die ${list.length} Muster darin bleiben erhalten und liegen danach ohne Ordner.` : 'Der Ordner ist leer.', ok: 'Auflösen', danger: true })) return;
      try {
        for (const p of list) { p.folder = to; await DB.put(p, 'lib'); }
        for (const pr of projects) if (pr.libFolder === n) { pr.libFolder = to; await DB.put(pr); }
        this.setEmpties([...this.empties().filter(x => x !== n), ...(to ? [to] : [])]);
      } catch (e) { toast('Speichern fehlgeschlagen: ' + e.message, 4000); }
      this.render();
    });
  },
  pickFolder(title, onPick, { loose = false, not = null, create = true, hint = '' } = {}) {
    const fs = this.folders().filter(f => f !== not), lo = loose && not !== '';
    const s = sheet(`<h3>${esc(title)}</h3>${hint ? `<p class="hint">${esc(hint)}</p>` : ''}<div class="menu-list">
      ${fs.map((f, k) => `<button class="btn" data-k="${k}">📁 ${esc(f)} <small style="color:var(--mute)">· ${this.inFolder(f).length} Muster</small></button>`).join('')}
      ${lo ? '<button class="btn" data-k="-1">Ohne Ordner</button>' : ''}
      ${create ? '<button class="btn" data-k="new">+ Neuer Ordner</button>' : ''}
      <button class="btn ghost" data-close>Abbrechen</button></div>`);
    s.root.querySelectorAll('[data-k]').forEach(b => b.onclick = async () => {
      s.close();
      const k = b.dataset.k, f = k === 'new' ? await this.newFolder() : k === '-1' ? '' : fs[+k];
      if (f !== null) onPick(f);
    });
  },

  /* ---------- Muster aus einem Projekt als Kopie übernehmen ---------- */
  patternsOf: pr => [pr, ...(pr.lessons || [])].flatMap(x => x.patterns),
  takePicker() {
    const list = projects.filter(pr => this.patternsOf(pr).length);
    const s = sheet(`<h3>Aus welchem Projekt?</h3><p class="hint">Alle Muster werden in einen Ordner kopiert. Das Projekt bleibt, wie es ist.</p><div class="menu-list">
      ${list.map((pr, k) => `<button class="btn" data-k="${k}">${esc(pr.name)} <small style="color:var(--mute)">· ${this.patternsOf(pr).length} Muster</small></button>`).join('')}
      <button class="btn ghost" data-close>Abbrechen</button></div>`);
    s.root.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { s.close(); this.take(list[+b.dataset.k]); });
  },
  sig: p => JSON.stringify([p.w, p.h, p.sym, p.col, p.cab, p.ins]),
  async take(pr) {
    let f = pr.libFolder && this.folders().includes(pr.libFolder) ? pr.libFolder : pr.name;
    // gleichnamiger Ordner, der nicht zu diesem Projekt gehört: nicht ungefragt mischen
    if (f !== pr.libFolder && this.folders().includes(f)
      && !await ask(`Ordner „${f}“ gibt es schon`, { text: 'Die Muster dort dazulegen? Vorhandene Muster werden nicht überschrieben. Sonst Abbrechen und das Projekt oder den Ordner umbenennen.', ok: 'Dazulegen' })) return;
    let add = 0, had = 0, diff = 0;
    try {
      for (const p of this.patternsOf(pr)) {
        const there = library.filter(q => q.folder === f), g = this.sig(p);
        const own = there.find(q => q.src === p.id || q.id === p.src), twin = p.src && there.find(q => q.src === p.src && this.sig(q) === g);
        if (own || twin) { had++; if (own && this.sig(own) !== g) diff++; continue; }
        const c = copyPattern(p); c.folder = f; c.src = p.src && !there.some(q => q.src === p.src) ? p.src : p.id;
        await DB.put(c, 'lib'); library.push(c); add++;
      }
      if (pr.libFolder !== f) { pr.libFolder = f; await DB.put(pr); }
    } catch (e) { toast('Nicht alles übernommen: ' + (e && e.message), 5000); this.refresh(); return; }
    toast(add ? `${add} Muster in den Ordner „${f}“ kopiert${had ? `, ${had} waren schon da` : ''}` : `Alle Muster liegen schon im Ordner „${f}“`, 3500);
    if (diff) setTimeout(() => toast(`${diff} Muster im Ordner ${diff === 1 ? 'sieht' : 'sehen'} anders aus als im Projekt und ${diff === 1 ? 'wurde' : 'wurden'} nicht überschrieben`, 5000), 3600);
    this.refresh(f);
  },
  refresh(f) { if (screenNow === 'lib') { if (f) this.folder = f; this.render(); } },
};
$('#btn-lib').onclick = () => { Lib.folder = null; show('lib'); };
$('#btn-garn').onclick = () => show('garn');
$('#btn-garnnew').onclick = () => Garn.dialog(null);
$('#btn-lesedit').onclick = () => { Proj.sel = -1; show('proj'); };
$('#btn-libnew').onclick = async () => {
  if (!Lib.folder) { const n = await Lib.newFolder(); if (n) { Lib.folder = n; Lib.render(); } return; }
  patternDialog('Neues Muster', 'Anlegen & zeichnen', async o => {
    const p = newPattern(o); p.folder = Lib.folder; library.push(p); await DB.put(p, 'lib');
    curPat = p; libEdit = true; show('edit');
  }, { name: 'A.' + (Lib.inFolder(Lib.folder).length + 1), w: 12, h: 8 });
};

/* ---------- Bildschirm an lassen ---------- */
const Wake = {
  lock: null,
  async on() {
    try { if ('wakeLock' in navigator && !this.lock) { this.lock = await navigator.wakeLock.request('screen'); this.lock.addEventListener('release', () => this.lock = null); } } catch (e) { /* nicht unterstützt */ }
  },
  off() { if (this.lock) { this.lock.release().catch(() => {}); this.lock = null; } },
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (screenNow === 'knit' || screenNow === 'les')) Wake.on(); });

/* ---------- Sheets / Rückfragen ---------- */
function sheet(html, { clear = false, onClose } = {}) {
  const bg = document.createElement('div');
  bg.className = 'sheet-bg' + (clear ? ' clear' : '');
  bg.innerHTML = `<div class="sheet">${html}</div>`;
  document.body.append(bg);
  const close = () => { bg.remove(); onClose && onClose(); };
  bg.addEventListener('click', e => { if (e.target === bg) close(); });
  bg.querySelectorAll('[data-close]').forEach(b => b.onclick = close);
  return { root: bg.firstChild, close };
}
// Eigene Rückfrage statt confirm()/prompt() – die werden in installierten Web-Apps teils blockiert
function ask(title, { text = '', ok = 'OK', danger = false, input = null } = {}) {
  return new Promise(resolve => {
    let result = input !== null ? null : false;
    const s = sheet(`<h3>${esc(title)}</h3>${text ? `<p class="hint">${esc(text)}</p>` : ''}
      ${input !== null ? `<input type="text" class="ask-in" value="${esc(input)}">` : ''}
      <div class="row-btns"><button class="btn" data-no>Abbrechen</button>
      <button class="btn ${danger ? 'danger-fill' : 'primary'}" data-ok>${esc(ok)}</button></div>`,
      { onClose: () => resolve(result) });
    const inp = s.root.querySelector('.ask-in');
    s.root.querySelector('[data-no]').onclick = () => s.close();
    s.root.querySelector('[data-ok]').onclick = () => { result = inp ? inp.value : true; s.close(); };
    if (inp) { inp.focus(); inp.select(); inp.onkeydown = e => { if (e.key === 'Enter') s.root.querySelector('[data-ok]').click(); }; }
  });
}
// Dialog für Name + Größe eines neuen Musters
function patternDialog(title, okLabel, onOk, def = { name: 'A.1', w: 12, h: 8 }) {
  const s = sheet(`<h3>${esc(title)}</h3>
    <label><span>Name</span><input type="text" id="n-name" value="${esc(def.name)}"></label>
    <p class="hint">Zeichne nur so viel, bis sich das Muster wiederholt – die App wiederholt es endlos nach oben.</p>
    <label><span>Maschen (Breite)</span><input type="number" id="n-w" value="${def.w}" min="1" max="300" inputmode="numeric"></label>
    <label><span>Reihen bis zur Wiederholung</span><input type="number" id="n-h" value="${def.h}" min="1" max="500" inputmode="numeric"></label>
    <div class="row-btns"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="n-ok">${esc(okLabel)}</button></div>`);
  s.root.querySelector('#n-ok').onclick = () => {
    const w = clamp(parseInt(s.root.querySelector('#n-w').value) || 12, 1, 300);
    const h = clamp(parseInt(s.root.querySelector('#n-h').value) || 8, 1, 500);
    const name = s.root.querySelector('#n-name').value.trim() || 'Muster';
    s.close(); onOk({ name, w, h });
  };
}
function plainDialog(it, onOk) {
  const s = sheet(`<h3>${it ? 'Maschen ändern' : 'Maschen einfügen'}</h3>
    <p class="hint">Einfache Maschen zwischen den Mustern, z. B. „3 re“ oder „5 links“. Sie bleiben in jeder Reihe gleich.</p>
    <label><span>Anzahl Maschen</span><input type="number" id="pl-n" value="${it ? it.n : 3}" min="1" max="200" inputmode="numeric"></label>
    <label><span>Art (auf der schönen Seite)</span><select id="pl-s"><option value="k" ${!it || it.s === 'k' ? 'selected' : ''}>V rechts</option><option value="p" ${it && it.s === 'p' ? 'selected' : ''}>Ω links</option></select></label>
    <div class="row-btns"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="pl-ok">${it ? 'Speichern' : 'Einfügen'}</button></div>`);
  s.root.querySelector('#pl-ok').onclick = () => {
    const n = clamp(parseInt(s.root.querySelector('#pl-n').value) || 1, 1, 200);
    const sv = s.root.querySelector('#pl-s').value;
    s.close(); onOk({ kind: 'plain', n, s: sv });
  };
}
function progressText(pr) {
  const n = pr.abs > startAbs(pr) ? Math.max(0, pr.abs >= 0 ? rowNo(pr, pr.abs) - 1 : rowNo(pr, pr.abs - 1)) : 0;
  return n ? `${n} Reihe${n === 1 ? '' : 'n'} gestrickt` : 'Noch nicht begonnen';
}

/* ---------- Projektliste ---------- */
const List = {
  render() {
    const el = $('#proj-list');
    projects.sort((a, b) => b.updated - a.updated);
    if (!projects.length) { el.innerHTML = '<div class="empty">Noch kein Projekt. Tippe auf „+ Neues Projekt“.</div>'; return; }
    el.innerHTML = projects.map(pr => `
      <div class="card" data-id="${pr.id}">
        <canvas width="152" height="152"></canvas>
        <div class="meta"><b>${esc(pr.name)}</b>
          <small>${Lek.starts(pr) ? `${pr.lessons.length} Lektion${pr.lessons.length === 1 ? '' : 'en'}<br>${pr.lessons.filter(l => l.done).length} fertig` : `${pr.patterns.length} Muster${pr.round ? ' · in Runden' : ''}<br>${progressText(pr)}`}</small></div>
        <div class="acts">
          <button class="btn primary" data-a="knit">Stricken</button>
          <button class="btn" data-a="edit">Bearbeiten</button>
          <button class="btn ghost" data-a="more">⋯</button>
        </div>
      </div>`).join('');
    el.querySelectorAll('.card').forEach(card => {
      const pr = projects.find(x => x.id === card.dataset.id);
      layoutThumb(card.querySelector('canvas'), pr.layout.length ? pr : (pr.lessons || []).find(Lek.hasChart) || pr);
      card.querySelectorAll('[data-a]').forEach(b => b.onclick = () => this.act(pr, b.dataset.a));
    });
  },
  act(pr, a) {
    if (a === 'knit' && Lek.starts(pr)) { Lek.startRoot(pr); return; }
    if (a === 'knit') { cur = pr; if (!pr.layout.length) { toast('Leg zuerst ein Muster an'); show('proj'); } else show('knit'); return; }
    if (a === 'edit') { cur = pr; Proj.sel = -1; show('proj'); return; }
    const s = sheet(`<h3>${esc(pr.name)}</h3><div class="menu-list">
      <button class="btn" data-m="ren">Umbenennen</button>
      <button class="btn" data-m="dup">Duplizieren</button>
      <button class="btn" data-m="exp">Exportieren (Datei teilen/sichern)</button>
      <button class="btn danger" data-m="del">Löschen</button>
      <button class="btn ghost" data-close>Abbrechen</button></div>`);
    s.root.querySelectorAll('[data-m]').forEach(b => b.onclick = async () => {
      s.close();
      const m = b.dataset.m;
      if (m === 'ren') { const n = await ask('Neuer Name', { input: pr.name, ok: 'Speichern' }); if (n && n.trim()) { pr.name = n.trim(); await DB.put(pr); this.render(); } }
      if (m === 'dup') { const c = this.copy(pr); await DB.put(c); this.render(); }
      if (m === 'exp') exportProject(pr);
      if (m === 'del' && await ask(`„${pr.name}“ löschen?`, { text: 'Das Projekt mit allen Mustern und deinem Fortschritt ist danach weg. Das kann nicht rückgängig gemacht werden.', ok: 'Endgültig löschen', danger: true })) {
        try { await DB.del(pr.id); projects = projects.filter(x => x.id !== pr.id); this.render(); toast('Gelöscht'); }
        catch (e) { toast('Löschen fehlgeschlagen: ' + e.message, 4000); }
      }
    });
  },
  copy(pr) {
    const c = JSON.parse(JSON.stringify(pr)); Object.assign(c, { id: uid(), name: pr.name + ' (Kopie)', created: Date.now(), updated: Date.now() }); Weiter.newIds(c);
    [c, ...(c.lessons || [])].forEach(toStart); (c.lessons || []).forEach(l => { l.done = false; }); projects.push(c); return c;
  },
  newDialog() {
    const s = sheet(`<h3>Neues Projekt</h3>
      <label><span>Name</span><input type="text" id="n-name" value="Pullover"></label>
      <label><span>Was wird es?</span><select id="n-kind"><option value="les">Pulli mit Lektionen</option><option value="pat">Nur Muster nebeneinander</option></select></label>
      <label><span>Strickart</span><select id="n-round"><option value="0">Flach (hin & zurück)</option><option value="1">In Runden</option></select></label>
      <label><span>Reihe 1 ist eine …</span><select id="n-ws"><option value="0">Hinreihe</option><option value="1">Rückreihe</option></select></label>
      <div class="row-btns"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="n-ok">Anlegen</button></div>`);
    s.root.querySelector('#n-ok').onclick = async () => {
      const pr = newProject({ name: s.root.querySelector('#n-name').value.trim() || 'Projekt',
        round: s.root.querySelector('#n-round').value === '1', firstWS: s.root.querySelector('#n-ws').value === '1' });
      if (s.root.querySelector('#n-kind').value === 'les') Object.assign(pr, { sweater: true, lessons: [], text: '' });
      projects.push(pr); await DB.put(pr); s.close(); cur = pr; Proj.sel = -1; show('proj');
    };
  },
};
$('#btn-new').onclick = () => List.newDialog();
$('#btn-import').onclick = () => $('#file-import').click();
$('#file-import').onchange = async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const o = JSON.parse(await f.text());
    if (o.app !== 'reihenweise' || !(Array.isArray(o.sym) || Array.isArray(o.patterns))) throw new Error('Keine Reihenweise-Datei');
    for (const d of o.customDefs || []) if (!cusDef(d.id)) CUSTOM.push(d);
    saveCustom();
    delete o.app; delete o.customDefs;
    const pr = migrate(o); pr.id = uid(); pr.updated = Date.now(); pr.vk = null;
    Weiter.newIds(pr); (pr.lessons || []).forEach(l => { l.vk = null; });
    projects.push(pr); await DB.put(pr); List.render(); toast('Importiert: ' + pr.name);
  } catch (err) { toast('Import fehlgeschlagen: ' + err.message, 4000); }
};
async function exportProject(pr) {
  // benutzte eigene Zeichen mitnehmen
  const ids = new Set();
  for (const p of [pr, ...(pr.lessons || [])].flatMap(x => x.patterns)) for (const d of Object.values(p.cab)) if (d && d.custom) ids.add(d.custom);
  const data = JSON.stringify({ app: 'reihenweise', ...pr, customDefs: CUSTOM.filter(d => ids.has(d.id)) });
  const name = (pr.name.replace(/[^\wäöüÄÖÜß-]+/g, '_') || 'projekt') + '.json';
  const file = new File([data], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: pr.name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ---------- Projekt-Bildschirm: Anordnung + Muster ---------- */
const Proj = {
  render() {
    const pr = cur;
    const les = Lek.isLesson(pr), swe = !les && Lek.isSweater(pr);
    if (les) Weiter.sync(pr);
    $('#proj-title').textContent = pr.name;
    $('#proj-home').textContent = les ? '‹ ' + (rootOf(pr).name || 'Projekt') : '‹ Projekte';
    $('#btn-ptoknit').textContent = les || Lek.starts(pr) ? 'Starten' : 'Stricken';
    invalidateMasks(pr);
    const lay = knitLayout(pr, 2), row1 = rowStitchCols(lay, 0).length;
    const body = $('#proj-body');
    const empty = !pr.patterns.length && !pr.layout.length;
    body.innerHTML = (les ? Lek.lessonHtml(pr) : swe ? Lek.rootHtml(pr) : '') + (swe && empty ? '' : les && empty ? `
      <div class="sec"><h3>Strickschrift</h3><div class="row-btns"><button class="btn primary" id="pj-new">+ Neu zeichnen</button><button class="btn" id="pj-lib">+ Aus „Meine Muster“</button></div></div>` : `${les && pr.layout.length ? FormUI.html(pr, les) : ''}
      <div class="sec">
        <h3>${les ? 'Strickschrift' : 'Anordnung'}</h3>
        <p class="hint">So liegen die Muster beim Stricken nebeneinander – von links nach rechts. Jedes Muster wiederholt sich mit seiner eigenen Höhe nach oben.</p>
        ${pr.layout.length ? `<div class="lay-prev"><canvas></canvas></div>
        <div class="off-ctl" id="off-ctl"></div>` : ''}
        <div class="lay-list">${pr.layout.map((it, i) => {
          const p = it.kind === 'pat' ? patById(pr, it.pid) : null;
          const nm = p ? esc(p.name) : plainName(it);
          const sub = p ? `${it.tn ? `${it.tn} M breit, wiederholt alle ${p.w} M` : p.w + ' M'} · wiederholt alle ${p.rep.to - p.rep.from + 1} Reihen${offText(it) ? ' · ' + offText(it) : ''}` : 'Zwischenmaschen';
          return `<div class="lay-item" data-i="${i}"><span class="num">${i + 1}</span>
            <span class="nm"><b>${nm}</b><small>${sub}</small></span>
            <button class="btn ghost icon" data-l="left" title="Nach links" ${i === 0 ? 'disabled' : ''}>◀</button>
            <button class="btn ghost icon" data-l="right" title="Nach rechts" ${i === pr.layout.length - 1 ? 'disabled' : ''}>▶</button>
            <button class="btn ghost icon" data-l="edit" title="${p ? 'Breite und Wiederholung' : 'Ändern'}">✎</button>
            <button class="btn ghost icon" data-l="del" title="Entfernen">✕</button></div>`;
        }).join('') || '<p class="hint">Noch leer – lege unten ein Muster an.</p>'}</div>
        <div class="row-btns"><button class="btn" id="pj-ins">+ Muster einsetzen</button><button class="btn" id="pj-plain">+ Maschen</button>${pr.layout.length ? '<button class="btn" id="pj-minus">− Maschen löschen</button>' : ''}</div>${Pulli.has(rootOf(pr)) ? '<div class="row-btns"><button class="btn ghost" id="pj-end">Ganzen Pulli ansehen</button></div>' : ''}
        ${pr.layout.length ? `<p class="hint" style="margin-top:10px">Reihe ${rowNo(pr, 0)}: <b>${row1} Maschen</b> insgesamt.</p>` : ''}${les ? '<label class="gn-row"><span>Rapport (Maschen, die sich wiederholen)</span><input id="lk-rep" type="number" min="0" max="300" inputmode="numeric" placeholder="–"></label>' : ''}
      </div>
      ${pr.layout.length && !les ? FormUI.html(pr, les) : ''}
      <div class="sec">
        <h3>Muster in diesem Projekt</h3>
        <p class="hint">Jedes Muster nur einmal zeichnen – oben kann es mehrmals eingesetzt werden. Änderungen gelten überall.</p>
        <div class="pat-cards">${pr.patterns.map(p => `
          <div class="card" data-pid="${p.id}"><canvas width="152" height="152"></canvas>
            <div class="meta"><b>${esc(p.name)}</b><small>${p.w} Maschen × ${p.h} Reihen<br>${patUses(pr, p.id)}× eingesetzt</small></div>
            <div class="acts"><button class="btn primary" data-m="edit">Bearbeiten</button><button class="btn ghost" data-m="more">⋯</button></div>
          </div>`).join('')}</div>
        <div class="row-btns"><button class="btn primary" id="pj-lib">+ Aus „Meine Muster“</button><button class="btn" id="pj-new">+ Neues Muster</button></div>
        ${pr.patterns.length ? `<div class="row-btns"><button class="btn" id="pj-take">Alle Muster in „Meine Muster“ übernehmen</button></div>` : ''}
      </div>${les || swe ? '' : `<div class="sec"><h3>Lektionen</h3><p class="hint">Schreib deine Anleitung in eigenen Schritten dazu.</p><div class="row-btns"><button class="btn" id="lk-first">+ Lektion</button></div></div>`}`);
    if (pr.layout.length) FormUI.bind(body, pr);
    const on = (id, fn) => { const x = body.querySelector(id); if (x) x.onclick = fn; };
    if (les) Lek.bindLesson(body, pr); else if (swe) Lek.bindRoot(body, pr);
    on('#lk-first', () => Lek.add(pr));
    on('#pj-take', () => Lib.take(rootOf(pr)));
    this.drawPreview();
    body.querySelectorAll('.lay-item:not(.lk-item)').forEach(el => {
      const i = +el.dataset.i;
      el.querySelectorAll('[data-l]').forEach(b => b.onclick = () => this.layoutAct(i, b.dataset.l));
    });
    body.querySelectorAll('[data-pid]').forEach(card => {
      const p = patById(pr, card.dataset.pid);
      patThumb(card.querySelector('canvas'), p);
      card.querySelector('[data-m=edit]').onclick = () => { curPat = p; show('edit'); };
      card.querySelector('[data-m=more]').onclick = () => this.patMenu(p);
    });
    on('#pj-new', () => patternDialog('Neues Muster', 'Anlegen & zeichnen', o => {
      const p = newPattern(o); pr.patterns.push(p); pr.layout.push({ kind: 'pat', pid: p.id }); pr.vk = null;
      saveNow(); curPat = p; show('edit');
    }, { name: 'A.' + (pr.patterns.length + 1), w: 12, h: 8 }));
    on('#pj-ins', () => this.insertPicker());
    on('#pj-lib', () => this.fromLibrary());
    on('#pj-minus', () => Schmal.dialog(pr)); on('#pj-end', () => Pulli.open(rootOf(pr)));
    on('#pj-plain', () => plainDialog(null, it => { pr.layout.push(it); pr.vk = null; saveNow(); this.render(); }));
  },
  /* Übersicht: Muster anklicken/doppelklicken → mit ▲▼ (oder Pfeiltasten) hoch/runter verschieben */
  sel: -1,
  drawPreview() {
    const pr = cur, cv = $('#proj-body .lay-prev canvas'), ctl = $('#off-ctl');
    if (!cv) return;
    if (!Schieben.ok(pr, this.sel)) this.sel = -1;
    const geo = layoutThumb(cv, pr, { labels: true, maxCell: 16, sel: this.sel });
    Schieben.bind(cv, geo);
    const pick = e => {
      if (Schieben.just()) return;
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left;
      const sg = geo.segs.find(s => x >= s.x0 && x < s.x1);
      if (sg && sg.at >= 0) { this.sel = sg.at; this.drawPreview(); }
    };
    cv.onclick = pick; cv.ondblclick = pick;
    if (this.sel < 0) { ctl.innerHTML = '<p class="hint">Tipp: Muster in der Übersicht anfassen und nach links oder rechts ziehen. Anklicken und ▲ ▼: es beginnt in einer anderen Reihe.</p>' + Schieben.undoHtml(pr); Schieben.bindUndo(ctl); return; }
    const it = pr.layout[this.sel], p = patById(pr, it.pid);
    ctl.innerHTML = `<div class="off-box"><span><b>${esc(p ? p.name : plainName(it))}</b> ${p ? offText(it) || 'startet in Reihe ' + rowNo(cur, 0) : ''}</span>
      <button class="btn" data-h="-1" title="Nach links schieben">◀</button><button class="btn" data-h="1" title="Nach rechts schieben">▶</button>
      ${p ? '<button class="btn" data-o="1" title="Später beginnen (hoch)">▲</button><button class="btn" data-o="-1" title="Früher beginnen (runter)">▼</button>' : ''}
      ${p && it.off && !(pr.cont && (pr.cont.base || pr.cont.join)) ? '<button class="btn ghost" data-o="0">Zurück auf 1</button>' : ''}
      ${Schieben.undoHtml(pr)}<button class="btn ghost icon" data-o="x" title="Fertig">✕</button></div>`;
    Schieben.bindUndo(ctl); ctl.querySelectorAll('[data-h]').forEach(b => b.onclick = () => Schieben.step(+b.dataset.h));
    ctl.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
      const o = b.dataset.o;
      if (o === 'x') { this.sel = -1; this.drawPreview(); return; }
      this.shift(o === '0' ? null : +o);
    });
  },
  shift(d) {
    const pr = cur, it = pr.layout[this.sel];
    if (!it || it.kind !== 'pat') return;
    it.off = d === null ? 0 : clamp((it.off || 0) + d, -5000, 5000);
    pr.vk = null; invalidateMasks(pr); saveSoon();
    this.drawPreview();
    const sub = $(`#proj-body .lay-item:not(.lk-item)[data-i="${this.sel}"] small`);
    const p = patById(pr, it.pid);
    if (sub && p) sub.textContent = `${it.tn ? `${it.tn} M breit, wiederholt alle ${p.w} M` : p.w + ' M'} · wiederholt alle ${p.rep.to - p.rep.from + 1} Reihen${offText(it) ? ' · ' + offText(it) : ''}`;
  },
  layoutAct(i, a) {
    const pr = cur, L = pr.layout;
    if (a === 'edit' && L[i].kind === 'pat') { Schmal.width(pr, i); return; }
    if (a === 'edit') { plainDialog(L[i], it => { L[i] = it; pr.vk = null; saveNow(); this.render(); }); return; }
    if (a === 'left' && i > 0) [L[i - 1], L[i]] = [L[i], L[i - 1]];
    if (a === 'right' && i < L.length - 1) [L[i + 1], L[i]] = [L[i], L[i + 1]];
    if (a === 'del') L.splice(i, 1);
    pr.vk = null; saveNow(); this.render();
  },
  insertPicker() {
    const pr = cur;
    if (!pr.patterns.length) { toast('Leg zuerst ein Muster an'); return; }
    const s = sheet(`<h3>Muster einsetzen</h3><p class="hint">Wird rechts angehängt; mit ◀ ▶ verschieben.</p>
      <div class="menu-list">${pr.patterns.map(p => `<button class="btn" data-pid="${p.id}">${esc(p.name)} <small style="color:var(--mute)">· ${p.w} M × ${p.h} R</small></button>`).join('')}
      <button class="btn ghost" data-close>Abbrechen</button></div>`);
    s.root.querySelectorAll('[data-pid]').forEach(b => b.onclick = () => {
      pr.layout.push({ kind: 'pat', pid: b.dataset.pid }); pr.vk = null; saveNow(); s.close(); this.render();
    });
  },
  // Kopie aus „Meine Muster“ ins Projekt holen (ändert sich danach nicht mehr mit)
  fromLibrary(folder) {
    const pr = cur;
    if (!library.length) { toast('„Meine Muster“ ist noch leer (Startseite → Meine Muster)', 3500); return; }
    if (folder === undefined) {
      if (Lib.folders().length) { Lib.pickFolder('Aus welchem Ordner?', f => this.fromLibrary(f), { loose: Lib.inFolder('').length > 0, create: false }); return; }
      folder = '';
    }
    const list = Lib.inFolder(folder);
    if (!list.length) { toast('In diesem Ordner ist noch kein Muster', 2500); return; }
    const s = sheet(`<h3>${folder ? esc(folder) : 'Aus „Meine Muster“'}</h3><p class="hint">Das Muster wird als Kopie ins Projekt übernommen und rechts angehängt. Spätere Änderungen in „Meine Muster“ verändern dieses Projekt nicht.</p>
      <div class="cus-list">${list.map(p => `<div class="cus-row"><button class="cus-pick" data-id="${p.id}"><canvas width="88" height="88" style="width:44px;height:44px"></canvas><span><b>${esc(p.name)}</b><small>${p.w} M × ${p.h} Reihen</small></span></button></div>`).join('')}</div>
      <div class="row-btns"><button class="btn" data-close>Fertig</button></div>`);
    s.root.querySelectorAll('[data-id]').forEach(b => {
      const p = library.find(x => x.id === b.dataset.id);
      patThumb(b.querySelector('canvas'), p);
      b.onclick = () => {
        const c = copyPattern(p); c.src = p.id;
        pr.patterns.push(c); pr.layout.push({ kind: 'pat', pid: c.id }); pr.vk = null;
        saveNow(); this.render(); toast(`${p.name} übernommen und rechts angehängt`);
      };
    });
  },
  patMenu(p) {
    const pr = cur;
    const s = sheet(`<h3>${esc(p.name)}</h3><div class="menu-list">
      <button class="btn" data-m="ren">Umbenennen</button>
      <button class="btn" data-m="dup">Duplizieren (als neues Muster)</button>
      <button class="btn" data-m="lib">In „Meine Muster“ speichern</button>
      <button class="btn danger" data-m="del">Löschen</button>
      <button class="btn ghost" data-close>Abbrechen</button></div>`);
    s.root.querySelectorAll('[data-m]').forEach(b => b.onclick = async () => {
      s.close();
      const m = b.dataset.m;
      if (m === 'ren') { const n = await ask('Neuer Name', { input: p.name, ok: 'Speichern' }); if (n && n.trim()) { p.name = n.trim(); saveNow(); this.render(); } }
      if (m === 'dup') { const c = copyPattern(p); c.name = p.name + ' (Kopie)'; pr.patterns.push(c); saveNow(); this.render(); }
      if (m === 'lib') Lib.pickFolder('In welchen Ordner?', async f => { const c = copyPattern(p); c.folder = f; c.src = p.id; await DB.put(c, 'lib'); library.push(c); toast(`„${p.name}“ in Meine Muster gespeichert`); }, { loose: true });
      if (m === 'del' && await ask(`Muster „${p.name}“ löschen?`, { text: `Es wird auch aus der Anordnung entfernt (${patUses(pr, p.id)}×). Das kann nicht rückgängig gemacht werden.`, ok: 'Löschen', danger: true })) {
        pr.patterns = pr.patterns.filter(x => x.id !== p.id);
        pr.layout = pr.layout.filter(it => !(it.kind === 'pat' && it.pid === p.id));
        pr.vk = null; saveNow(); this.render();
      }
    });
  },
};
$('#btn-pset').onclick = () => projectSettings();
// Pfeiltasten am Laptop: ausgewähltes Muster hoch/runter verschieben
document.addEventListener('keydown', e => {
  const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
  if (mod && (k === 'z' || k === 'y') && !(e.target.matches && e.target.matches('input, textarea'))) {
    const redo = k === 'y' || e.shiftKey;
    if (screenNow === 'edit' && !document.querySelector('.sheet-bg')) { e.preventDefault(); redo ? Editor.doRedo() : Editor.doUndo(); return; }
    if (screenNow === 'end' && !redo && !document.querySelector('.sheet-bg')) { e.preventDefault(); Pulli.undo(); return; }
    if (screenNow === 'proj' && !redo && Schieben.can(cur) && !document.querySelector('.sheet-bg')) { e.preventDefault(); Schieben.undo(); return; }
    if (screenNow === 'knit' && Knit.editing) { e.preventDefault(); redo ? Knit.editRedo() : Knit.editUndo(); return; }
  }
  if (document.querySelector('.sheet-bg') || (e.target.matches && e.target.matches('input, textarea, select'))) return;
  if (screenNow === 'knit' && Knit.editing && e.key === 'Escape') { Knit.toggleEdit(false); return; }
  // Strick-Ansicht: per Doppelklick gewähltes Muster verschieben
  if (screenNow === 'knit' && Knit.sel >= 0) {
    if (e.key === 'ArrowUp') { e.preventDefault(); Knit.shift(1); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); Knit.shift(-1); }
    else if (e.key === 'Escape' || e.key === 'Enter') { Knit.sel = -1; Knit.selUI(); knitView.draw(); }
    return;
  }
  if (screenNow !== 'proj' || Proj.sel < 0) return;
  if (e.key === 'ArrowUp') { e.preventDefault(); Proj.shift(1); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); Proj.shift(-1); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); Schieben.step(e.key === 'ArrowLeft' ? -1 : 1); }
  else if (e.key === 'Escape') { Proj.sel = -1; Proj.drawPreview(); }
});
$('#btn-ptoknit').onclick = () => { if (Lek.isLesson(cur)) { Lek.start(cur); return; } if (Lek.starts(cur)) { Lek.startRoot(cur); return; } if (!cur.layout.length) { toast('Leg zuerst ein Muster an'); return; } show('knit'); };

/* ---------- Strick-Modus ---------- */
const knitView = new KnitView($('#knit-wrap'), $('#knit-cv'));
const Knit = {
  enter() {
    const pr = cur;
    invalidateMasks(pr); if (pr.cont) Basis.fresh(pr); // Muster können im Editor geändert worden sein
    Basis.moving = false; Basis.bar();
    this.sel = -1; this.selUI();
    this.eundo = []; this.eredo = []; this.toggleEdit(false);
    $('#knit-main').classList.toggle('left', SET.btnLeft);
    Lek.strip();
    knitView.resize();
    if (!pr.vk) knitView.fit();
    this.update(); this.box();
    Wake.on();
  },
  update() {
    const pr = cur, ws = isWS(pr);
    const rsA = SET.rsArrow, wsA = rsA === '→' ? '←' : '→';
    $('#knit-arrow').textContent = ws ? wsA : rsA;
    $('#knit-side').textContent = pr.round ? 'Runde' : ws ? 'Rückreihe' : 'Hinreihe';
    $('#knit-dir').classList.toggle('ws', ws);
    const pre = pr.abs < 0 ? FormCore.at(pr.pre, pr.abs) : null;
    $('#knit-row').textContent = pre && !pre.k ? (pre.t || 'Vorher') : `${pr.round ? 'Runde' : 'Reihe'} ${rowNo(pr, pr.abs)}`;
    if (pre && !pre.k) { $('#knit-arrow').textContent = '•'; $('#knit-side').textContent = 'Vorher'; $('#knit-dir').classList.remove('ws'); }
    const lay = knitLayout(pr, Math.max(0, pr.abs) + 3), sub = [`${rowStitchCols(lay, pr.abs).length} M`];
    const pats = lay.segs.filter(s => !s.plain);
    if (pr.cont && pr.cont.rows && rowNo(pr, pr.abs)) sub.push(`insgesamt Reihe ${pr.cont.rows + rowNo(pr, pr.abs)}`);
    if (pre) { if (pre.k && pre.t) sub.push(pre.t); }
    else if (new Set(pats.map(s => s.p.id)).size === 1) {
      const p = pats[0].p, { r, sat } = rowAtOff(p, pr.abs, pats[0].off);
      sub.push(`Muster ${r + 1}/${p.h}`);
      if (sat >= 0 && (!p.rep.times || sat < p.rep.times)) sub.push(`Satz ${sat + 1}${p.rep.times ? '/' + p.rep.times : ''}`);
    } else sub.push(`${new Set(pats.map(s => s.p.id)).size} Muster`);
    $('#knit-sub').textContent = sub.join(' · ');
    document.querySelectorAll('#view-seg button').forEach(b => b.classList.toggle('on', b.dataset.v === pr.view));
    $('#btn-box').classList.toggle('on', pr.boxOn);
    knitView.draw();
  },
  move(fn) {
    const pr = cur, sy = knitView.rowY(pr.abs) + knitView.v.cs / 2;
    const inView = sy > knitView.M.t && sy < knitView.H - knitView.M.b;
    fn();
    knitView.placeRow(pr.abs, inView ? sy : knitView.H * 0.62);
    $('#info').hidden = true;
    this.update(); saveSoon();
  },
  next() {
    const pr = cur;
    if (stopOf(pr).on && pr.abs + 1 >= projectTotal(pr)) { FormUI.finish(pr); return; }
    if (pr.abs + 1 >= projectTotal(pr)) { toast('🎉 Fertig – das war die letzte Reihe!', 3500); return; }
    this.move(() => { pr.abs++; });
    // Muster, die gerade einen neuen Mustersatz beginnen
    const starts = new Set();
    for (const it of pr.abs < 0 ? [] : pr.layout) {
      if (it.kind !== 'pat') continue;
      const p = patById(pr, it.pid); if (!p) continue;
      const { r, sat } = rowAtOff(p, pr.abs, offOf(pr, it));
      if (r === p.rep.from - 1 && sat > 0) starts.add(`${p.name} wieder ab Reihe ${p.rep.from}`);
    }
    if (starts.size) toast(`Neuer Mustersatz: ${[...starts].join(', ')}`, 2600);
    if (navigator.vibrate) navigator.vibrate(15);
  },
  prev() {
    const pr = cur;
    if (pr.abs <= startAbs(pr)) { toast('Du bist am Anfang'); return; }
    this.move(() => { pr.abs--; });
  },
  tap(h) {
    const info = $('#info');
    if (!h) { info.hidden = true; return; }
    const pr = cur, lay = knitView.lay, dd = h.d, ws = isWS(pr) && dd === pr.abs;
    const say = html => {
      info.innerHTML = html; info.hidden = false;
      clearTimeout(this.infoT); this.infoT = setTimeout(() => info.hidden = true, 7000);
    };
    const RW = `${pr.round ? 'Runde' : 'Reihe'} ${rowNo(pr, dd)}`;
    if (dd < 0) return say(FormUI.preInfo(pr, lay, dd, h));
    if (!lay.vis(dd, h.gc)) return say(`<b>${RW}</b><br>Hier ist in dieser Reihe keine Masche.`);
    const mk = FormUI.markInfo(lay, dd, h); if (mk) return say(`<b>${RW}</b><br>${mk}`);
    // Umschlag auf einer Linie (aus dem Muster oder als Einzeländerung)?
    if (h.nearLine) for (const sg of lay.segs) {
      if (h.bx < sg.start || h.bx > sg.end) continue;
      const r = rowAtOff(sg.p, dd, sg.off).r, c = h.bx - sg.x0;
      const own = sg.ed && sg.ed.y[dd + ',' + c];
      if ((sg.p.ins[r + ',' + c] && lay.ins(dd, sg, c)) || own) return say(`<b>${RW}</b> <small>· ${esc(sg.p.name)}</small><br><span class="g">O</span> Umschlag zwischen zwei Maschen: ${SYM.yo.how}.<br><small>${own ? 'Einzeländerung nur in dieser Reihe. ' : ''}Ab der nächsten Reihe ist dadurch am Rand eine Masche mehr.</small>`);
    }
    const sg = lay.segs.find(s => h.gc >= s.start && h.gc < s.end);
    if (!sg) return say(`<b>${RW}</b>`);
    // Maschennummer in dieser Reihe (gezählt ab der Seite, an der die Hinreihe beginnt)
    const cols = rowStitchCols(lay, dd);
    const no = gc => { const i = cols.indexOf(gc); return i < 0 ? '' : ` · Masche ${SET.rsArrow === '→' ? i + 1 : cols.length - i}`; };
    const p = sg.p, r = rowAtOff(p, dd, sg.off).r;
    let c = h.gc - sg.x0;
    const where = sg.plain ? `Zwischenmaschen (${esc(p.name)})` : `${esc(p.name)} Reihe ${r + 1}/${p.h}`;
    if (masked(sg.m, p, dd, c)) return say(`<b>${RW}</b> <small>· ${where}</small><br>${c < 0 || c >= p.w ? 'Hier ist (noch) keine Masche.' : 'Keine Masche – diese Randmasche ist durch eine Abnahme weiter unten weggefallen.'}`);
    const ov = sg.ed ? sg.ed.s[dd + ',' + c] : undefined;
    if (ov === undefined && lay.edge(dd, h.gc)) { const S = SYM[ws ? SYM[lay.edgeSym].ws : lay.edgeSym]; return say(`<b>${RW}${no(h.gc)}</b> <small>· Randmasche</small><br>${S.name}: ${S.how}`); }
    if (ov !== undefined || c < 0 || c >= p.w) {
      const s = segSym(sg, dd, c, r), S = SYM[ws ? SYM[s].ws : s];
      const what = ov !== undefined ? 'Einzeländerung nur in dieser Reihe' : 'Zugenommene Masche (durch Zunahme weiter unten)';
      return say(`<b>${RW}${no(h.gc)}</b> <small>· ${where}</small><br><span class="g">${S.g ? esc(S.g) + (S.mk ? '<sup>Ω</sup>' : '') : '▢'}</span> ${S.name}: ${ws ? (SYM[s].howWS || S.how) : S.how}<br><small>${what}${ws ? ' · Rückreihe, schon umgerechnet' : ''}.</small>`);
    }
    while (c > 0 && p.sym[r][c] === 'cov') c--;
    const s = lay.sym(dd, sg, c, p.sym[r][c]);
    if (s === 'cable' && p.cab[r + ',' + c] && !lay.fits(dd, sg.x0 + c, p.cab[r + ',' + c].w)) return say(`<b>${RW}${no(h.gc)}</b> <small>· ${where}</small><br>${ws ? SYM.p.how : SYM.k.how}<br><small>Der Zopf kommt erst, wenn alle seine Maschen da sind.</small>`);
    let html = `<b>${RW}${no(sg.x0 + c)}</b> <small>· ${where}</small><br>`;
    if (s === 'cable') {
      const d = p.cab[r + ',' + c];
      html += `<b>${esc(spanName(d))}</b> – ${esc(spanHow(d, ws))}`;
    } else {
      const S = SYM[ws ? SYM[s].ws : s];
      html += `<span class="g">${S.g ? esc(S.g) + (S.mk ? '<sup>Ω</sup>' : '') : '▢'}</span> ${S.name}: ${ws ? (SYM[s].howWS || S.how) : S.how}`;
    }
    const noWsText = s === 'cable' && p.cab[r + ',' + c]?.custom && !cusDef(p.cab[r + ',' + c].custom)?.howWS;
    if (ws && !noWsText) html += '<br><small>Rückreihe – schon für die Rückseite umgerechnet.</small>';
    else if (dd !== pr.abs && !pr.round) html += '<br><small>Ansicht wie auf der schönen Seite.</small>';
    const ci = p.col[r][c];
    if (ci >= 0 && p.palette[ci]) html += `<br><small>Farbe: <span style="display:inline-block;width:14px;height:14px;border-radius:3px;vertical-align:-2px;border:1px solid #fff;background:${p.palette[ci]}"></span> Farbe ${ci + 1}</small>`;
    say(html);
  },
  /* Pinsel: einzelne Kästchen nur in genau dieser Reihe ändern (z. B. Ab-/Zunahmen für Pullover-Form) */
  editing: false, etool: 'k2tog', eundo: [], eredo: [],
  rep: { on: false, every: 4, times: 10 },   // Pinsel-Änderung automatisch wiederholen
  ETOOLS: ['erase', 'k', 'p', 'k2tog', 'ssk', 'cdd', 'p2tog', 'ssp', 'p3tog', 'yo', 'm1', 'm1p', 'sl', 'ns'],
  toggleEdit(on = !this.editing) {
    this.editing = on;
    if (on) { Basis.moving = false; Basis.bar(); this.sel = -1; this.selUI(); $('#info').hidden = true; }
    $('#btn-kbrush').classList.toggle('on', on);
    $('#knit-main').classList.toggle('editing', on);
    this.editBar(); knitView.draw();
  },
  editBar() {
    const bar = $('#kedit-bar');
    bar.hidden = !this.editing;
    if (!this.editing) return;
    const R = this.rep;
    bar.innerHTML = `<div class="kedit-hint">🖌 <b>Ändern:</b> Werkzeug wählen und auf ein Kästchen tippen – gilt <b>nur in dieser Reihe</b>, das Muster bleibt gleich. Abnahmen/Zunahmen wirken ab der nächsten Reihe am Rand (Hinreihe rechts, Rückreihe links).</div>
      <div class="kedit-tools"></div>
      <div class="kedit-rep">
        <button class="${R.on ? 'on' : ''}" data-r="tog">🔁 Wiederholen ${R.on ? 'an' : 'aus'}</button>
        <span class="${R.on ? '' : 'off'}">alle <input type="number" id="rep-every" min="1" max="200" value="${R.every}" inputmode="numeric"> Reihen,
        insgesamt <input type="number" id="rep-times" min="1" max="500" value="${R.times}" inputmode="numeric">×</span>
        <span class="sp"></span>
        <button data-r="undo" title="Rückgängig (⌘Z / Strg+Z)" ${this.eundo.length ? '' : 'disabled'}>↶ Rückgängig</button>
        <button data-r="redo" title="Wiederherstellen (⇧⌘Z / Strg+Y)" ${this.eredo.length ? '' : 'disabled'}>↷ Wiederherstellen</button>
        <button class="done" data-r="done">Fertig</button>
      </div>`;
    const tools = bar.querySelector('.kedit-tools');
    for (const k of this.ETOOLS) {
      const b = document.createElement('button');
      if (k === 'erase') { b.textContent = '⌫ Zurück'; b.title = 'Einzeländerung entfernen (wieder wie im Muster)'; }
      else { b.title = SYM[k].name; b.append(glyphCanvas(k)); }
      b.classList.toggle('on', this.etool === k);
      b.onclick = () => { this.etool = k; this.editBar(); toast(k === 'erase' ? 'Antippen = Änderung zurücknehmen' : k === 'yo' ? 'Umschlag – auf die Linie zwischen zwei Kästchen tippen' : SYM[k].name, 1500); };
      tools.append(b);
    }
    bar.querySelector('[data-r=tog]').onclick = () => { R.on = !R.on; this.editBar(); if (R.on) toast(`Ab jetzt wird jede Änderung alle ${R.every} Reihen wiederholt (${R.times}× insgesamt)`, 2600); };
    bar.querySelector('#rep-every').oninput = e => { R.every = clamp(parseInt(e.target.value) || 1, 1, 200); };
    bar.querySelector('#rep-times').oninput = e => { R.times = clamp(parseInt(e.target.value) || 1, 1, 500); };
    bar.querySelector('[data-r=undo]').onclick = () => this.editUndo();
    bar.querySelector('[data-r=redo]').onclick = () => this.editRedo();
    bar.querySelector('[data-r=done]').onclick = () => this.toggleEdit(false);
  },
  editUndo() {
    const s = this.eundo.pop();
    if (s === undefined) { toast('Nichts zum Rückgängigmachen'); return; }
    this.eredo.push(FormUI.snap(cur));
    FormUI.restore(cur, s); invalidateMasks(cur); saveSoon(); this.update(); this.editBar(); toast('Rückgängig gemacht', 1200);
  },
  editRedo() {
    const s = this.eredo.pop();
    if (s === undefined) { toast('Nichts zum Wiederherstellen'); return; }
    this.eundo.push(FormUI.snap(cur));
    FormUI.restore(cur, s); invalidateMasks(cur); saveSoon(); this.update(); this.editBar(); toast('Wiederhergestellt', 1200);
  },
  /* Antippen im Pinsel-Modus. Mit „Wiederholen“: dieselbe Änderung alle X Reihen, N-mal –
     immer im gleichen Abstand zum näheren Rand (der Rand wandert bei Ab-/Zunahmen mit). */
  paint(h) {
    if (!h) return;
    const pr = cur, lay = knitView.lay, d0 = h.d, t = this.etool, line = t === 'yo';
    if (d0 < 0) { FormUI.paintPre(pr, lay, h, t); return; }
    if (!lay.vis(d0, h.gc)) { toast('Hier ist in dieser Reihe keine Masche'); return; }
    const sg = line
      ? lay.segs.find(s => h.bx >= s.start && h.bx <= s.end && h.bx - s.x0 >= s.m.L[d0] && h.bx - s.x0 <= s.p.w - s.m.R[d0])
      : lay.segs.find(s => h.gc >= s.start && h.gc < s.end);
    if (!sg) { toast(line ? 'Hier geht kein Umschlag' : 'Hier ist nichts'); return; }
    const it = sg.it, p = sg.p, c0 = (line ? h.bx : h.gc) - sg.x0;
    if (!line && masked(sg.m, p, d0, c0)) { toast('Hier ist in dieser Reihe keine Masche'); return; }
    const r0 = rowAtOff(p, d0, sg.off).r;
    if (!line && c0 >= 0 && c0 < p.w && (p.sym[r0][c0] === 'cable' || p.sym[r0][c0] === 'cov')) { toast('Hier liegt ein Zopf/eigenes Zeichen – das bitte im Muster selbst ändern', 3000); return; }
    // Abstand zum näheren Rand in der angetippten Reihe
    const Lb = sg.m.L[d0], Rb = p.w - sg.m.R[d0];
    const distL = c0 - Lb, distR = line ? Rb - c0 : Rb - 1 - c0, fromRight = distR <= distL;
    const every = this.rep.on ? this.rep.every : 1, times = this.rep.on ? this.rep.times : 1;
    const before = FormUI.snap(pr), ed = ensureEdits(pr, it);
    // Umschlag/Radierer/gleiches Symbol wie im Muster: Änderung wieder entfernen
    const removeMode = t === 'erase' || (line && !!ed.y[d0 + ',' + c0]) || (!line && t === (c0 < 0 || c0 >= p.w ? extSym(p, r0, c0) : p.sym[r0][c0]));
    let applied = 0, skipped = 0;
    for (let k = 0; k < times; k++) {
      const d = d0 + k * every;
      maskCache.delete(it);
      const m = itemMask(pr, it, p, d + 3);
      const c = k === 0 ? c0 : fromRight ? (line ? p.w - m.R[d] - distR : p.w - m.R[d] - 1 - distR) : m.L[d] + distL;
      const key = d + ',' + c;
      if (line) {
        if (c < m.L[d] || c > p.w - m.R[d]) { skipped++; continue; }
        if (removeMode) { if (ed.y[key]) { delete ed.y[key]; applied++; } } else if (!ed.y[key]) { ed.y[key] = 1; applied++; }
        continue;
      }
      if (masked(m, p, d, c)) { skipped++; continue; }
      const r = rowAtOff(p, d, sg.off).r;
      if (c >= 0 && c < p.w && (p.sym[r][c] === 'cable' || p.sym[r][c] === 'cov')) { skipped++; continue; }
      if (removeMode) { if (ed.s[key] !== undefined) { delete ed.s[key]; applied++; } }
      else if (ed.s[key] !== t) { ed.s[key] = t; applied++; }
    }
    maskCache.delete(it);
    if (!applied) { toast(t === 'erase' ? 'Hier gibt es keine Änderung' : 'Nichts geändert'); return; }
    this.eundo.push(before); if (this.eundo.length > 80) this.eundo.shift();
    this.eredo = [];
    saveSoon(); this.update(); this.editBar();
    // Rückmeldung
    const side = wsOfAbs(pr, d0) !== !!pr.mir ? 'links' : 'rechts', delta = line ? 1 : (DELTA[t] || 0);
    const what = removeMode ? 'zurückgesetzt' : line ? 'Umschlag' : SYM[t].name;
    if (times > 1) {
      const pos = `${(fromRight ? distR : distL) + 1}. ${line ? 'Linie' : 'Masche'} vom ${fromRight ? 'rechten' : 'linken'} Rand`;
      toast(`${applied}× ${what} – alle ${every} Reihen ab Reihe ${rowNo(pr, d0)}, jeweils ${pos}${skipped ? ` (${skipped}× übersprungen: dort keine Masche)` : ''}`, 3500);
    } else if (!removeMode && delta < 0) toast(`Reihe ${rowNo(pr, d0)}: Abnahme – ab Reihe ${rowNo(pr, d0) + 1} fällt am Rand ${side} von ${p.name} ${-delta} Masche${delta < -1 ? 'n' : ''} weg`, 2600);
    else if (!removeMode && delta > 0) toast(`Reihe ${rowNo(pr, d0)}: ${line ? 'Umschlag' : 'Zunahme'} – ab Reihe ${rowNo(pr, d0) + 1} kommt am Rand ${side} von ${p.name} 1 Masche dazu`, 2600);
    else if (removeMode) toast('Wieder wie im Muster', 1500);
  },
  /* Doppelklick auf ein Muster → mit ▲ ▼ (oder Pfeiltasten) direkt hier hoch/runter verschieben */
  sel: -1,
  dbl(h) {
    if (!h) return;
    const sg = h.d >= 0 && knitView.lay && knitView.lay.segs.find(s => h.gc >= s.start && h.gc < s.end);
    $('#info').hidden = true;
    this.sel = sg && !sg.plain && !sg.ext ? sg.idx : -1;
    this.selUI(); knitView.draw();
  },
  shift(d) {
    const pr = cur, it = pr.layout[this.sel];
    if (!it || it.kind !== 'pat') return;
    it.off = d === null ? 0 : clamp((it.off || 0) + d, -5000, 5000);
    invalidateMasks(pr); saveSoon();
    this.selUI(); this.update();
  },
  selUI() {
    const pr = cur, box = $('#off-knit'), it = pr.layout[this.sel];
    if (!it || it.kind !== 'pat') { this.sel = -1; box.hidden = true; return; }
    const p = patById(pr, it.pid);
    box.hidden = false;
    box.innerHTML = `<span><b>${esc(p.name)}</b> ${offText(it) || 'startet in Reihe ' + rowNo(cur, 0)}</span>
      <button class="btn" data-o="1" title="Hoch – später beginnen (Pfeiltaste ↑)">▲</button>
      <button class="btn" data-o="-1" title="Runter – früher beginnen (Pfeiltaste ↓)">▼</button>
      ${it.off && !(pr.cont && (pr.cont.base || pr.cont.join)) ? '<button class="btn ghost" data-o="0">Zurück auf 1</button>' : ''}
      <button class="btn primary" data-o="x">Fertig</button>`;
    box.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
      const o = b.dataset.o;
      if (o === 'x') { this.sel = -1; this.selUI(); knitView.draw(); return; }
      this.shift(o === '0' ? null : +o);
    });
  },
  /* Rechteck-Lesehilfe */
  box() {
    const pr = cur, b = $('#box');
    b.hidden = !pr.boxOn;
    if (!pr.boxOn || !knitView.v) return;
    if (!pr.box) {
      const cs = knitView.v.cs;
      pr.box = { x: knitView.M.l + 8, y: knitView.rowY(pr.abs) - cs * 0.4, w: Math.min(knitView.cw - 16, cs * 8), h: cs * 1.8 };
    }
    const W = knitView.W, H = knitView.H;
    pr.box.w = clamp(pr.box.w, 40, W); pr.box.h = clamp(pr.box.h, 24, H);
    pr.box.x = clamp(pr.box.x, 0, W - 40); pr.box.y = clamp(pr.box.y, 30, H - 24);
    Object.assign(b.style, { left: pr.box.x + 'px', top: pr.box.y + 'px', width: pr.box.w + 'px', height: pr.box.h + 'px' });
  },
  boxDrag(handle, kind) {
    let s = null;
    handle.addEventListener('pointerdown', e => {
      e.stopPropagation(); handle.setPointerCapture(e.pointerId);
      s = { x: e.clientX, y: e.clientY, b: { ...cur.box } };
    });
    handle.addEventListener('pointermove', e => {
      if (!s) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (kind === 'move') { cur.box.x = s.b.x + dx; cur.box.y = s.b.y + dy; }
      else { cur.box.w = s.b.w + dx; cur.box.h = s.b.h + dy; }
      this.box();
    });
    const end = () => { if (s) { s = null; saveSoon(); } };
    handle.addEventListener('pointerup', end); handle.addEventListener('pointercancel', end);
  },
  legend() {
    const pr = cur, used = new Set(), cabs = new Map();
    for (const it of pr.layout) if (it.kind === 'plain') { used.add(it.s); if (!pr.round) used.add(SYM[it.s].ws); }
    for (const p of pr.patterns) {
      if (!patUses(pr, p.id)) continue;
      for (let r = 0; r < p.h; r++) for (let c = 0; c < p.w; c++) {
        const s = p.sym[r][c];
        if (s === 'cable') { const d = p.cab[r + ',' + c]; if (d) cabs.set(d.custom ? 'c:' + d.custom + ':' + d.w : JSON.stringify(d), d); }
        else if (s !== 'cov') { used.add(s); if (!pr.round) used.add(SYM[s].ws); }
      }
      if (Object.keys(p.ins).length) used.add('yo');
    }
    for (const id in pr.edits || {}) { for (const k in pr.edits[id].s) { const s = pr.edits[id].s[k]; used.add(s); if (!pr.round) used.add(SYM[s].ws); } if (Object.keys(pr.edits[id].y).length) used.add('yo'); }
    const rows = SYM_ORDER.filter(k => used.has(k)).map(k => `<div data-k="${k}"></div><div><b>${SYM[k].name}</b><small>${SYM[k].how}</small></div>`);
    const crow = [...cabs.values()].map((d, i) => `<div data-c="${i}"></div><div><b>${esc(spanName(d))}</b><small>Hinreihe: ${esc(spanHow(d, false))}${!pr.round ? '<br>Rückreihe: ' + esc(spanHow(d, true)) : ''}</small></div>`);
    const s = sheet(`<h3>Zeichenerklärung</h3>
      <p class="hint">Rechte Masche = V, linke Masche = Ω. Kleines Ω im Kästchen = die Links-Variante. Auf Rückreihen zeigt die aktive Reihe automatisch, was du auf der Rückseite strickst. Die blauen Schildchen über der aktiven Reihe zeigen, in welcher Reihe du in jedem Muster bist.</p>
      <div class="legend">${rows.join('')}${crow.join('')}</div>
      <div class="row-btns"><button class="btn" data-close>Schließen</button></div>`);
    s.root.querySelectorAll('[data-k]').forEach(d => d.append(glyphCanvas(d.dataset.k, 36)));
    const cl = [...cabs.values()];
    s.root.querySelectorAll('[data-c]').forEach(d => d.append(glyphCanvas(null, 36, cl[+d.dataset.c])));
  },
};
$('#btn-next').onclick = () => Knit.next();
$('#btn-prev').onclick = () => Knit.prev();
$('#btn-zin').onclick = () => knitView.zoomBy(1.2);
$('#btn-zout').onclick = () => knitView.zoomBy(1 / 1.2);
$('#btn-center').onclick = () => { knitView.fit(); knitView.draw(); saveSoon(); };
$('#btn-legend').onclick = () => Knit.legend();
$('#btn-kedit').onclick = () => show('proj');
$('#btn-kbrush').onclick = () => Knit.toggleEdit();
$('#btn-kset').onclick = () => projectSettings();
$('#btn-box').onclick = () => { cur.boxOn = !cur.boxOn; Knit.box(); Knit.update(); saveSoon(); };
document.querySelectorAll('#view-seg button').forEach(b => b.onclick = () => { cur.view = b.dataset.v; Knit.update(); saveSoon(); });
Knit.boxDrag($('#box .box-grip'), 'move');
Knit.boxDrag($('#box .box-rz'), 'size');
$('#info').onclick = () => $('#info').hidden = true;
new ResizeObserver(() => { if (cur && screenNow === 'knit') Knit.box(); }).observe($('#knit-wrap'));

/* ---------- Editor (ein Muster) ---------- */
let editMode = 'paint';
let tool = { kind: 'sym', id: 'k' };
const editView = new EditView($('#edit-wrap'), $('#edit-cv'));
const Editor = {
  undo: [], redo: [], snap: null, last: null,
  enter() {
    $('#edit-title').textContent = libEdit ? `Meine Muster › ${curPat.name}` : `${cur.name} › ${curPat.name}`;
    $('#btn-toknit').hidden = libEdit || Pulli.editing;
    document.querySelector('#scr-edit [data-act=proj]').textContent = libEdit ? '‹ Meine Muster' : Pulli.editing ? '‹ Ganzer Pulli' : '‹ Projekt';
    this.undo = []; this.redo = []; this.undoBtns();
    editView.resize();
    if (!curPat.ve) { editView.fit(); editView.draw(); }
    this.tools();
  },
  snapshot() { return JSON.stringify({ sym: curPat.sym, col: curPat.col, cab: curPat.cab, ins: curPat.ins, w: curPat.w, h: curPat.h, rep: curPat.rep, palette: curPat.palette }); },
  // neuer Schritt: merken für Rückgängig, Wiederherstellen-Liste leeren
  pushUndo(s) { this.undo.push(s); if (this.undo.length > 60) this.undo.shift(); this.redo = []; this.undoBtns(); },
  undoBtns() { $('#btn-undo').disabled = !this.undo.length; $('#btn-redo').disabled = !this.redo.length; },
  strokeStart() { this.snap = this.snapshot(); this.last = null; this.lastPos = null; },
  // schnelle Wischbewegung: Zwischenpunkte auffüllen, damit kein Kästchen übersprungen wird
  paintLine(view, sx, sy) {
    const lp = this.lastPos, step = Math.max(2, view.v.cs / 3);
    if (lp) {
      const n = Math.ceil(Math.hypot(sx - lp.x, sy - lp.y) / step);
      for (let i = 1; i < n; i++) this.paintAt(view, lp.x + (sx - lp.x) * i / n, lp.y + (sy - lp.y) * i / n);
    }
    this.paintAt(view, sx, sy);
    this.lastPos = { x: sx, y: sy };
  },
  strokeCancel() { if (this.snap) { Object.assign(curPat, JSON.parse(this.snap)); this.snap = null; editView.draw(); } },
  strokeEnd() {
    if (this.snap && this.snap !== this.snapshot()) { this.pushUndo(this.snap); saveSoon(); }
    this.snap = null;
    // Muster durch Zunahmen breiter/schmaler geworden → Ansicht neu einpassen
    const m = edgeMask(curPat);
    if (editView.extKey !== m.extL + ',' + m.extR) { editView.fit(); editView.draw(); }
  },
  restore(s) {
    const o = JSON.parse(s), sizeChanged = o.w != null && (o.w !== curPat.w || o.h !== curPat.h);
    Object.assign(curPat, o);
    if (sizeChanged) { curPat.ve = null; editView.fit(); }
    this.tools(); editView.draw(); saveSoon(); this.undoBtns();
  },
  doUndo() {
    const s = this.undo.pop();
    if (!s) { toast('Nichts zum Rückgängigmachen'); return; }
    this.redo.push(this.snapshot()); this.restore(s); toast('Rückgängig gemacht', 1200);
  },
  doRedo() {
    const s = this.redo.pop();
    if (!s) { toast('Nichts zum Wiederherstellen'); return; }
    this.undo.push(this.snapshot()); this.restore(s); toast('Wiederhergestellt', 1200);
  },
  paintAt(view, sx, sy) {
    const cell = view.cellAt(sx, sy); if (!cell) return;
    const p = curPat, r = cell.r;
    // Umschlag: auf die Linie zwischen zwei Maschen (antippen = setzen, nochmal = weg)
    if (tool.kind === 'sym' && tool.id === 'yo') {
      const bx = clamp(cell.bx, 0, p.w), k = r + ',' + bx;
      if (this.last === 'ins' + k) return;
      this.last = 'ins' + k;
      if (p.ins[k]) delete p.ins[k];
      else {
        p.ins[k] = 'yo';
        if (r < p.h - 1) toast(`Umschlag gesetzt – ab Reihe ${r + 2} am Rand ${chartRowWS(p, r) ? 'links' : 'rechts'} 1 Masche mehr`, 2200);
      }
      view.draw();
      return;
    }
    const key = cell.r + ',' + cell.c + editMode;
    if (key === this.last) return;
    this.last = key;
    const fill = editMode === 'fill' && tool.kind !== 'cab';
    const cols = fill ? [...Array(p.w).keys()] : [cell.c];
    for (const c of cols) {
      if (tool.kind === 'sym') setSym(p, r, c, tool.id);
      else if (tool.kind === 'erase') {
        setSym(p, r, c, 'k'); p.col[r][c] = -1;
        if (cell.nearLine) delete p.ins[r + ',' + cell.bx]; // Radierer nahe der Linie entfernt auch den Umschlag
      }
      else if (tool.kind === 'col') p.col[r][c] = tool.idx;
      else if (tool.kind === 'cab') placeCable(p, r, c, tool.def);
    }
    // Hinweis, wo die Masche ab der nächsten Reihe wegfällt / dazukommt
    const delta = tool.kind === 'sym' ? (DELTA[tool.id] || 0) : tool.kind === 'cab' && tool.def.custom ? (+(cusDef(tool.def.custom) || {}).delta || 0) : 0;
    if (!fill && delta && r < p.h - 1) {
      const side = chartRowWS(p, r) ? 'links' : 'rechts';
      toast(delta < 0 ? `Ab Reihe ${r + 2}: ${-delta} Masche${delta < -1 ? 'n' : ''} weniger – fällt am Rand ${side} weg`
                      : `Ab Reihe ${r + 2}: ${delta} Masche${delta > 1 ? 'n' : ''} mehr – kommt am Rand ${side} dazu`, 2200);
    }
    view.draw();
  },
  tools() {
    document.querySelectorAll('#tool-mode button').forEach(b => {
      b.classList.toggle('on', b.dataset.m === editMode);
      b.onclick = () => { editMode = b.dataset.m; this.tools(); };
    });
    const sr = $('#tool-sym'); sr.innerHTML = '';
    const er = document.createElement('button');
    er.textContent = '⌫ Radierer'; er.title = 'Kästchen löschen (zurück auf V, ohne Farbe)';
    er.classList.toggle('on', tool.kind === 'erase');
    er.onclick = () => { tool = { kind: 'erase' }; if (editMode === 'pan') editMode = 'paint'; this.tools(); };
    sr.append(er);
    // Eigene Zeichen (Linien, Dreiecke …) direkt in der Leiste – ein Klick reicht
    for (const def of CUSTOM) {
      const b = document.createElement('button');
      b.title = def.name; b.append(glyphCanvas(null, 30, { custom: def.id, w: def.w }));
      b.classList.toggle('on', tool.kind === 'cab' && tool.def.custom === def.id);
      b.onclick = () => { tool = { kind: 'cab', def: { custom: def.id, w: def.w } }; if (editMode === 'pan') editMode = 'paint'; this.tools(); toast(def.name, 1200); };
      sr.append(b);
    }
    const eb = document.createElement('button');
    eb.textContent = CUSTOM.length ? '★ Verwalten…' : '★ Eigene…';
    eb.title = 'Eigene Zeichen anlegen oder ändern';
    eb.onclick = () => this.customPicker();
    sr.append(eb);
    for (const k of SYM_ORDER) {
      const b = document.createElement('button');
      b.title = SYM[k].name; b.append(glyphCanvas(k));
      b.classList.toggle('on', tool.kind === 'sym' && tool.id === k);
      b.onclick = () => { tool = { kind: 'sym', id: k }; if (editMode === 'pan') editMode = 'paint'; this.tools(); toast(k === 'yo' ? 'Umschlag – tippe auf die Linie zwischen zwei Kästchen' : SYM[k].name, k === 'yo' ? 2500 : 1200); };
      sr.append(b);
    }
    const cb = document.createElement('button');
    const isCab = tool.kind === 'cab' && !tool.def.custom;
    cb.classList.toggle('on', isCab);
    if (isCab) cb.append(glyphCanvas(null, 30, tool.def)); else cb.textContent = 'Zopf…';
    cb.onclick = () => this.cablePicker();
    sr.append(cb);
    // Farben (je Muster)
    const cr = $('#tool-col'); cr.innerHTML = '';
    const none = document.createElement('button');
    none.textContent = '⌫ Farbe'; none.title = 'Farbe entfernen';
    none.classList.toggle('on', tool.kind === 'col' && tool.idx === -1);
    none.onclick = () => { tool = { kind: 'col', idx: -1 }; if (editMode === 'pan') editMode = 'paint'; this.tools(); };
    cr.append(none);
    curPat.palette.forEach((hex, i) => {
      const b = document.createElement('button'); b.className = 'swatch';
      b.innerHTML = `<i style="background:${hex}"></i>`;
      const on = tool.kind === 'col' && tool.idx === i;
      b.classList.toggle('on', on);
      b.onclick = () => {
        if (on) { this.pickColor(i); return; }
        tool = { kind: 'col', idx: i }; if (editMode === 'pan') editMode = 'paint'; this.tools();
        toast('Farbe ' + (i + 1) + ' – nochmal tippen zum Ändern', 1500);
      };
      cr.append(b);
    });
    const add = document.createElement('button'); add.textContent = '+ Farbe';
    add.onclick = () => { curPat.palette.push('#888888'); const i = curPat.palette.length - 1; tool = { kind: 'col', idx: i }; this.tools(); this.pickColor(i); saveSoon(); };
    cr.append(add);
  },
  // Eigene Farbwahl (statt Systemfenster, das am Rand hängen blieb): Farbton, Sättigung, Helligkeit
  pickColor(i) {
    const p = curPat;
    let [h, s, l] = hexToHsl(p.palette[i]);
    const PRESETS = ['#ffffff', '#f3e9dc', '#d9c2a7', '#8b5e3c', '#2d2620', '#000000', '#c0392b', '#e74c3c', '#f06292', '#f8bbd0',
      '#e67e22', '#f1c40f', '#27ae60', '#a5d6a7', '#2e86c1', '#90caf9', '#8e44ad', '#b39ddb', '#7f8c8d', '#bdc3c7'];
    const sh = sheet(`<h3>Farbe ${i + 1}</h3>
      <div class="cp-prev"><i id="cp-sw"></i><input type="text" id="cp-hex" maxlength="7" spellcheck="false"></div>
      <label class="col"><span>Farbton</span><input type="range" id="cp-h" min="0" max="360" class="cp-range"></label>
      <label class="col"><span>Sättigung</span><input type="range" id="cp-s" min="0" max="100" class="cp-range"></label>
      <label class="col"><span>Helligkeit</span><input type="range" id="cp-l" min="0" max="100" class="cp-range"></label>
      <h4>Schnellauswahl</h4>
      <div class="cp-presets">${PRESETS.map(c => `<button data-c="${c}" style="background:${c}" title="${c}"></button>`).join('')}</div>
      <div class="row-btns">${p.palette.length > 1 ? '<button class="btn danger" id="cp-del">Farbe entfernen</button>' : ''}<button class="btn primary" data-close>Fertig</button></div>`,
      { clear: true, onClose: () => { this.tools(); editView.draw(); saveSoon(); } });
    const r = sh.root, H = r.querySelector('#cp-h'), S = r.querySelector('#cp-s'), Lr = r.querySelector('#cp-l'), hex = r.querySelector('#cp-hex');
    const paint = (fromHex) => {
      const c = hslToHex(h, s, l);
      p.palette[i] = c;
      r.querySelector('#cp-sw').style.background = c;
      if (!fromHex) hex.value = c;
      H.value = h; S.value = s; Lr.value = l;
      H.style.background = 'linear-gradient(to right,' + [0, 60, 120, 180, 240, 300, 360].map(x => `hsl(${x},${s}%,${Math.min(l, 60)}%)`).join(',') + ')';
      S.style.background = `linear-gradient(to right, hsl(${h},0%,${l}%), hsl(${h},100%,${l}%))`;
      Lr.style.background = `linear-gradient(to right, #000, hsl(${h},${s}%,50%), #fff)`;
      editView.draw();
    };
    H.oninput = () => { h = +H.value; paint(); };
    S.oninput = () => { s = +S.value; paint(); };
    Lr.oninput = () => { l = +Lr.value; paint(); };
    hex.oninput = () => { if (/^#[0-9a-f]{6}$/i.test(hex.value)) { [h, s, l] = hexToHsl(hex.value); paint(true); } };
    r.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { [h, s, l] = hexToHsl(b.dataset.c); paint(); });
    const del = r.querySelector('#cp-del');
    if (del) del.onclick = () => {
      // Kästchen mit dieser Farbe verlieren die Farbe, spätere Farben rücken nach
      p.palette.splice(i, 1);
      for (const row of p.col) for (let c = 0; c < row.length; c++) { if (row[c] === i) row[c] = -1; else if (row[c] > i) row[c]--; }
      tool = { kind: 'col', idx: -1 }; sh.close();
    };
    paint();
  },
  /* --- Eigene Zeichen: auswählen / anlegen / ändern --- */
  customPicker() {
    const s = sheet(`<h3>Eigene Zeichen</h3>
      <p class="hint">Linien, schwarze Dreiecke oder eigene Buchstaben – du legst fest, was sie bedeuten. Tippe ein Zeichen zum Setzen an; danach im Muster auf die <b>linke</b> Masche, wo es beginnt.</p>
      <div class="cus-list"></div>
      <div class="row-btns"><button class="btn primary" data-new>+ Neues Zeichen</button><button class="btn" data-close>Schließen</button></div>`);
    const list = s.root.querySelector('.cus-list');
    if (!CUSTOM.length) list.innerHTML = '<p class="hint">Noch keine eigenen Zeichen.</p>';
    CUSTOM.forEach(def => {
      const row = document.createElement('div'); row.className = 'cus-row';
      const pick = document.createElement('button'); pick.className = 'cus-pick';
      pick.append(glyphCanvas(null, 30, { custom: def.id, w: def.w }));
      const t = document.createElement('span');
      t.innerHTML = `<b>${esc(def.name)}</b><small>${def.w} M${+def.delta ? ` · Maschen ${def.delta > 0 ? '+' : ''}${def.delta}` : ''} · ${esc(def.how || '')}</small>`;
      pick.append(t);
      pick.onclick = () => { tool = { kind: 'cab', def: { custom: def.id, w: def.w } }; editMode = 'paint'; s.close(); this.tools(); };
      const ed = document.createElement('button'); ed.className = 'btn ghost icon'; ed.textContent = '✎'; ed.title = 'Ändern';
      ed.onclick = () => { s.close(); this.customEditor(def); };
      row.append(pick, ed); list.append(row);
    });
    s.root.querySelector('[data-new]').onclick = () => { s.close(); this.customEditor(null); };
  },
  customEditor(old) {
    const def = old ? { ...old } : { id: uid(), kind: 'up', w: 3, ch: '', name: '', how: '', howWS: '', delta: 0 };
    const s = sheet(`<h3>${old ? 'Zeichen ändern' : 'Neues Zeichen'}</h3>
      <div class="cus-prev"></div>
      <label><span>Form</span><select data-f="kind">${Object.entries(CUS_KINDS).map(([k, n]) => `<option value="${k}" ${def.kind === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label data-only="glyph"><span>Zeichen</span><input type="text" data-f="ch" maxlength="2" value="${esc(def.ch)}" style="width:70px"></label>
      <label><span>Breite (Maschen)</span><input type="number" data-f="w" min="1" max="16" value="${def.w}" inputmode="numeric"></label>
      <label><span>Name</span><input type="text" data-f="name" value="${esc(def.name)}" placeholder="z. B. 3 M nach rechts kreuzen"></label>
      <h4>So strickst du es</h4>
      <label class="col"><span>In der Hinreihe</span><textarea data-f="how" rows="2" placeholder="z. B. 2 M auf Hilfsnadel hinter die Arbeit, 1 M re, 2 M von der Hilfsnadel re">${esc(def.how)}</textarea></label>
      <label class="col"><span>In der Rückreihe</span><textarea data-f="howWS" rows="2" placeholder="Was du machst, wenn es auf einer Rückreihe liegt (optional)">${esc(def.howWS)}</textarea></label>
      <label><span>Maschenzahl danach</span><select data-f="delta">${[-3, -2, -1, 0, 1, 2, 3].map(n => `<option value="${n}" ${+def.delta === n ? 'selected' : ''}>${n > 0 ? '+' + n + ' (Zunahme)' : n < 0 ? n + ' (Abnahme)' : 'gleich'}</option>`).join('')}</select></label>
      <p class="hint">Bei Abnahme fällt ab der nächsten Reihe am Rand des Musters eine Masche weg (nach Hinreihe rechts, nach Rückreihe links).</p>
      <div class="row-btns">${old ? '<button class="btn danger" data-del>Löschen</button>' : ''}<button class="btn" data-close>Abbrechen</button><button class="btn primary" data-ok>Speichern</button></div>`);
    const r = s.root, prev = r.querySelector('.cus-prev');
    const read = () => {
      r.querySelectorAll('[data-f]').forEach(i => def[i.dataset.f] = i.value);
      def.w = clamp(parseInt(def.w) || 1, 1, 16); def.delta = +def.delta || 0;
    };
    const paint = () => {
      read();
      r.querySelector('[data-only=glyph]').hidden = def.kind !== 'glyph';
      prev.innerHTML = '';
      const cv = document.createElement('canvas'), d = DPR(), cs = Math.min(40, Math.floor(300 / def.w)), w = cs * def.w;
      cv.width = w * d; cv.height = cs * d; cv.style.width = w + 'px'; cv.style.height = cs + 'px';
      const ctx = cv.getContext('2d'); ctx.scale(d, d);
      drawCustom(ctx, 0, 0, cs, def, def.w, '#fff', '#2d2620', true);
      ctx.strokeStyle = '#2d2620'; ctx.strokeRect(.5, .5, w - 1, cs - 1);
      prev.append(cv);
    };
    r.querySelectorAll('[data-f]').forEach(i => i.addEventListener('input', paint));
    paint();
    r.querySelector('[data-ok]').onclick = () => {
      read();
      if (!def.name.trim()) def.name = CUS_KINDS[def.kind].replace(/ [^ ]+$/, '') + ` (${def.w} M)`;
      if (def.kind === 'glyph' && !def.ch.trim()) { toast('Bitte ein Zeichen eingeben'); return; }
      const i = CUSTOM.findIndex(x => x.id === def.id);
      if (i >= 0) {
        if (CUSTOM[i].w !== def.w) toast('Schon gesetzte Zeichen behalten ihre alte Breite', 3000);
        CUSTOM[i] = def;
      } else CUSTOM.push(def);
      saveCustom();
      tool = { kind: 'cab', def: { custom: def.id, w: def.w } }; editMode = 'paint';
      s.close(); this.tools(); editView.draw();
      toast('Gespeichert – tippe jetzt ins Muster');
    };
    const del = r.querySelector('[data-del]');
    if (del) del.onclick = async () => {
      s.close();
      if (!await ask(`„${def.name}“ löschen?`, { text: 'Schon gesetzte Zeichen bleiben als Fragezeichen stehen.', ok: 'Löschen', danger: true })) return;
      CUSTOM = CUSTOM.filter(x => x.id !== def.id); saveCustom();
      if (tool.kind === 'cab' && tool.def.custom === def.id) tool = { kind: 'sym', id: 'k' };
      this.tools(); editView.draw();
    };
  },
  cablePicker() {
    const s = sheet(`<h3>Zopf wählen</h3><p class="hint">Tippe dann im Muster auf die <b>linke</b> Masche, wo der Zopf beginnt. Er geht nach rechts über seine ganze Breite.</p><div class="cab-grid"></div>
      <div class="row-btns"><button class="btn" data-close>Abbrechen</button></div>`);
    const g = s.root.querySelector('.cab-grid');
    CABLES.forEach(c => {
      const b = document.createElement('button');
      b.append(glyphCanvas(null, 34, c));
      b.append(document.createTextNode(cabName(c)));
      b.classList.toggle('on', tool.kind === 'cab' && JSON.stringify(tool.def) === JSON.stringify(c));
      b.onclick = () => { tool = { kind: 'cab', def: c }; editMode = 'paint'; s.close(); this.tools(); };
      g.append(b);
    });
  },
  template() {
    const p = curPat;
    const s = sheet(`<h3>Vorlage (Foto/PDF)</h3>
      <p class="hint">Lege ein Foto oder PDF der Strickschrift unter das Raster und tippe es nach. Tipp: Foto vorher auf dieses eine Muster (z. B. A.1) zuschneiden und Maschen-/Reihenzahl im ⚙︎ passend einstellen.</p>
      <div class="row-btns" style="margin-top:4px"><button class="btn primary" id="t-file">${p.img ? 'Anderes Bild/PDF' : 'Bild oder PDF wählen'}</button>
      ${p.img ? '<button class="btn danger" id="t-del">Vorlage entfernen</button>' : ''}</div>
      <input type="file" id="t-inp" accept="image/*,application/pdf" hidden>
      <div id="t-ctl" ${p.img ? '' : 'hidden'}>
        <label><span>Sichtbarkeit</span><input type="range" id="t-op" min="0" max="1" step="0.05" value="${p.imgOp}"></label>
        <h4>Zuschneiden (%)</h4>
        ${['l:Links', 'r:Rechts', 't:Oben', 'b:Unten'].map(x => { const [k, n] = x.split(':'); return `<label><span>${n}</span><input type="range" data-crop="${k}" min="0" max="45" step="0.25" value="${p.crop[k]}"></label>`; }).join('')}
      </div>
      <div class="row-btns"><button class="btn" data-close>Fertig</button></div>`, { clear: true, onClose: saveSoon });
    const r = s.root;
    r.querySelector('#t-file').onclick = () => r.querySelector('#t-inp').click();
    r.querySelector('#t-inp').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        toast('Lade Vorlage …', 1500);
        p.img = f.type === 'application/pdf' ? await pdfToImage(f) : await shrinkImage(f);
        p.crop = { l: 0, r: 0, t: 0, b: 0 };
        saveSoon(); editView.draw(); s.close(); this.template();
      } catch (err) { toast('Konnte Datei nicht laden: ' + err.message, 4000); }
    };
    const del = r.querySelector('#t-del');
    if (del) del.onclick = () => { p.img = null; editView.draw(); saveSoon(); s.close(); };
    r.querySelector('#t-op').oninput = e => { p.imgOp = +e.target.value; editView.draw(); };
    r.querySelectorAll('[data-crop]').forEach(i => i.oninput = () => { p.crop[i.dataset.crop] = +i.value; editView.draw(); });
  },
};
$('#btn-undo').onclick = () => Editor.doUndo();
$('#btn-redo').onclick = () => Editor.doRedo();
$('#btn-tpl').onclick = () => Editor.template();
$('#btn-size').onclick = () => sizeDialog();
$('#btn-eset').onclick = () => patternSettings();
$('#btn-toknit').onclick = () => { saveNow(); show('knit'); };

function shrinkImage(file, max = 2000) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url); res(cv.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Bildformat nicht lesbar')); };
    img.src = url;
  });
}
async function pdfToImage(file) {
  const pdfjs = await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  let n = 1;
  if (pdf.numPages > 1) n = clamp(parseInt(await ask(`Das PDF hat ${pdf.numPages} Seiten`, { text: 'Auf welcher Seite ist die Strickschrift?', input: '1', ok: 'Laden' })) || 1, 1, pdf.numPages);
  const page = await pdf.getPage(n);
  const vp0 = page.getViewport({ scale: 1 });
  const vp = page.getViewport({ scale: 2000 / Math.max(vp0.width, vp0.height) });
  const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
  await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
  return cv.toDataURL('image/jpeg', 0.85);
}

/* ---------- Einstellungen ---------- */
const globalSettingsHtml = () => `
    <h4>Allgemein (alle Projekte)</h4>
    <label><span>Großer Knopf auf der</span><select id="s-btn"><option value="r" ${!SET.btnLeft ? 'selected' : ''}>rechten Seite</option><option value="l" ${SET.btnLeft ? 'selected' : ''}>linken Seite</option></select></label>
    <label><span>Pfeil bei Hinreihe</span><select id="s-arr"><option value="→" ${SET.rsArrow === '→' ? 'selected' : ''}>→ links nach rechts</option><option value="←" ${SET.rsArrow === '←' ? 'selected' : ''}>← rechts nach links</option></select></label>
    <p class="hint">Masche 1 wird auf der Seite gezählt, an der die Hinreihe beginnt.</p>`;
function readGlobal(r) {
  SET.btnLeft = r.querySelector('#s-btn').value === 'l'; SET.rsArrow = r.querySelector('#s-arr').value; saveSet();
}
// Projekt: Name, Strickart, Fortschritt
function projectSettings() {
  const pr = cur;
  const s = sheet(`<h3>Projekt-Einstellungen</h3>
    <label><span>Name</span><input type="text" id="s-name" value="${esc(pr.name)}"></label>
    <label><span>Strickart</span><select id="s-round"><option value="0" ${!pr.round ? 'selected' : ''}>Flach (hin & zurück)</option><option value="1" ${pr.round ? 'selected' : ''}>In Runden</option></select></label>
    <label><span>Reihe 1 ist eine …</span><select id="s-ws"><option value="0" ${!pr.firstWS ? 'selected' : ''}>Hinreihe</option><option value="1" ${pr.firstWS ? 'selected' : ''}>Rückreihe</option></select></label>
    <p class="hint">Größe und Wiederholung stellst du je Muster im Editor (⚙︎) ein.</p>
    ${globalSettingsHtml()}
    <div class="row-btns"><button class="btn danger" id="s-reset">Fortschritt zurücksetzen</button></div>
    <div class="row-btns"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="s-ok">Speichern</button></div>`);
  const r = s.root;
  r.querySelector('#s-reset').onclick = async () => {
    s.close();
    if (!await ask('Zurück auf Reihe 1?', { text: pr.lessons && pr.lessons.length ? 'Dein Fortschritt in allen Lektionen geht verloren.' : 'Dein Fortschritt geht verloren.', ok: 'Zurücksetzen', danger: true })) return;
    [pr, ...(pr.lessons || [])].forEach(toStart); (pr.lessons || []).forEach(l => { l.done = false; }); saveNow(); refresh();
  };
  r.querySelector('#s-ok').onclick = () => {
    pr.name = r.querySelector('#s-name').value.trim() || pr.name;
    pr.round = r.querySelector('#s-round').value === '1'; if (pr.cont && pr.cont.join) pr.cont.join.rd = true;
    pr.firstWS = r.querySelector('#s-ws').value === '1';
    if (FormCore.counted(pr.pre) && !pr.round) toast('Die Reihen vor dem Muster bestimmen, ob es mit einer Hin- oder Rückreihe beginnt', 3500);
    readGlobal(r); invalidateMasks(pr); pr.vk = null;
    saveNow(); s.close(); refresh();
  };
}
// Muster: Name, Größe, Wiederholung
function patternSettings() {
  const p = curPat;
  const s = sheet(`<h3>Muster-Einstellungen</h3>
    <label><span>Name</span><input type="text" id="s-name" value="${esc(p.name)}"></label>
    <label><span>Maschen (Breite)</span><input type="number" id="s-w" value="${p.w}" min="1" max="300" inputmode="numeric"></label>
    <label><span>Reihen (Höhe)</span><input type="number" id="s-h" value="${p.h}" min="1" max="500" inputmode="numeric"></label>
    <p class="hint">Verkleinern schneidet rechts bzw. oben ab.</p>
    <h4>Mustersatz wiederholen</h4>
    <p class="hint">Zeichne das Muster nur so weit, bis es sich wiederholt. Nach „Bis Reihe“ geht es automatisch wieder bei „Von Reihe“ weiter.</p>
    <label><span>Von Reihe</span><input type="number" id="s-rf" value="${p.rep.from}" min="1" inputmode="numeric"></label>
    <label><span>Bis Reihe</span><input type="number" id="s-rt" value="${p.rep.to}" min="1" inputmode="numeric"></label>
    <label><span>Wiederholen</span><select id="s-rm"><option value="0" ${!p.rep.times ? 'selected' : ''}>Endlos</option><option value="1" ${p.rep.times ? 'selected' : ''}>Feste Anzahl</option></select></label>
    <label id="s-rn-l" ${p.rep.times ? '' : 'hidden'}><span>Wie oft insgesamt</span><input type="number" id="s-rn" value="${p.rep.times || 2}" min="1" max="999" inputmode="numeric"></label>
    ${globalSettingsHtml()}
    <div class="row-btns"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="s-ok">Speichern</button></div>`);
  const r = s.root, val = id => r.querySelector(id).value;
  r.querySelector('#s-rm').onchange = e => { r.querySelector('#s-rn-l').hidden = e.target.value === '0'; };
  r.querySelector('#s-ok').onclick = async () => {
    const W = clamp(parseInt(val('#s-w')) || p.w, 1, 300), H = clamp(parseInt(val('#s-h')) || p.h, 1, 500);
    if ((W < p.w || H < p.h) && !await ask('Muster verkleinern?', { text: 'Abgeschnittene Kästchen (rechts bzw. oben) gehen verloren.', ok: 'Verkleinern', danger: true })) return;
    const oldH = p.h;
    p.name = val('#s-name').trim() || p.name;
    if (W !== p.w || H !== p.h) { Editor.pushUndo(Editor.snapshot()); resizePattern(p, W, H); p.ve = null; }
    let rt = parseInt(val('#s-rt')) || p.h;
    if (rt === oldH) rt = p.h; // „bis zur letzten Reihe“ wächst mit
    const from = clamp(parseInt(val('#s-rf')) || 1, 1, p.h);
    p.rep = { from, to: clamp(rt, from, p.h), times: val('#s-rm') === '0' ? 0 : clamp(parseInt(val('#s-rn')) || 1, 1, 999) };
    readGlobal(r); if (cur) cur.vk = null;
    saveNow(); s.close(); refresh();
  };
}
function refresh() {
  if (screenNow === 'knit') Knit.enter();
  if (screenNow === 'proj') Proj.render();
  if (screenNow === 'les') Lek.renderLes();
  if (screenNow === 'edit') { $('#edit-title').textContent = libEdit ? `Meine Muster › ${curPat.name}` : `${cur.name} › ${curPat.name}`; if (!curPat.ve) editView.fit(); editView.resize(); }
}

/* ---------- Beispiele beim ersten Start ---------- */
function demos() {
  // Pullover: Perlmuster (2 Reihen), Zopf (8 Reihen) – nebeneinander, mit Zwischenmaschen
  const pr = newProject({ name: 'Beispiel: Pullover' });
  const perl = newPattern({ name: 'Perlmuster', w: 4, h: 2 });
  perl.sym[0] = ['k', 'p', 'k', 'p']; perl.sym[1] = ['p', 'k', 'p', 'k'];
  const zopf = newPattern({ name: 'Zopf', w: 6, h: 8 });
  for (let r = 0; r < 8; r++) zopf.sym[r] = ['k', 'k', 'k', 'k', 'k', 'k'];
  placeCable(zopf, 4, 0, CABLES[4]);
  pr.patterns = [perl, zopf];
  pr.layout = [{ kind: 'plain', n: 3, s: 'p' }, { kind: 'pat', pid: perl.id }, { kind: 'plain', n: 2, s: 'p' },
    { kind: 'pat', pid: zopf.id }, { kind: 'plain', n: 2, s: 'p' }, { kind: 'pat', pid: perl.id }, { kind: 'plain', n: 3, s: 'p' }];
  pr.updated = Date.now();
  // Herz in Farbe
  const H = ['...........', '..XX...XX..', '.XXXX.XXXX.', '.XXXXXXXXX.', '.XXXXXXXXX.',
    '..XXXXXXX..', '...XXXXX...', '....XXX....', '.....X.....', '...........'];
  const hp = newProject({ name: 'Beispiel: Herz (Farbe)' });
  const h = newPattern({ name: 'Herz', w: 11, h: 10 });
  h.palette = ['#f3e9dc', '#c0392b', '#2d2620'];
  H.forEach((line, i) => { const r = 9 - i; [...line].forEach((ch, c) => h.col[r][c] = ch === 'X' ? 1 : 0); });
  hp.patterns = [h]; hp.layout = [{ kind: 'pat', pid: h.id }]; hp.updated = Date.now() - 1000;
  return [pr, hp];
}

/* ---------- Start ---------- */
(async function init() {
  try {
    await DB.open();
    const raw = await DB.all();
    projects = raw.map(migrate);
    library = (await DB.all('lib')).map(fixPattern);
    // umgestellte alte Einträge gleich im neuen Format speichern
    for (let i = 0; i < raw.length; i++) if (!Array.isArray(raw[i].patterns)) await DB.put(projects[i]);
    if (!projects.length && !localStorage.getItem('rw-seeded')) {
      projects = demos();
      for (const p of projects) await DB.put(p);
      localStorage.setItem('rw-seeded', '1');
    }
  } catch (e) {
    toast('Speicher nicht verfügbar: ' + e.message, 5000);
  }
  // Garne und Lektionen: ein Fehler hier darf die übrige App nicht stören
  try { await Lek.recover(); await Garn.load(); await Lek.adopt(); } catch (e) { toast('Garne nicht verfügbar: ' + (e && e.message), 4000); }
  List.render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
