'use strict';
/* =====================================================================
   Reihenweise – Strickschrift-Begleiter
   Rechte Masche = V, linke Masche = Ω.
   Rückreihen: Symbole der aktiven Reihe werden auf die Rückseiten-Masche
   umgerechnet (nicht gespiegelt). Diagramm wird von unten nach oben gelesen.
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
function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}
const inkFor = bg => lum(bg) > 0.55 ? '#2d2620' : '#ffffff';
let toastT;
function toast(msg, ms = 2200) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, ms);
}

/* ---------- Einstellungen (global) ---------- */
const SET = Object.assign({ btnLeft: false, rsArrow: '→' }, JSON.parse(localStorage.getItem('rw-set') || '{}'));
const saveSet = () => localStorage.setItem('rw-set', JSON.stringify(SET));

/* ---------- Speicher (IndexedDB) ---------- */
const DB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('reihenweise', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('p', { keyPath: 'id' });
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  tx(mode) { return this.db.transaction('p', mode).objectStore('p'); },
  all() { return new Promise((res, rej) => { const q = this.tx('readonly').getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
  put(p) { return new Promise((res, rej) => { const q = this.tx('readwrite').put(p); q.onsuccess = res; q.onerror = () => rej(q.error); }); },
  del(id) { return new Promise((res, rej) => { const q = this.tx('readwrite').delete(id); q.onsuccess = res; q.onerror = () => rej(q.error); }); },
};

let projects = [];
let cur = null;
let saveT;
function saveSoon() {
  if (!cur) return;
  clearTimeout(saveT);
  saveT = setTimeout(saveNow, 400);
}
function saveNow() {
  clearTimeout(saveT);
  if (!cur) return;
  cur.updated = Date.now();
  DB.put(cur).catch(e => toast('Speichern fehlgeschlagen: ' + e.message, 4000));
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); });
window.addEventListener('pagehide', saveNow);

/* ---------- Projekt-Modell ---------- */
function newProject({ name, w, h, round = false, firstWS = false }) {
  return {
    id: uid(), name, w, h, round, firstWS, created: Date.now(), updated: Date.now(),
    sym: grid(h, w, 'k'), col: grid(h, w, -1), cab: {}, ins: {},
    palette: ['#f3e9dc', '#2d2620', '#c0392b', '#2e86c1', '#f1c40f', '#27ae60'],
    abs: 0, rep: { from: 1, to: h, times: 0 },
    view: 'both', box: null, boxOn: false,
    img: null, imgOp: 0.5, crop: { l: 0, r: 0, t: 0, b: 0 },
    vk: null, ve: null,
  };
}
// Alte Speicherstände auf das neue Modell (absolute Reihenzahl) bringen
function migrate(p) {
  if (p.abs == null) p.abs = Array.isArray(p.hist) ? p.hist.length : 0;
  delete p.hist; delete p.row; delete p.repIdx;
  if (!p.rep) p.rep = { from: 1, to: p.h, times: 0 };
  if (!p.ins) p.ins = {};
  return p;
}
// p.abs = Anzahl fertig gestrickter Reihen. rep.times 0 = endlos.
function totalRows(p) {
  const f = p.rep.from - 1, t = p.rep.to - 1, L = t - f + 1, n = p.rep.times;
  return n === 0 ? Infinity : f + L * n + (p.h - 1 - t);
}
// absolute Reihe a → Reihe im Diagramm + Mustersatz (sat -1 = davor)
function rowAt(p, a) {
  const f = p.rep.from - 1, t = p.rep.to - 1, L = t - f + 1, n = p.rep.times;
  if (a < f) return { r: a, sat: -1 };
  const k = a - f;
  if (n === 0 || k < L * n) return { r: f + (k % L), sat: Math.floor(k / L) };
  return { r: Math.min(p.h - 1, t + 1 + (k - L * n)), sat: n };
}
const isWS = p => !p.round && ((p.abs + (p.firstWS ? 1 : 0)) % 2 === 1);
const chartRowWS = (p, r) => !p.round && ((r + (p.firstWS ? 1 : 0)) % 2 === 1);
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

/* Rand-Maske: Maschenzahl folgt den Ab- und Zunahmen, immer am Rand.
   Nach einer Hinreihe ändert sich der rechte Rand, nach einer Rückreihe der linke.
   Abnahme → ab der nächsten Reihe fällt dort eine Masche weg.
   Zunahme (Umschlag O, Zunahme Y) → ab der nächsten Reihe kommt dort eine Masche dazu,
   notfalls auch über den gezeichneten Rand hinaus.
   L[i] / R[i] > 0: so viele Maschen am Rand weg; < 0: so viele zusätzlich außerhalb. */
const MAXEXT = 200;
// Umschläge zwischen den Linien: p.ins["r,c"] = Umschlag auf der Linie links von Kästchen c (c = 0..w)
function insByRow(p) {
  const m = {};
  for (const k in p.ins || {}) { const [r, c] = k.split(',').map(Number); (m[r] = m[r] || []).push(c); }
  return m;
}
// Allgemein über eine Folge von Reihen i = 0..n-1 (rowOf: Diagrammreihe, wsOf: Rückreihe?)
function edgeMaskSeq(p, n, rowOf, wsOf) {
  const L = new Array(n).fill(0), R = new Array(n).fill(0), ins = insByRow(p);
  let extL = 0, extR = 0;
  for (let i = 0; i < n - 1; i++) {
    const r = rowOf(i);
    let net = 0;
    for (let c = Math.max(0, L[i]); c < Math.min(p.w, p.w - R[i]); c++) {
      const s = p.sym[r][c];
      net += s === 'cable' ? spanDelta(p, r + ',' + c) : (DELTA[s] || 0);
    }
    for (const c of ins[r] || []) if (c >= Math.max(0, L[i]) && c <= Math.min(p.w, p.w - R[i])) net++;
    let l = L[i], rr = R[i];
    const ws = wsOf(i);
    for (; net < 0; net++) {                 // Abnahme → Rand weg
      if (p.w - l - rr <= 1) break;
      if (ws) l++; else rr++;
    }
    for (; net > 0; net--) {                 // Zunahme → Rand dazu
      if (ws) { if (l > -MAXEXT) l--; } else { if (rr > -MAXEXT) rr--; }
    }
    L[i + 1] = l; R[i + 1] = rr;
    extL = Math.max(extL, -l); extR = Math.max(extR, -rr);
  }
  return { L, R, extL, extR };
}
// Editor: nur das gezeichnete Diagramm
const edgeMask = p => edgeMaskSeq(p, p.h, r => r, r => chartRowWS(p, r));
// Strick-Modus: über alle gestrickten Reihen hinweg, auch über Mustersätze hinaus
const absCache = new WeakMap();
function absMask(p, n) {
  let m = absCache.get(p);
  if (!m || m.n < n) {
    const N = Math.max(n, m ? m.n * 2 : 0, 64);
    m = edgeMaskSeq(p, N, i => rowAt(p, i).r, i => !p.round && ((i + (p.firstWS ? 1 : 0)) % 2 === 1));
    m.n = N; absCache.set(p, m);
  }
  return m;
}
const invalidateMask = p => absCache.delete(p);
// i = Index in der Maske, r = Diagrammreihe (im Editor gleich)
const masked = (m, p, i, c) => c < m.L[i] || c >= p.w - m.R[i];
function stitchCount(p, m, i, r = i) {
  let n = 0;
  for (let c = m.L[i]; c < p.w - m.R[i]; c++) if (c < 0 || c >= p.w || p.sym[r][c] !== 'ns') n++;
  return n;
}
// Zugenommene Masche außerhalb des Diagramms: wie die Randmasche daneben (V oder Ω)
function extSym(p, r, c) {
  const s = p.sym[r][c < 0 ? 0 : p.w - 1];
  return s === 'p' || s === 'k' ? s : 'k';
}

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
function resizeProject(p, W, H) {
  const sym = grid(H, W, 'k'), col = grid(H, W, -1), cab = {};
  for (let r = 0; r < Math.min(H, p.h); r++)
    for (let c = 0; c < Math.min(W, p.w); c++) { sym[r][c] = p.sym[r][c]; col[r][c] = p.col[r][c]; }
  for (const k in p.cab) {
    const [r, c] = k.split(',').map(Number), d = p.cab[k];
    if (r >= H || c >= W) continue;
    if (c + d.w <= W) cab[k] = d;
    else for (let i = c; i < W; i++) sym[r][i] = 'k';
  }
  const ins = {};
  for (const k in p.ins || {}) { const [r, c] = k.split(',').map(Number); if (r < H && c <= W) ins[k] = p.ins[k]; }
  Object.assign(p, { sym, col, cab, ins, w: W, h: H });
  p.rep.from = clamp(p.rep.from, 1, H);
  p.rep.to = clamp(p.rep.to, p.rep.from, H);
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
      ctx.font = `${Math.round(gs * .64)}px -apple-system, "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(S.g, x + gs / 2, y + gs * .54);
  }
  if (S.mk) {
    ctx.font = `bold ${Math.round(cs * .4)}px -apple-system, "Segoe UI", system-ui, sans-serif`;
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
    const L = x + cs * .12, R = x + W - cs * .12, T = y + cs * .2, B = y + cs * .8, M = x + W / 2, Y = y + cs / 2;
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
        ctx.font = `bold ${Math.round(cs * .62)}px -apple-system, "Segoe UI", system-ui, sans-serif`;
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

/* ---------- Diagramm-Ansicht (Editor + Strick-Modus) ---------- */
const imgCache = { src: null, el: null };
function getImg(p, onload) {
  if (!p.img) return null;
  if (imgCache.src !== p.img) {
    imgCache.src = p.img; imgCache.el = new Image();
    imgCache.el.onload = onload; imgCache.el.src = p.img;
  }
  return imgCache.el.complete && imgCache.el.naturalWidth ? imgCache.el : null;
}

class ChartView {
  constructor(mode, wrap, cv) {
    this.mode = mode; this.wrap = wrap; this.cv = cv;
    this.ctx = cv.getContext('2d');
    this.M = { l: 32, r: 32, t: 8, b: 24 };
    this.W = 0; this.H = 0; this.raf = 0;
    new ResizeObserver(() => this.resize()).observe(wrap);
    this.pointers();
  }
  get p() { return cur; }
  get v() { return this.mode === 'knit' ? this.p.vk : this.p.ve; }
  set v(x) { if (this.mode === 'knit') this.p.vk = x; else this.p.ve = x; }
  resize() {
    const r = this.wrap.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const d = DPR();
    // Breite deutlich geändert (iPad gedreht, anderes Gerät) → neu einpassen
    const changed = this.W && Math.abs(r.width - this.W) > 40;
    this.W = r.width; this.H = r.height;
    this.cv.width = Math.round(r.width * d); this.cv.height = Math.round(r.height * d);
    if (this.p && (!this.v || changed || !this.v.w0 || Math.abs(this.v.w0 - r.width) > 40)) this.fit();
    this.drawNow();
  }
  get cw() { return this.W - this.M.l - this.M.r; }
  get ch() { return this.H - this.M.t - this.M.b; }
  // Editor: Anzeigereihe = Diagrammreihe. Strick-Modus: Anzeigereihe = absolute Reihe (endlos nach oben).
  get knit() { return this.mode === 'knit'; }
  get top() { return this.knit ? 0 : this.p.h - 1; }
  get dMax() {
    if (!this.knit) return this.p.h - 1;
    const T = totalRows(this.p);
    return isFinite(T) ? T - 1 : this.p.abs + 500;
  }
  chartRow(d) { return this.knit ? rowAt(this.p, d).r : d; }
  rowY(d) { return this.M.t + this.v.oy + (this.top - d) * this.v.cs; }
  colX(c) { return this.M.l + this.v.ox + c * this.v.cs; }
  cellAt(sx, sy) {
    const p = this.p, { cs, ox, oy } = this.v;
    if (sx < this.M.l || sx > this.W - this.M.r || sy < this.M.t || sy > this.H - this.M.b) return null;
    const c = Math.floor((sx - this.M.l - ox) / cs);
    const r = this.top - Math.floor((sy - this.M.t - oy) / cs);
    // Strick-Modus: auch zugenommene Maschen außerhalb des Diagramms antippbar
    const lo = this.knit && this.mask ? -this.mask.extL : 0, hi = this.knit && this.mask ? p.w - 1 + this.mask.extR : p.w - 1;
    // bx = nächste senkrechte Linie (für Umschläge zwischen den Maschen)
    const bx = Math.round((sx - this.M.l - ox) / cs), nearLine = Math.abs((sx - this.M.l - ox) / cs - bx) < 0.3;
    return (c >= lo && c <= hi && r >= 0 && r <= this.dMax) ? { r, c, bx, nearLine } : null;
  }
  fit() {
    const p = this.p; if (!p || !this.W) return;
    // Breite inkl. zugenommener Maschen außerhalb (im Strick-Modus rund um die aktuelle Reihe)
    const m = this.knit ? absMask(p, p.abs + 60) : edgeMask(p);
    let eL = 0, eR = 0;
    const a = this.knit ? Math.max(0, p.abs - 2) : 0, b = this.knit ? p.abs + 6 : p.h - 1;
    for (let i = a; i <= b && i < m.L.length; i++) { eL = Math.max(eL, -m.L[i]); eR = Math.max(eR, -m.R[i]); }
    const W = p.w + eL + eR;
    if (this.mode === 'knit') {
      const cs = clamp(Math.floor(this.cw / W), 14, 46);
      this.v = { cs, ox: Math.max(0, (this.cw - W * cs) / 2) + eL * cs, oy: 0, w0: this.W };
      this.placeRow(p.abs, this.H * 0.62);
    } else {
      const cs = clamp(Math.floor(Math.min(this.cw / W, this.ch / p.h)), 6, 40);
      this.v = { cs, ox: Math.max(0, (this.cw - W * cs) / 2) + eL * cs, oy: Math.max(0, (this.ch - p.h * cs) / 2), w0: this.W };
    }
    this.extKey = eL + ',' + eR;
  }
  // aktive Reihe an eine bestimmte Bildschirmhöhe legen (Mitte der Reihe = sy)
  placeRow(d, sy) {
    const v = this.v;
    v.oy = sy - v.cs / 2 - this.M.t - (this.top - d) * v.cs;
  }
  zoomBy(f, cx = this.M.l + this.cw / 2, cy = this.M.t + this.ch / 2) {
    const v = this.v, cs = clamp(v.cs * f, 5, 90);
    const px = (cx - this.M.l - v.ox) / v.cs, py = (cy - this.M.t - v.oy) / v.cs;
    v.cs = cs; v.ox = cx - this.M.l - px * cs; v.oy = cy - this.M.t - py * cs;
    this.draw(); saveSoon();
  }
  draw() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.drawNow(); }); }
  drawNow() {
    const p = this.p; if (!p || !this.W || !this.v) return;
    const ctx = this.ctx, d = DPR(), M = this.M, { cs, ox, oy } = this.v;
    const knit = this.mode === 'knit';
    const view = knit ? p.view : 'both';
    const active = knit ? p.abs : -1;
    const ws = knit && isWS(p);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = '#f6f1ea'; ctx.fillRect(0, 0, this.W, this.H);

    const top = this.top, dMax = this.dMax;
    const c0 = clamp(Math.floor(-ox / cs), 0, p.w - 1), c1 = clamp(Math.floor((this.cw - ox) / cs), 0, p.w - 1);
    // sichtbare Anzeigereihen (dHi oben, dLo unten)
    const dHi = clamp(top - Math.floor(-oy / cs), 0, dMax), dLo = clamp(top - Math.floor((this.ch - oy) / cs), 0, dMax);
    const gx = this.colX(0), gy = this.rowY(dMax), gw = p.w * cs, gh = this.rowY(0) + cs - gy;
    // Maske je Anzeigereihe dd (Editor: Diagrammreihe, Strick-Modus: absolute Reihe)
    const mask = this.mask = knit ? absMask(p, dHi + 2) : edgeMask(p);
    const eL = mask.extL, eR = mask.extR;               // zugenommene Maschen außerhalb
    const fx = this.colX(-eL), fw = (p.w + eL + eR) * cs; // ganze Breite inkl. Zunahmen
    const ec0 = clamp(Math.floor(-ox / cs), -eL, p.w - 1 + eR), ec1 = clamp(Math.floor((this.cw - ox) / cs), -eL, p.w - 1 + eR);

    ctx.save();
    ctx.beginPath(); ctx.rect(M.l, M.t, this.cw, this.ch); ctx.clip();

    // Zellen
    const cables = [];
    for (let dd = dLo; dd <= dHi; dd++) {
      const r = this.chartRow(dd), y = this.rowY(dd);
      const wsRow = ws && dd === active;
      for (let c = c0; c <= c1; c++) {
        const s = p.sym[r][c];
        if (s === 'cov') continue;
        if (masked(mask, p, dd, c)) continue;
        // Zopf, der links außerhalb beginnt, trotzdem zeichnen
        const x = this.colX(c);
        const bg = cellBg(p, r, c, view);
        if (s === 'cable') { cables.push([x, y, p.cab[r + ',' + c], bg]); continue; }
        ctx.fillStyle = bg; ctx.fillRect(x, y, cs, cs);
        if (view !== 'col' && s !== 'ns') drawGlyph(ctx, wsRow ? SYM[s].ws : s, x, y, cs, inkFor(bg));
      }
      // Zöpfe, deren Anfang links vom sichtbaren Bereich liegt
      if (p.sym[r][c0] === 'cov') {
        let cc = c0; while (cc > 0 && p.sym[r][cc] === 'cov') cc--;
        if (p.sym[r][cc] === 'cable') cables.push([this.colX(cc), y, p.cab[r + ',' + cc], cellBg(p, r, cc, view)]);
      }
      // Durch Zunahme dazugekommene Maschen außerhalb des Diagramms (hellgrün)
      for (let c = ec0; c <= ec1; c++) {
        if ((c >= 0 && c < p.w) || masked(mask, p, dd, c)) continue;
        const x = this.colX(c), s = extSym(p, r, c);
        ctx.fillStyle = '#e6f2dc'; ctx.fillRect(x, y, cs, cs);
        ctx.strokeStyle = 'rgba(45,38,32,.3)'; ctx.lineWidth = 1; ctx.strokeRect(Math.round(x) + .5, Math.round(y) + .5, cs - 1, cs - 1);
        if (view !== 'col') drawGlyph(ctx, wsRow ? SYM[s].ws : s, x, y, cs, '#2d2620');
      }
    }
    // Vorlagenbild (nur Editor)
    if (!knit) {
      const img = getImg(p, () => this.draw());
      if (img) {
        const cr = p.crop, iw = img.naturalWidth, ih = img.naturalHeight;
        const sx = iw * cr.l / 100, sy = ih * cr.t / 100;
        const sw = Math.max(1, iw * (1 - (cr.l + cr.r) / 100)), sh = Math.max(1, ih * (1 - (cr.t + cr.b) / 100));
        ctx.globalAlpha = p.imgOp; ctx.drawImage(img, sx, sy, sw, sh, gx, gy, gw, gh); ctx.globalAlpha = 1;
      }
    }
    // Rasterlinien
    ctx.beginPath();
    for (let c = c0; c <= c1 + 1; c++) { const x = Math.round(this.colX(c)) + .5; ctx.moveTo(x, gy); ctx.lineTo(x, gy + gh); }
    for (let dd = dLo - 1; dd <= dHi; dd++) { const y = Math.round(this.rowY(dd)) + .5; ctx.moveTo(gx, y); ctx.lineTo(gx + gw, y); }
    ctx.strokeStyle = 'rgba(45,38,32,.22)'; ctx.lineWidth = 1; ctx.stroke();
    // 10er-Linien (Maschen); im Editor auch 10er-Reihen
    ctx.beginPath();
    for (let c = c0; c <= c1 + 1; c++) if (c % 10 === 0) { const x = Math.round(this.colX(c)) + .5; ctx.moveTo(x, gy); ctx.lineTo(x, gy + gh); }
    if (!knit) for (let r = 0; r <= p.h; r += 10) { const y = Math.round(this.rowY(r - 1)) + .5; ctx.moveTo(gx, y); ctx.lineTo(gx + gw, y); }
    ctx.strokeStyle = 'rgba(45,38,32,.5)'; ctx.stroke();
    // Strick-Modus: kräftige Linie, wo ein neuer Mustersatz beginnt
    if (knit) {
      ctx.beginPath();
      for (let dd = Math.max(1, dLo); dd <= dHi + 1; dd++) {
        if (rowAt(p, dd).r !== rowAt(p, dd - 1).r + 1) { const y = Math.round(this.rowY(dd - 1)) + .5; ctx.moveTo(fx - 6, y); ctx.lineTo(fx + fw + 6, y); }
      }
      ctx.strokeStyle = '#2d6a8a'; ctx.lineWidth = 2.5; ctx.setLineDash([8, 5]); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
    }
    // Zöpfe
    for (const [x, y, c, bg] of cables) if (c) drawSpan(ctx, x, y, cs, c, bg, inkFor(bg), view !== 'col');
    // Durch Abnahme weggefallene Randmaschen: grau schraffiert
    for (let dd = dLo; dd <= dHi; dd++) {
      const r = this.chartRow(dd), y = this.rowY(dd);
      if (!mask.L[dd] && !mask.R[dd]) continue;
      for (const [a, b] of [[0, mask.L[dd]], [p.w - mask.R[dd], p.w]]) {
        if (a >= b) continue;
        const x = this.colX(a), w = (b - a) * cs;
        ctx.fillStyle = '#cfc7be'; ctx.fillRect(x, y, w, cs);
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, cs); ctx.clip();
        ctx.strokeStyle = 'rgba(45,38,32,.25)'; ctx.lineWidth = 1; ctx.beginPath();
        for (let k = -cs; k < w + cs; k += Math.max(5, cs / 3)) { ctx.moveTo(x + k, y + cs); ctx.lineTo(x + k + cs, y); }
        ctx.stroke(); ctx.restore();
        ctx.strokeStyle = 'rgba(45,38,32,.22)'; ctx.strokeRect(x + .5, y + .5, w - 1, cs - 1);
      }
    }
    // Rahmen
    ctx.strokeStyle = '#2d2620'; ctx.lineWidth = 1.5; ctx.strokeRect(gx, gy, gw, gh);
    // Umschläge (O) sitzen auf der Linie zwischen zwei Maschen
    const insR = insByRow(p);
    for (let dd = dLo; dd <= dHi; dd++) {
      const r = this.chartRow(dd), list = insR[r];
      if (!list) continue;
      const y = this.rowY(dd) + cs / 2, rad = Math.max(3, cs * .27);
      for (const c of list) {
        const x = this.colX(c);
        ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fillStyle = '#fff'; ctx.fill();
        ctx.lineWidth = Math.max(1.4, cs * .08); ctx.strokeStyle = '#2d2620'; ctx.stroke();
      }
    }

    // Blass machen: fertig = stark, kommend = leicht
    if (knit) {
      const ay = this.rowY(active);
      ctx.fillStyle = 'rgba(246,241,234,.5)'; ctx.fillRect(fx - 2 - cs / 2, gy - 2, fw + 4 + cs, ay - gy + 2);
      ctx.fillStyle = 'rgba(246,241,234,.82)'; ctx.fillRect(fx - 2 - cs / 2, ay + cs, fw + 4 + cs, gy + gh - ay - cs + 2);
      ctx.lineWidth = 3.5; ctx.strokeStyle = '#e4572e';
      ctx.strokeRect(fx - 2, ay - 2, fw + 4, cs + 4);
    }
    ctx.restore();

    // Ränder mit Reihen- und Maschennummern
    ctx.fillStyle = '#f6f1ea';
    ctx.fillRect(0, 0, M.l, this.H); ctx.fillRect(this.W - M.r, 0, M.r, this.H);
    ctx.fillRect(0, this.H - M.b, this.W, M.b);
    const step = cs >= 16 ? 1 : cs >= 9 ? 2 : 5;
    // Reihennummern direkt neben dem Raster
    const lx = clamp(fx - M.l / 2 - 1, M.l / 2, this.W - M.r / 2), rx = clamp(fx + fw + M.r / 2 + 1, M.l / 2, this.W - M.r / 2);
    ctx.textBaseline = 'middle';
    for (let dd = dLo; dd <= dHi; dd++) {
      const r = this.chartRow(dd), y = this.rowY(dd) + cs / 2;
      const isA = dd === active;
      if (!isA && (r + 1) % step !== 0 && r !== 0) continue;
      if (isA) {
        ctx.fillStyle = '#e4572e';
        for (const cx of [lx, rx]) {
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(cx - M.l / 2 + 1, y - 11, M.l - 3, 22, 6) : ctx.rect(cx - M.l / 2 + 1, y - 11, M.l - 3, 22);
          ctx.fill();
        }
      }
      ctx.fillStyle = isA ? '#fff' : '#8a7d70';
      ctx.font = `${isA ? 'bold ' : ''}12px -apple-system, "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(r + 1, lx, y);
      if (knit) ctx.fillText(r + 1, rx, y);
    }
    // Editor: rechts die Maschenzahl jeder Reihe (blau)
    if (!knit) {
      ctx.font = '11px -apple-system, "Segoe UI", system-ui, sans-serif'; ctx.fillStyle = '#2d6a8a';
      for (let dd = dLo; dd <= dHi; dd++) {
        const r = dd, y = this.rowY(dd) + cs / 2;
        const n = stitchCount(p, mask, r);
        // Hinweis: im Editor zeigt die Zählung den 1. Mustersatz
        const changed = r > 0 && n !== stitchCount(p, mask, r - 1);
        if (!changed && (r + 1) % step !== 0 && r !== 0) continue;
        ctx.font = `${changed ? 'bold ' : ''}11px -apple-system, "Segoe UI", system-ui, sans-serif`;
        ctx.fillText(n, rx, y);
      }
      ctx.font = '9px -apple-system, "Segoe UI", system-ui, sans-serif';
      ctx.fillText('M', rx, Math.max(M.t + 6, this.rowY(dMax) - 8));
    }
    // Maschennummern direkt unter dem Raster (oder am unteren Rand, wenn es länger ist)
    const ny = Math.min(gy + gh + 12, this.H - 12);
    ctx.fillStyle = '#f6f1ea'; ctx.fillRect(M.l, ny - 10, this.cw, 20);
    ctx.fillStyle = '#8a7d70'; ctx.font = '11px -apple-system, "Segoe UI", system-ui, sans-serif'; ctx.textAlign = 'center';
    for (let c = c0; c <= c1; c++) {
      const n = stitchNo(p, c);
      if (n % step !== 0 && n !== 1) continue;
      const x = this.colX(c) + cs / 2;
      if (x < M.l || x > this.W - M.r) continue;
      ctx.fillText(n, x, ny);
    }
  }

  /* --- Touch: 1 Finger = schieben/malen/antippen, 2 Finger = zoomen --- */
  pointers() {
    const cv = this.cv, pts = new Map();
    let g = null;
    const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.addEventListener('pointerdown', e => {
      if (!this.p) return;
      cv.setPointerCapture(e.pointerId);
      const q = pos(e); pts.set(e.pointerId, q);
      if (pts.size === 1) {
        g = { type: 'one', sx: q.x, sy: q.y, ox: this.v.ox, oy: this.v.oy, t0: Date.now(), moved: false, paint: false };
        if (this.mode === 'edit' && editMode !== 'pan') { g.paint = true; Editor.strokeStart(); Editor.paintLine(this, q.x, q.y); }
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
        else if (!g.moved && Date.now() - g.t0 < 450 && this.mode === 'knit') Knit.tap(this.cellAt(q.x, q.y));
      }
      if (pts.size === 0) { g = null; saveSoon(); }
      else if (g && g.type === 'pinch') g = { type: 'none' };
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('wheel', e => {
      e.preventDefault();
      if (!this.p) return;
      if (e.ctrlKey) { const q = pos(e); this.zoomBy(Math.exp(-e.deltaY * 0.01), q.x, q.y); }
      else { this.v.ox -= e.deltaX; this.v.oy -= e.deltaY; this.draw(); saveSoon(); }
    }, { passive: false });
  }
}

/* ---------- Bildschirme ---------- */
let screenNow = 'list';
function show(name) {
  screenNow = name;
  for (const s of ['list', 'edit', 'knit']) $('#scr-' + s).hidden = s !== name;
  $('#info').hidden = true;
  if (name === 'knit') Knit.enter(); else Wake.off();
  if (name === 'edit') Editor.enter();
  if (name === 'list') { saveNow(); cur = null; List.render(); }
}
document.querySelectorAll('[data-act=home]').forEach(b => b.onclick = () => show('list'));

/* ---------- Bildschirm an lassen ---------- */
const Wake = {
  lock: null,
  async on() {
    try { if ('wakeLock' in navigator && !this.lock) { this.lock = await navigator.wakeLock.request('screen'); this.lock.addEventListener('release', () => this.lock = null); } } catch (e) { /* nicht unterstützt */ }
  },
  off() { if (this.lock) { this.lock.release().catch(() => {}); this.lock = null; } },
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && screenNow === 'knit') Wake.on(); });

