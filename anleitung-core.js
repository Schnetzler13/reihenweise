'use strict';
/* Vorhandene Strickanleitung (eingefügter Text) in Schritte zerlegen und die Zahlen der eigenen Größe heraussuchen.
   Reine Textregeln ohne Internet, in Node testbar. */
(function (root) {
  const SZ = '(?:X{0,4}S|M|X{0,6}L|[2-7]XL|ONE SIZE)', NUM = '\\d+(?:[.,]\\d+)?(?:[½¼¾])?', SEP = '(?:\\s*[-–—/]\\s*|\\s*[(\\[{]\\s*|\\s*[)\\]}]\\s*(?:[-–—/,]\\s*)?|,\\s+)';
  // Größenzeile finden: „S - M - L“, „XS (S) M (L)“, „S/M - L/XL“ …
  function findSizes(text) {
    const re = new RegExp(`(?<![A-Za-zÄÖÜäöü])${SZ}(?:(?:\\s*[-–—/,(\\[)\\]]+\\s*|\\s+)${SZ})+(?![A-Za-zÄÖÜäöü])`, 'g');
    let best = [];
    for (const m of text.match(re) || []) { const a = m.match(new RegExp(`(?<![A-Z])${SZ}(?![A-Z])`, 'g')) || []; if (a.length > best.length && new Set(a).size === a.length) best = a; }
    return best;
  }
  const NUMRE = new RegExp(NUM, 'g'), SEQ = () => new RegExp(`(?<![\\d.,])[(\\[{]?\\s*${NUM}(?:${SEP}${NUM})+\\s*[)\\]}]?`, 'g');
  // Text in Stücke: {t} normal oder {t, all} = ausgewählte Zahl samt Originalliste
  function pick(text, k, i) {
    if (!(k > 1)) return [{ t: text }];
    const out = []; let pos = 0, m; const re = SEQ();
    while ((m = re.exec(text))) {
      const nums = m[0].match(NUMRE); if (nums.length !== k) continue;
      let s = m.index, e = s + m[0].length, str = m[0];
      const lead = str.match(/^\s*/)[0].length; s += lead; str = str.slice(lead);
      const trail = str.match(/\s*$/)[0].length; e -= trail; str = str.slice(0, str.length - trail);
      const open = (str.match(/[(\[{]/g) || []).length, close = (str.match(/[)\]}]/g) || []).length;
      if (close > open) { e--; str = str.slice(0, -1); } else if (open > close && /^[(\[{]/.test(str)) { s++; str = str.slice(1); }
      if (s > pos) out.push({ t: text.slice(pos, s) }); out.push({ t: nums[i], all: str }); pos = e;
    }
    if (pos < text.length) out.push({ t: text.slice(pos) });
    return out;
  }
  const plain = (text, k, i) => pick(text, k, i).map(x => x.t).join('');
  // gezählte Angaben eines Schritts (nach Auswahl der Größe)
  function facts(text) {
    const out = [], re = new RegExp(`(${NUM})\\s*(?:neue\\s+|weitere\\s+|rechte\\s+|linke\\s+)?(Maschen|Masche|Reihen|Reihe|Runden|Runde|cm|mm)(?![a-zäöü])`, 'gi'); let m;
    while ((m = re.exec(text))) { const u = /^m(asche)/i.test(m[2]) ? 'Maschen' : /^reihe/i.test(m[2]) ? 'Reihen' : /^runde/i.test(m[2]) ? 'Runden' : m[2].toLowerCase(); if (!out.some(f => f.n === m[1] && f.u === u)) out.push({ n: m[1], u }); }
    return out;
  }
  const ACTS = [[/anschlag|angeschlagen|schlagen an|anschlagen/i, '⊥', 'anschlagen'], [/auffass|aufgenommen|aufnehmen|auffangen/i, '⤴', 'auffassen'], [/zunehm|zugenommen|zunahme|\baufstricken/i, '＋', 'zunehmen'], [/abnehm|abgenommen|abnahme|zusammenstrick|zusammengestrickt/i, '－', 'abnehmen'], [/verkürzte/i, '↩', 'verkürzte Reihen'],
    [/abkett|abgekettet/i, '▬', 'abketten'], [/stilllegen|stillgelegt|hilfsfaden/i, '⏸', 'stilllegen'], [/zur runde|in runden|rundstrick/i, '○', 'in Runden'], [/hin und zurück|hin- und|hin und her|hin- und rückreihen/i, '⇄', 'hin und zurück'], [/zusammennäh|vernähen|annähen|naht/i, '🪡', 'nähen'], [/bündchen/i, '‖', 'Bündchen']];
  const actions = t => ACTS.filter(([re]) => re.test(t)).map(([, icon, name]) => ({ icon, name }));
  const PARTS = [[/gr(?:ö|oe)(?:ß|ss)e|material|garn|nadel|maschenprobe|hinweis|erklärung|tipp|tip\b|kraus|raglanzunahme|diagramm|fertige maße|masse|abkürzung|allgemein|übersicht|kurzbeschreibung|knöpfe|knopf/i, 'info'],
    [/rücken-?\s*(?:und|&|\+)\s*vorderteil|vorder-?\s*(?:und|&|\+)\s*(?:rücken|rückteil)|rumpf|körper|korpus/i, 'body'], [/ärmel/i, 'sleeve'], [/hals|kragen|blende|rollkragen/i, 'neck'], [/recht\w*\s+(?:vordere\w*\s+)?(?:schulter|vorder)/i, 'right'], [/link\w*\s+(?:vordere\w*\s+)?(?:schulter|vorder)/i, 'left'],
    [/rücken|rückteil|hinter/i, 'back'], [/vorderteil|vorne/i, 'front'], [/passe|raglan|schulter/i, 'yoke']];
  const partOf = t => (PARTS.find(([re]) => re.test(t)) || [0, 'other'])[1];
  const ABBR = /(?:\b(?:ca|bzw|z\.\s?B|d\.\s?h|usw|evtl|inkl|Nr|max|min|M|R|Rd|Rd\.|re|li|zus|str|abn|zun|Nd|Lm|Umschl|verschr|wdh|abk|ggf|vgl|Abb|s)\.|\d\.)$/i;
  function sentences(p) { // an Satzenden trennen, Abkürzungen und Aufzählungszahlen nicht
    const parts = p.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„"(\d*=])/), out = [];
    for (const s of parts) { if (out.length && ABBR.test(out[out.length - 1])) out[out.length - 1] += ' ' + s; else out.push(s); }
    return out.map(s => s.trim()).filter(Boolean);
  }
  const isHead = l => l.length <= 70 && /[A-Za-zÄÖÜäöü]{3}/.test(l) && (l === l.toUpperCase() && !/[.!?]$/.test(l) || /^[^.!?]{3,60}:$/.test(l));
  function split(text) {
    const steps = []; let title = 'Anfang', part = 'other';
    for (let l of text.replace(/\r/g, '').split('\n')) {
      l = l.replace(/\s+/g, ' ').trim(); if (!l || /^[-–—=_*•.]+$/.test(l)) continue;
      if (isHead(l)) { title = l.replace(/:$/, ''); part = partOf(title); continue; }
      const m = l.match(/^([A-ZÄÖÜ0-9][A-ZÄÖÜß0-9 ()\/&+,.-]{2,58}):\s*(.+)$/); let rest = l;
      if (m && m[1] === m[1].toUpperCase() && /[A-ZÄÖÜ]{3}/.test(m[1])) { title = m[1].trim(); part = partOf(title); rest = m[2]; }
      for (const t of sentences(rest)) steps.push({ title, part, text: t });
    }
    return steps;
  }
  const api = { findSizes, pick, plain, facts, actions, partOf, sentences, split };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.AnleitungCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
