'use strict';
/* Form eines Strickstücks – reine Rechnung, ohne Oberfläche.
   Reihen-Index i: 0 = erste Reihe des Musters, negativ = Reihen vor dem Muster (-1 = direkt darunter).
   pre  = [{ t: Text, k: 'H'|'R'|'' }]  von unten nach oben; k '' = nur Text, zählt nicht als Reihe
   form = { on, start, edge, edgeSym, steps: [{ a: 'inc'|'dec'|'even', side: 'both'|'L'|'R', times, every, n }] }
   stop = { mode: ''|'row'|'cm', row, mp1, cm, r, last: ''|'H'|'R', then, extra } */
(function (root) {
  const int = (v, d = 0) => { const n = Math.round(+v); return Number.isFinite(n) ? n : d; };
  const P = pre => (Array.isArray(pre) ? pre : []);
  const counted = pre => P(pre).filter(r => r.k).length;
  const at = (pre, i) => P(pre)[P(pre).length + i];
  const start = pre => -P(pre).length || 0;
  // Ist die erste Musterreihe eine Rückreihe? Sie folgt auf die letzte gezählte Reihe davor.
  function firstWS(pre, dflt) { const c = P(pre).filter(r => r.k); return c.length ? c[c.length - 1].k === 'H' : !!dflt; }
  function isWS(pre, dflt, round, i) { if (round) return false; if (i < 0) { const r = at(pre, i); return !!r && r.k === 'R'; } return (i + (firstWS(pre, dflt) ? 1 : 0)) % 2 === 1; }
  // Reihennummer, wie sie angezeigt wird (0 = nur Text)
  function rowNo(pre, i) { if (i >= 0) return counted(pre) + i + 1; const r = at(pre, i); return r && r.k ? counted(P(pre).slice(0, P(pre).length + i + 1)) : 0; }
  const index = (pre, no) => int(no) - counted(pre) - 1;

  /* Sichtbarer Ausschnitt der Strickschrift je Reihe: Spalten lo(i) … hi(i)-1 (ohne Form: alles).
     Zu-/Abnahme in Reihe i wirkt ab Reihe i+1. */
  function shape(form, W) {
    const full = { on: false, err: '', warn: '', edge: 0, lo: () => 0, hi: () => W, ev: () => null, rows: 0, marks: [] };
    if (!form || !form.on) return full;
    const n0 = int(form.start), edge = Math.max(0, int(form.edge)), L = [0], R = [0], ev = [], marks = [];
    const bad = err => ({ ...full, err });
    if (!(n0 >= 1)) return bad('Bitte eintragen, mit wie vielen Maschen das Muster beginnt.');
    for (const s of form.steps || []) {
      const times = int(s.times), every = int(s.every, 1) || 1, n = int(s.n, 1) || 1;
      if (!(times >= 1) || every < 1 || n < 1) return bad('Bitte bei jedem Schritt die Anzahl eintragen.');
      if (ev.length + times * (s.a === 'even' ? 1 : every) > 2000) return bad('Das sind mehr als 2000 Reihen.');
      const d = s.a === 'even' ? 0 : (s.a === 'dec' ? -1 : 1) * n, len = s.a === 'even' ? times : times * every;
      for (let j = 0; j < len; j++) {
        const hit = d && j % every === 0, l = hit && s.side !== 'R' ? d : 0, r = hit && s.side !== 'L' ? d : 0;
        ev.push(hit ? { l, r } : null); L.push(L[L.length - 1] + l); R.push(R[R.length - 1] + r);
        if (n0 + L[L.length - 1] + R[R.length - 1] < 1) return bad('So bleibt keine Masche übrig.');
      }
      marks.push({ i: ev.length, n: n0 + L[L.length - 1] + R[R.length - 1] });
    }
    const mL = Math.max(...L), mR = Math.max(...R), need = n0 + mL + mR;
    if (need > W) return bad(`Die Form braucht ${need} Maschen, die Strickschrift hat nur ${W}.`);
    const lo0 = mL + Math.floor((W - need) / 2), k = i => Math.max(0, Math.min(i, ev.length));
    return { on: true, err: '', warn: need < W ? `Die Strickschrift ist ${W} Maschen breit, die Form braucht ${need}. Außen bleiben ${W - need} Maschen verdeckt.` : '',
      edge, lo: i => lo0 - L[k(i)], hi: i => lo0 + n0 + R[k(i)], ev: i => (i >= 0 ? ev[i] || null : null), rows: ev.length, marks };
  }

  /* Letzte Reihe. r = Reihen auf 10 cm (für Zentimeter). Ergebnis i = Index der letzten Reihe. */
  function stop(st, pre, dfltWS, round, r) {
    const none = { on: false, err: '' };
    if (!st || !st.mode) return none;
    let i, mp1 = null, want = 0;
    if (st.mode === 'row') {
      if (!(int(st.row) >= 1)) return { on: false, err: 'Bitte die letzte Reihe eintragen.' };
      i = index(pre, st.row);
    } else {
      const g = +st.r > 0 ? +st.r : +r;
      if (!(int(st.mp1) >= 1) || !(+st.cm > 0)) return { on: false, err: 'Bitte Messpunkt 1 und die Zentimeter eintragen.' };
      if (!(g > 0)) return { on: false, err: 'Für die Zentimeter fehlt deine Maschenprobe (Reihen auf 10 cm).' };
      mp1 = index(pre, st.mp1); want = +st.cm * g / 10; i = mp1 + Math.max(1, Math.round(want)); r = g;
    }
    if (i < 0) return { on: false, err: 'Das Ende muss nach dem Anfang des Musters liegen.' };
    if (st.last && !round) {
      const ok = j => j >= 0 && isWS(pre, dfltWS, false, j) === (st.last === 'R');
      if (!ok(i)) i = mp1 !== null && mp1 + want < i && i - 1 > mp1 && ok(i - 1) ? i - 1 : i + 1;
    }
    i = Math.max(0, mp1 !== null ? mp1 + 1 : 0, i + int(st.extra));
    const rows = mp1 !== null ? i - mp1 : 0;
    return { on: true, err: '', i, mp1, rows, cm: mp1 !== null ? Math.round(rows * 100 / r) / 10 : 0 };
  }

  const api = { start, counted, at, firstWS, isWS, rowNo, index, shape, stop };
  if (typeof module !== 'undefined') module.exports = api; else root.FormCore = api;
})(typeof self !== 'undefined' ? self : this);