/* ---------- Sheets ---------- */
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
function progressText(p) {
  if (!p.abs) return 'Noch nicht begonnen';
  const { r, sat } = rowAt(p, p.abs);
  return `Bei Reihe ${r + 1}${sat >= 0 ? ` · Satz ${sat + 1}${p.rep.times ? '/' + p.rep.times : ''}` : ''} · ${p.abs} gestrickt`;
}

/* ---------- Projektliste ---------- */
const List = {
  render() {
    const el = $('#proj-list');
    projects.sort((a, b) => b.updated - a.updated);
    if (!projects.length) { el.innerHTML = '<div class="empty">Noch kein Muster. Tippe auf „+ Neues Muster“.</div>'; return; }
    el.innerHTML = projects.map(p => `
      <div class="card" data-id="${p.id}">
        <canvas width="152" height="152"></canvas>
        <div class="meta"><b>${esc(p.name)}</b>
          <small>${p.w} Maschen × ${p.h} Reihen${p.round ? ' · in Runden' : ''}<br>
          ${progressText(p)}</small></div>
        <div class="acts">
          <button class="btn primary" data-a="knit">Stricken</button>
          <button class="btn" data-a="edit">Bearbeiten</button>
          <button class="btn ghost" data-a="more">⋯</button>
        </div>
      </div>`).join('');
    el.querySelectorAll('.card').forEach(card => {
      const p = projects.find(x => x.id === card.dataset.id);
      this.thumb(card.querySelector('canvas'), p);
      card.querySelectorAll('[data-a]').forEach(b => b.onclick = () => this.act(p, b.dataset.a));
    });
  },
  thumb(cv, p) {
    const ctx = cv.getContext('2d'), S = cv.width, cs = Math.min(S / p.w, S / p.h);
    const ox = (S - p.w * cs) / 2, oy = (S - p.h * cs) / 2;
    for (let r = 0; r < p.h; r++) for (let c = 0; c < p.w; c++) {
      const s = p.sym[r][c];
      let f = cellBg(p, r, c, 'both');
      if (f === '#ffffff') f = s === 'p' ? '#e3d8cb' : (s === 'cable' || s === 'cov') ? '#c9a27e' : '#fffdf9';
      ctx.fillStyle = f; ctx.fillRect(ox + c * cs, oy + (p.h - 1 - r) * cs, Math.ceil(cs), Math.ceil(cs));
    }
  },
  act(p, a) {
    if (a === 'knit' || a === 'edit') { cur = p; show(a); return; }
    const s = sheet(`<h3>${esc(p.name)}</h3><div class="menu-list">
      <button class="btn" data-m="ren">Umbenennen</button>
      <button class="btn" data-m="dup">Duplizieren</button>
      <button class="btn" data-m="exp">Exportieren (Datei teilen/sichern)</button>
      <button class="btn danger" data-m="del">Löschen</button>
      <button class="btn ghost" data-close>Abbrechen</button></div>`);
    s.root.querySelectorAll('[data-m]').forEach(b => b.onclick = async () => {
      s.close();
      const m = b.dataset.m;
      if (m === 'ren') { const n = await ask('Neuer Name', { input: p.name, ok: 'Speichern' }); if (n && n.trim()) { p.name = n.trim(); await DB.put(p); this.render(); } }
      if (m === 'dup') { const c = JSON.parse(JSON.stringify(p)); Object.assign(c, { id: uid(), name: p.name + ' (Kopie)', created: Date.now(), updated: Date.now(), abs: 0, vk: null }); projects.push(c); await DB.put(c); this.render(); }
      if (m === 'exp') exportProject(p);
      if (m === 'del' && await ask(`„${p.name}“ löschen?`, { text: 'Das Muster und dein Fortschritt sind danach weg. Das kann nicht rückgängig gemacht werden.', ok: 'Endgültig löschen', danger: true })) {
        try { await DB.del(p.id); projects = projects.filter(x => x.id !== p.id); this.render(); toast('Gelöscht'); }
        catch (e) { toast('Löschen fehlgeschlagen: ' + e.message, 4000); }
      }
    });
  },
  newDialog() {
    const s = sheet(`<h3>Neues Muster</h3>
      <label><span>Name</span><input type="text" id="n-name" value="Mein Muster"></label>
      <p class="hint">Zeichne nur so viel, bis sich das Muster wiederholt – die App wiederholt es dann endlos nach oben.</p>
      <label><span>Maschen (Breite)</span><input type="number" id="n-w" value="12" min="1" max="300" inputmode="numeric"></label>
      <label><span>Reihen bis zur Wiederholung</span><input type="number" id="n-h" value="8" min="1" max="500" inputmode="numeric"></label>
      <label><span>Strickart</span><select id="n-round"><option value="0">Flach (hin & zurück)</option><option value="1">In Runden</option></select></label>
      <label><span>Reihe 1 ist eine …</span><select id="n-ws"><option value="0">Hinreihe</option><option value="1">Rückreihe</option></select></label>
      <div class="row-btns"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="n-ok">Anlegen</button></div>`);
    s.root.querySelector('#n-ok').onclick = async () => {
      const w = clamp(parseInt(s.root.querySelector('#n-w').value) || 20, 1, 300);
      const h = clamp(parseInt(s.root.querySelector('#n-h').value) || 24, 1, 500);
      const p = newProject({ name: s.root.querySelector('#n-name').value.trim() || 'Muster', w, h,
        round: s.root.querySelector('#n-round').value === '1', firstWS: s.root.querySelector('#n-ws').value === '1' });
      projects.push(p); await DB.put(p); s.close(); cur = p; show('edit');
    };
  },
};
$('#btn-new').onclick = () => List.newDialog();
$('#btn-import').onclick = () => $('#file-import').click();
$('#file-import').onchange = async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const p = JSON.parse(await f.text());
    if (p.app !== 'reihenweise' || !Array.isArray(p.sym) || !p.w || !p.h) throw new Error('Keine Reihenweise-Datei');
    for (const d of p.customDefs || []) if (!cusDef(d.id)) CUSTOM.push(d);
    saveCustom();
    delete p.app; delete p.customDefs; migrate(p); p.id = uid(); p.updated = Date.now();
    projects.push(p); await DB.put(p); List.render(); toast('Importiert: ' + p.name);
  } catch (err) { toast('Import fehlgeschlagen: ' + err.message, 4000); }
};
async function exportProject(p) {
  // benutzte eigene Zeichen mitnehmen
  const ids = new Set(Object.values(p.cab).filter(d => d && d.custom).map(d => d.custom));
  const data = JSON.stringify({ app: 'reihenweise', ...p, customDefs: CUSTOM.filter(d => ids.has(d.id)) });
  const name = (p.name.replace(/[^\wäöüÄÖÜß-]+/g, '_') || 'muster') + '.json';
  const file = new File([data], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: p.name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ---------- Strick-Modus ---------- */
const knitView = new ChartView('knit', $('#knit-wrap'), $('#knit-cv'));
const Knit = {
  enter() {
    const p = cur;
    invalidateMask(p); // Muster kann im Editor geändert worden sein
    $('#knit-main').classList.toggle('left', SET.btnLeft);
    knitView.resize();
    if (!p.vk) knitView.fit();
    this.update(); this.box();
    Wake.on();
  },
  update() {
    const p = cur, ws = isWS(p);
    const rsA = SET.rsArrow, wsA = rsA === '→' ? '←' : '→';
    $('#knit-arrow').textContent = ws ? wsA : rsA;
    $('#knit-side').textContent = p.round ? 'Runde' : ws ? 'Rückreihe' : 'Hinreihe';
    $('#knit-dir').classList.toggle('ws', ws);
    const { r, sat } = rowAt(p, p.abs);
    $('#knit-row').textContent = `${p.round ? 'Runde' : 'Reihe'} ${r + 1} / ${p.h}`;
    const sub = [`${stitchCount(p, absMask(p, p.abs + 2), p.abs, r)} M`];
    if (sat >= 0 && (!p.rep.times || sat < p.rep.times)) sub.push(`Satz ${sat + 1}${p.rep.times ? ' / ' + p.rep.times : ''}`);
    sub.push(`gesamt ${p.abs + 1}.`);
    $('#knit-sub').textContent = sub.join(' · ');
    document.querySelectorAll('#view-seg button').forEach(b => b.classList.toggle('on', b.dataset.v === p.view));
    $('#btn-box').classList.toggle('on', p.boxOn);
    knitView.draw();
  },
  move(fn) {
    const p = cur, sy = knitView.rowY(p.abs) + knitView.v.cs / 2;
    const inView = sy > knitView.M.t && sy < knitView.H - knitView.M.b;
    fn();
    knitView.placeRow(p.abs, inView ? sy : knitView.H * 0.62);
    $('#info').hidden = true;
    this.update(); saveSoon();
  },
  next() {
    const p = cur;
    if (p.abs + 1 >= totalRows(p)) { toast('🎉 Fertig – das war die letzte Reihe!', 3500); return; }
    this.move(() => { p.abs++; });
    const { r, sat } = rowAt(p, p.abs);
    if (r === p.rep.from - 1 && sat > 0) toast(`Mustersatz ${sat + 1} beginnt – wieder ab Reihe ${r + 1}`);
    if (navigator.vibrate) navigator.vibrate(15);
  },
  prev() {
    const p = cur;
    if (!p.abs) { toast('Du bist am Anfang'); return; }
    this.move(() => { p.abs--; });
  },
  tap(cell) {
    const info = $('#info');
    if (!cell) { info.hidden = true; return; }
    const p = cur, dd = cell.r, r = rowAt(p, dd).r;
    const ws = isWS(p) && dd === p.abs;
    const RW = `${p.round ? 'Runde' : 'Reihe'} ${r + 1}`;
    const say = html => {
      info.innerHTML = html; info.hidden = false;
      clearTimeout(this.infoT); this.infoT = setTimeout(() => info.hidden = true, 7000);
    };
    // Umschlag auf der Linie?
    if (cell.nearLine && p.ins[r + ',' + cell.bx]) {
      return say(`<b>${RW}</b> <small>(gesamt ${dd + 1}.)</small><br><span class="g">O</span> Umschlag zwischen zwei Maschen: ${SYM.yo.how}.<br><small>Ab der nächsten Reihe ist dadurch am Rand eine Masche mehr.</small>`);
    }
    if (cell.c < 0 || cell.c >= p.w) {
      const s = extSym(p, r, cell.c), S = SYM[ws ? SYM[s].ws : s];
      return say(`<b>${RW}</b> <small>(gesamt ${dd + 1}.)</small><br><span class="g">${S.g}</span> Zugenommene Masche (durch Umschlag/Zunahme weiter unten): ${S.how}.`);
    }
    let { c } = cell;
    while (c > 0 && p.sym[r][c] === 'cov') c--;
    const s = p.sym[r][c];
    let html = `<b>${RW} · Masche ${stitchNo(p, c)}</b> <small>(gesamt ${dd + 1}.)</small><br>`;
    if (masked(absMask(p, dd + 2), p, dd, cell.c)) {
      return say(html + 'Keine Masche – diese Randmasche ist durch eine Abnahme weiter unten weggefallen.');
    }
    if (s === 'cable') {
      const d = p.cab[r + ',' + c];
      html += `<b>${esc(spanName(d))}</b> – ${esc(spanHow(d, ws))}`;
    } else {
      const S = SYM[ws ? SYM[s].ws : s];
      html += `<span class="g">${S.g ? esc(S.g) + (S.mk ? '<sup>Ω</sup>' : '') : '▢'}</span> ${S.name}: ${ws ? (SYM[s].howWS || S.how) : S.how}`;
    }
    const noWsText = s === 'cable' && p.cab[r + ',' + c]?.custom && !cusDef(p.cab[r + ',' + c].custom)?.howWS;
    if (ws && !noWsText) html += '<br><small>Rückreihe – schon für die Rückseite umgerechnet.</small>';
    else if (dd !== p.abs && !p.round) html += '<br><small>Ansicht wie auf der schönen Seite.</small>';
    const ci = p.col[r][c];
    if (ci >= 0 && p.palette[ci]) html += `<br><small>Farbe: <span style="display:inline-block;width:14px;height:14px;border-radius:3px;vertical-align:-2px;border:1px solid #fff;background:${p.palette[ci]}"></span> Farbe ${ci + 1}</small>`;
    info.innerHTML = html; info.hidden = false;
    clearTimeout(this.infoT); this.infoT = setTimeout(() => info.hidden = true, 7000);
  },
  /* Rechteck-Lesehilfe */
  box() {
    const p = cur, b = $('#box');
    b.hidden = !p.boxOn;
    if (!p.boxOn) return;
    if (!p.box) {
      const cs = knitView.v.cs;
      p.box = { x: knitView.M.l + 8, y: knitView.rowY(p.abs) - cs * 0.4, w: Math.min(knitView.cw - 16, cs * 8), h: cs * 1.8 };
    }
    const W = knitView.W, H = knitView.H;
    p.box.w = clamp(p.box.w, 40, W); p.box.h = clamp(p.box.h, 24, H);
    p.box.x = clamp(p.box.x, 0, W - 40); p.box.y = clamp(p.box.y, 30, H - 24);
    Object.assign(b.style, { left: p.box.x + 'px', top: p.box.y + 'px', width: p.box.w + 'px', height: p.box.h + 'px' });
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
    const p = cur, used = new Set(), cabs = new Map();
    for (let r = 0; r < p.h; r++) for (let c = 0; c < p.w; c++) {
      const s = p.sym[r][c];
      if (s === 'cable') { const d = p.cab[r + ',' + c]; if (d) cabs.set(d.custom ? 'c:' + d.custom + ':' + d.w : JSON.stringify(d), d); }
      else if (s !== 'cov') { used.add(s); if (!p.round) used.add(SYM[s].ws); }
    }
    if (Object.keys(p.ins).length) used.add('yo');
    const rows = SYM_ORDER.filter(k => used.has(k)).map(k => `<div data-k="${k}"></div><div><b>${SYM[k].name}</b><small>${SYM[k].how}</small></div>`);
    const crow = [...cabs.values()].map((d, i) => `<div data-c="${i}"></div><div><b>${esc(spanName(d))}</b><small>Hinreihe: ${esc(spanHow(d, false))}${!p.round ? '<br>Rückreihe: ' + esc(spanHow(d, true)) : ''}</small></div>`);
    const s = sheet(`<h3>Zeichenerklärung</h3>
      <p class="hint">Rechte Masche = V, linke Masche = Ω. Kleines Ω im Kästchen = die Links-Variante. Auf Rückreihen zeigt die aktive Reihe automatisch, was du auf der Rückseite strickst.</p>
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
$('#btn-kedit').onclick = () => show('edit');
$('#btn-kset').onclick = () => settingsDialog();
$('#btn-box').onclick = () => { cur.boxOn = !cur.boxOn; Knit.box(); Knit.update(); saveSoon(); };
document.querySelectorAll('#view-seg button').forEach(b => b.onclick = () => { cur.view = b.dataset.v; Knit.update(); saveSoon(); });
Knit.boxDrag($('#box .box-grip'), 'move');
Knit.boxDrag($('#box .box-rz'), 'size');
$('#info').onclick = () => $('#info').hidden = true;
new ResizeObserver(() => { if (cur && screenNow === 'knit') Knit.box(); }).observe($('#knit-wrap'));

/* ---------- Editor ---------- */
let editMode = 'paint';
let tool = { kind: 'sym', id: 'k' };
const editView = new ChartView('edit', $('#edit-wrap'), $('#edit-cv'));
const Editor = {
  undo: [], snap: null, last: null,
  enter() {
    $('#edit-title').textContent = cur.name;
    this.undo = [];
    editView.resize();
    this.tools();
  },
  snapshot() { return JSON.stringify({ sym: cur.sym, col: cur.col, cab: cur.cab, ins: cur.ins }); },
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
  strokeCancel() { if (this.snap) { Object.assign(cur, JSON.parse(this.snap)); this.snap = null; editView.draw(); } },
  strokeEnd() {
    if (this.snap && this.snap !== this.snapshot()) { this.undo.push(this.snap); if (this.undo.length > 40) this.undo.shift(); saveSoon(); }
    this.snap = null;
    // Muster durch Zunahmen breiter/schmaler geworden → Ansicht neu einpassen
    const m = edgeMask(cur);
    if (editView.extKey !== m.extL + ',' + m.extR) { editView.fit(); editView.draw(); }
  },
  doUndo() {
    const s = this.undo.pop();
    if (!s) { toast('Nichts zum Rückgängigmachen'); return; }
    Object.assign(cur, JSON.parse(s)); editView.draw(); saveSoon();
  },
  paintAt(view, sx, sy) {
    const cell = view.cellAt(sx, sy); if (!cell) return;
    const p = cur, r = cell.r;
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
    // Symbole
    const sr = $('#tool-sym'); sr.innerHTML = '';
    const er = document.createElement('button');
    er.textContent = '⌫ Radierer'; er.title = 'Kästchen löschen (zurück auf V, ohne Farbe)';
    er.classList.toggle('on', tool.kind === 'erase');
    er.onclick = () => { tool = { kind: 'erase' }; if (editMode === 'pan') editMode = 'paint'; this.tools(); };
    sr.append(er);
    // Eigene Zeichen (Linien, Dreiecke …)
    const isCus = tool.kind === 'cab' && tool.def.custom;
    const eb = document.createElement('button');
    eb.classList.toggle('on', !!isCus);
    if (isCus) eb.append(glyphCanvas(null, 30, tool.def)); else eb.textContent = '★ Eigene…';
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
    // Farben
    const cr = $('#tool-col'); cr.innerHTML = '';
    const none = document.createElement('button');
    none.textContent = '⌫ Farbe'; none.title = 'Farbe entfernen';
    none.classList.toggle('on', tool.kind === 'col' && tool.idx === -1);
    none.onclick = () => { tool = { kind: 'col', idx: -1 }; if (editMode === 'pan') editMode = 'paint'; this.tools(); };
    cr.append(none);
    cur.palette.forEach((hex, i) => {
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
    add.onclick = () => { cur.palette.push('#888888'); const i = cur.palette.length - 1; tool = { kind: 'col', idx: i }; this.tools(); this.pickColor(i); saveSoon(); };
    cr.append(add);
  },
  pickColor(i) {
    const inp = $('#color-pick');
    inp.value = cur.palette[i];
    inp.oninput = () => { cur.palette[i] = inp.value; editView.draw(); };
    inp.onchange = () => { cur.palette[i] = inp.value; this.tools(); editView.draw(); saveSoon(); };
    inp.click();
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
      <p class="hint">Bei Abnahme fällt ab der nächsten Reihe am Rand eine Masche weg (nach Hinreihe rechts, nach Rückreihe links).</p>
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
    const p = cur;
    const s = sheet(`<h3>Vorlage (Foto/PDF)</h3>
      <p class="hint">Lege ein Foto oder PDF der Strickschrift unter das Raster und tippe es nach. Tipp: Foto vorher auf die Strickschrift zuschneiden und die Maschen-/Reihenzahl im ⚙︎ passend einstellen.</p>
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
$('#btn-tpl').onclick = () => Editor.template();
$('#btn-eset').onclick = () => settingsDialog();
$('#btn-toknit').onclick = () => show('knit');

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
function settingsDialog() {
  const p = cur;
  const s = sheet(`<h3>Einstellungen</h3>
    <h4>Muster</h4>
    <label><span>Name</span><input type="text" id="s-name" value="${esc(p.name)}"></label>
    <label><span>Maschen (Breite)</span><input type="number" id="s-w" value="${p.w}" min="1" max="300" inputmode="numeric"></label>
    <label><span>Reihen (Höhe)</span><input type="number" id="s-h" value="${p.h}" min="1" max="500" inputmode="numeric"></label>
    <p class="hint">Verkleinern schneidet rechts bzw. oben ab.</p>
    <label><span>Strickart</span><select id="s-round"><option value="0" ${!p.round ? 'selected' : ''}>Flach (hin & zurück)</option><option value="1" ${p.round ? 'selected' : ''}>In Runden</option></select></label>
    <label><span>Reihe 1 ist eine …</span><select id="s-ws"><option value="0" ${!p.firstWS ? 'selected' : ''}>Hinreihe</option><option value="1" ${p.firstWS ? 'selected' : ''}>Rückreihe</option></select></label>
    <h4>Mustersatz wiederholen</h4>
    <p class="hint">Zeichne das Muster nur so weit, bis es sich wiederholt. Nach „Bis Reihe“ geht es automatisch wieder bei „Von Reihe“ weiter.</p>
    <label><span>Von Reihe</span><input type="number" id="s-rf" value="${p.rep.from}" min="1" inputmode="numeric"></label>
    <label><span>Bis Reihe</span><input type="number" id="s-rt" value="${p.rep.to}" min="1" inputmode="numeric"></label>
    <label><span>Wiederholen</span><select id="s-rm"><option value="0" ${!p.rep.times ? 'selected' : ''}>Endlos</option><option value="1" ${p.rep.times ? 'selected' : ''}>Feste Anzahl</option></select></label>
    <label id="s-rn-l" ${p.rep.times ? '' : 'hidden'}><span>Wie oft insgesamt</span><input type="number" id="s-rn" value="${p.rep.times || 2}" min="1" max="999" inputmode="numeric"></label>
    <h4>Allgemein (alle Muster)</h4>
    <label><span>Großer Knopf auf der</span><select id="s-btn"><option value="r" ${!SET.btnLeft ? 'selected' : ''}>rechten Seite</option><option value="l" ${SET.btnLeft ? 'selected' : ''}>linken Seite</option></select></label>
    <label><span>Pfeil bei Hinreihe</span><select id="s-arr"><option value="→" ${SET.rsArrow === '→' ? 'selected' : ''}>→ links nach rechts</option><option value="←" ${SET.rsArrow === '←' ? 'selected' : ''}>← rechts nach links</option></select></label>
    <p class="hint">Masche 1 wird auf der Seite gezählt, an der die Hinreihe beginnt.</p>
    <div class="row-btns">
      <button class="btn danger" id="s-reset">Fortschritt zurücksetzen</button>
    </div>
    <div class="row-btns"><button class="btn" data-close>Abbrechen</button><button class="btn primary" id="s-ok">Speichern</button></div>`);
  const r = s.root, val = id => r.querySelector(id).value;
  r.querySelector('#s-rm').onchange = e => { r.querySelector('#s-rn-l').hidden = e.target.value === '0'; };
  r.querySelector('#s-reset').onclick = async () => {
    s.close();
    if (!await ask('Zurück auf Reihe 1?', { text: 'Dein Fortschritt geht verloren.', ok: 'Zurücksetzen', danger: true })) return;
    p.abs = 0; p.vk = null; saveSoon(); refresh();
  };
  r.querySelector('#s-ok').onclick = async () => {
    const W = clamp(parseInt(val('#s-w')) || p.w, 1, 300), H = clamp(parseInt(val('#s-h')) || p.h, 1, 500);
    if ((W < p.w || H < p.h) && !await ask('Muster verkleinern?', { text: 'Abgeschnittene Kästchen (rechts bzw. oben) gehen verloren.', ok: 'Verkleinern', danger: true })) return;
    const oldH = p.h;
    p.name = val('#s-name').trim() || p.name;
    if (W !== p.w || H !== p.h) {
      Editor.undo.push(Editor.snapshot());
      resizeProject(p, W, H); p.ve = null;
    }
    p.round = val('#s-round') === '1';
    p.firstWS = val('#s-ws') === '1';
    let rt = parseInt(val('#s-rt')) || p.h;
    if (rt === oldH) rt = p.h; // „bis zur letzten Reihe“ wächst mit
    const from = clamp(parseInt(val('#s-rf')) || 1, 1, p.h);
    p.rep = { from, to: clamp(rt, from, p.h), times: val('#s-rm') === '0' ? 0 : clamp(parseInt(val('#s-rn')) || 1, 1, 999) };
    p.vk = null;
    SET.btnLeft = val('#s-btn') === 'l'; SET.rsArrow = val('#s-arr'); saveSet();
    saveSoon(); s.close(); refresh();
  };
}
function refresh() {
  if (screenNow === 'knit') { Knit.enter(); }
  if (screenNow === 'edit') { $('#edit-title').textContent = cur.name; editView.resize(); }
}

/* ---------- Beispiele beim ersten Start ---------- */
function demos() {
  // Zopf: 12 Maschen, Rapport 8 Reihen, 3/3-Zopf auf Hinreihe 5 – wiederholt sich endlos
  const z = newProject({ name: 'Beispiel: Zopf', w: 12, h: 8 });
  for (let r = 0; r < 8; r++) {
    z.sym[r] = ['p', 'p', 'p', 'k', 'k', 'k', 'k', 'k', 'k', 'p', 'p', 'p'];
  }
  placeCable(z, 4, 3, CABLES[4]);
  z.updated = Date.now() - 1000;
  // Herz in Farbe
  const H = ['...........', '..XX...XX..', '.XXXX.XXXX.', '.XXXXXXXXX.', '.XXXXXXXXX.',
    '..XXXXXXX..', '...XXXXX...', '....XXX....', '.....X.....', '...........'];
  const h = newProject({ name: 'Beispiel: Herz (Farbe)', w: 11, h: 10 });
  h.palette = ['#f3e9dc', '#c0392b', '#2d2620'];
  H.forEach((line, i) => { const r = 9 - i; [...line].forEach((ch, c) => h.col[r][c] = ch === 'X' ? 1 : 0); });
  return [z, h];
}

/* ---------- Start ---------- */
(async function init() {
  try {
    await DB.open();
    projects = (await DB.all()).map(migrate);
    if (!projects.length && !localStorage.getItem('rw-seeded')) {
      projects = demos();
      for (const p of projects) await DB.put(p);
      localStorage.setItem('rw-seeded', '1');
    }
  } catch (e) {
    toast('Speicher nicht verfügbar: ' + e.message, 5000);
  }
  List.render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
