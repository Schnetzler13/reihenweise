'use strict';
/* Eigene Anleitungen: Lektionen, Skizzen und Kästchen (ohne Oberfläche, in Node testbar) */
(function (root) {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), W = 1000, H = 700, MAX = 120;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const newGrid = (w = 12, h = 10) => ({ w, h, round: false, sym: Array.from({ length: h }, () => Array(w).fill('k')), col: Array.from({ length: h }, () => Array(w).fill('')) });
  const newLesson = n => ({ id: uid(), t: 'Lektion ' + n, text: '', pic: 'sketch', part: 'other', bg: 'karo', sketch: [], grid: null, cnt: 0, rows: 0, ok: {} });
  const newGuide = name => ({ id: uid(), own: true, name, lessons: [newLesson(1)], pos: 0 });
  // Eine Zeile = ein Schritt zum Abhaken
  const lines = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);
  function move(a, i, d) { const j = i + d; if (i < 0 || j < 0 || i >= a.length || j >= a.length) return false; [a[i], a[j]] = [a[j], a[i]]; return true; }
  const lessonDone = l => { const n = lines(l.text).length; return n > 0 ? lines(l.text).every((_, i) => l.ok[i]) : !!l.ok.all; };
  // Haken gehören zur Zeile, nicht zur Nummer: beim Umschreiben wandern sie mit dem Text mit
  function setText(l, text) {
    const old = lines(l.text).map((t, i) => [t, !!l.ok[i]]), ok = {};
    lines(text).forEach((t, i) => { const k = old.findIndex(([o, v]) => v && o === t); if (k >= 0) { ok[i] = true; old.splice(k, 1); } });
    if (!lines(text).length && l.ok.all) ok.all = true; l.text = text; l.ok = ok;
  }
  // Kästchen an einer Seite ergänzen (+1) oder wegnehmen (−1); Gezeichnetes bleibt stehen
  function resize(g, side, d) {
    const row = side === 'top' || side === 'bottom', n = (row ? g.h : g.w) + d; if (n < 1 || n > MAX) return false;
    for (const [m, v] of [[g.sym, 'k'], [g.col, '']]) {
      if (row) { if (side === 'top') d > 0 ? m.push(Array(g.w).fill(v)) : m.pop(); else d > 0 ? m.unshift(Array(g.w).fill(v)) : m.shift(); }
      else for (const r of m) { if (side === 'right') d > 0 ? r.push(v) : r.pop(); else d > 0 ? r.unshift(v) : r.shift(); }
    }
    if (row) g.h = n; else g.w = n; return true;
  }
  // Rückreihe umrechnen. 3 zusammen hat keine einfache Entsprechung und bleibt stehen.
  const wsSym = (s, SYM) => s === 'cdd' || s === 'p3tog' ? s : (SYM[s] && SYM[s].ws) || s;
  const rowInfo = (g, cnt) => ({ r: cnt % g.h, sat: Math.floor(cnt / g.h) + 1, ws: !g.round && cnt % 2 === 1 });
  // Skizze: Striche als [x0,y0,x1,y1,…] auf einem Blatt von 1000 × 700
  const pt = (x, y) => [Math.round(clamp(x, 0, W) * 10) / 10, Math.round(clamp(y, 0, H) * 10) / 10];
  const snap = v => Math.round(v / 25) * 25;
  function addPoint(s, x, y, min = 3) { const [a, b] = pt(x, y), n = s.p.length; if (n >= 2 && Math.hypot(s.p[n - 2] - a, s.p[n - 1] - b) < min) return false; s.p.push(a, b); return true; }
  function segDist(x, y, a, b, c, d) { const L = (c - a) ** 2 + (d - b) ** 2, t = L ? clamp(((x - a) * (c - a) + (y - b) * (d - b)) / L, 0, 1) : 0; return Math.hypot(x - a - t * (c - a), y - b - t * (d - b)); }
  function hit(list, x, y, r = 16) { // oberster getroffener Strich
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i], R = r + (s.w || 4) / 2;
      if (s.k === 'text') { const w = Math.max(30, s.t.length * 17); if (Math.abs(x - s.p[0]) < w / 2 + r && Math.abs(y - s.p[1]) < 20 + r / 2) return i; continue; }
      if (s.p.length === 2 && Math.hypot(x - s.p[0], y - s.p[1]) < R) return i;
      for (let j = 0; j + 3 < s.p.length; j += 2) if (segDist(x, y, s.p[j], s.p[j + 1], s.p[j + 2], s.p[j + 3]) < R) return i;
    }
    return -1;
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const color = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#2d2620';
  function strokeSvg(s) {
    const c = color(s.c), w = clamp(+s.w || 4, 1, 40), p = s.p.map(Number);
    if (s.k === 'text') return `<text x="${p[0]}" y="${p[1]}" fill="${c}" font-size="34" text-anchor="middle" dominant-baseline="middle" font-family="system-ui, sans-serif">${esc(s.t)}</text>`;
    if (s.k === 'dim') { const [a, b, e, d] = p, n = Math.hypot(e - a, d - b) || 1, ux = -(d - b) / n * 14, uy = (e - a) / n * 14, flip = uy > 0 || (uy === 0 && ux > 0) ? -1 : 1, mx = (a + e) / 2 + ux * 1.9 * flip, my = (b + d) / 2 + uy * 1.9 * flip; return `<g stroke="${c}" stroke-width="3"><line x1="${a}" y1="${b}" x2="${e}" y2="${d}"/><line x1="${a - ux}" y1="${b - uy}" x2="${a + ux}" y2="${b + uy}"/><line x1="${e - ux}" y1="${d - uy}" x2="${e + ux}" y2="${d + uy}"/></g><text x="${mx.toFixed(1)}" y="${my.toFixed(1)}" fill="${c}" font-size="30" text-anchor="middle" dominant-baseline="middle" font-family="system-ui, sans-serif">${esc(s.t || '')}</text>`; }
    if (p.length === 2) return `<circle cx="${p[0]}" cy="${p[1]}" r="${w / 2}" fill="${c}"/>`;
    return `<polyline points="${p.join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  const api = { W, H, MAX, newGrid, newLesson, newGuide, lines, move, lessonDone, setText, resize, wsSym, rowInfo, addPoint, hit, snap, strokeSvg, uid };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EigeneCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
