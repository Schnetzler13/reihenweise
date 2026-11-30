'use strict';
/* Umrechnen von einem Garn auf ein anderes – reine Rechnung, ohne Oberfläche.
   Eine Maschenprobe ist { m, r }: Maschen und Reihen auf 10 × 10 cm.
   Umgerechnet werden nur Zahlen vor M / R / x im Text; cm bleiben immer gleich. */
(function (root) {
  const LET = 'A-Za-zÄÖÜäöüß';
  // „104 M“, „12 re M“, „30 Reihen“, „30 x“, auch Größenlisten „104-108-112 M“
  const RX = new RegExp(`(\\d+(?:\\s*[-–/]\\s*\\d+)*)(\\s*(?:re\\.?|li\\.?|rechte|linke)?\\s*)(Maschen|Masche|M|Reihen|Reihe|Runden|Runde|Rd|R|[Mm]al|-mal|x|×)(?![${LET}\\d])`, 'g');
  const kind = u => /^M(asche|$)/.test(u) ? 'M' : /^R/.test(u) ? 'R' : 'X';
  const SHAPE = /zunehm|zugenommen|zunahme|abnehm|abgenommen|abnahme|aufnehm|abkett/i;
  const gcdRest = (n, rep) => ((n % rep) + rep) % rep;
  const same = (a, b) => !a || !b || (a.m === b.m && a.r === b.r);

  /* Eine Zahl umrechnen. rep > 1: auf ganze Rapporte runden. Der Rest aus der Anleitung
     (z. B. Randmaschen: 44 = 5 × 8 + 4) bleibt dabei erhalten. */
  function num(n, k, from, to, rep = 0) {
    if (same(from, to)) return n;
    const x = n * (k === 'R' ? to.r / from.r : to.m / from.m);
    if (k === 'M' && rep > 1 && n >= rep) { const rest = gcdRest(n, rep); return Math.max(1, Math.round((x - rest) / rep)) * rep + rest; }
    return Math.max(1, Math.round(x));
  }

  /* Text → Stücke. Zahlen-Stücke: { key, k, nums, seps, tail, auto }, sonst { t }.
     auto = wird ohne Antippen umgerechnet. Nicht automatisch: kleine Zahlen unter 5
     („2 M zusammen“), „alle 6 R“ / „jede 4 R“ und „x“ ohne Zu-/Abnahme in der Zeile. */
  function parse(text) {
    const out = [];
    String(text || '').split('\n').forEach((line, li) => {
      if (li) out.push({ t: '\n' });
      let at = 0, i = 0, m; RX.lastIndex = 0;
      while ((m = RX.exec(line))) {
        const before = line.slice(0, m.index);
        if (/[\d.,]$/.test(before) || new RegExp(`[${LET}]$`).test(before)) continue;
        const after = line.slice(m.index + m[0].length), k = kind(m[3]);
        const nums = m[1].split(/\s*[-–/]\s*/).map(Number), seps = m[1].match(/\s*[-–/]\s*/g) || [];
        let auto = Math.min(...nums) >= 5;
        if (k === 'R' && /(?:alle|jede[nrsm]?)\s*$/i.test(before)) auto = false;
        if (k === 'M' && /^\s*(?:re|li|rechts|links)?\.?\s*(?:verschr\S*\s*)?zus/i.test(after)) auto = false;
        if (k === 'X' && !SHAPE.test(line)) auto = false;
        if (at < m.index) out.push({ t: line.slice(at, m.index) });
        out.push({ key: line + '|' + i++, k, nums, seps, tail: m[2] + m[3], auto, change: k === 'M' && SHAPE.test(line) });
        at = m.index + m[0].length;
      }
      if (at < line.length) out.push({ t: line.slice(at) });
    });
    return out;
  }
  const isOn = (tok, flip) => !!(flip && flip[tok.key]) !== tok.auto;
  const orig = tok => tok.nums.map((n, i) => (i ? tok.seps[i - 1] : '') + n).join('');
  // Zu-/Abnahmen („12 M zunehmen“) sind ein Unterschied, keine Gesamtzahl → nicht auf Rapport runden
  const value = (tok, from, to, rep) => tok.nums.map((n, i) => (i ? tok.seps[i - 1] : '') + num(n, tok.k, from, to, tok.change ? 0 : rep)).join('');
  // Nur Schalter behalten, deren Zeile es noch gibt
  function prune(flip, text) { const k = new Set(parse(text).map(t => t.key)), o = {}; for (const x in flip || {}) if (k.has(x)) o[x] = 1; return o; }
  // „alle 2 R … 30 x zunehmen“: Anzahl wird umgerechnet, Abstand nicht → Höhe prüfen
  const warnRhythm = text => String(text || '').split('\n').some(l => SHAPE.test(l) && /(?:alle|jede[nrsm]?)\s*\d/i.test(l));
  const warnChange = text => parse(text).some(t => t.change && t.auto);
  // Vorschlag: gezeichnetes Muster ist ein Rapport, wenn der Text mindestens doppelt so viele Maschen nennt
  function guessRep(w, text) { const mx = Math.max(0, ...parse(text).filter(t => t.k === 'M').flatMap(t => t.nums)); return w > 1 && mx >= 2 * w ? w : 0; }

  const api = { num, parse, isOn, orig, value, prune, warnRhythm, warnChange, guessRep, same };
  if (typeof module !== 'undefined') module.exports = api; else root.GarnCore = api;
})(typeof self !== 'undefined' ? self : this);
