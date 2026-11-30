'use strict';
/* Rechenkern für Schnitte (ohne Oberfläche, in Node testbar).
   Alles wird in cm entworfen und erst hier über die Maschenprobe in Maschen/Reihen umgerechnet.

   Europäische Schulter von oben:
   Die ganze Schulterneigung liegt im Rückenteil. Damit die Schulterlinie am Körper sitzt, ist die Schräge
   doppelt so hoch wie die Neigung (2 × drop); das Vorderteil beginnt gerade an dieser Schräge.
   Rücken: (2·drop) + (arm − drop) = arm + drop  =  Vorderteil. Beide haben exakt gleich viele Reihen.
   Armausschnitt: (arm − drop) hinten + (arm + drop) vorne + Achsel = 2·arm + Achsel. */
(function (root) {
  const even = n => 2 * Math.round(n / 2);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // total möglichst gleichmäßig auf n Plätze verteilen
  const spread = (total, n) => Array.from({ length: n }, (_, i) => Math.floor((i + 1) * total / n) - Math.floor(i * total / n));

  // DROPS-Garngruppen nach Maschen auf 10 cm (A 23–26, B 20–22, C 16–19, D 12–15, E 9–11, F 5–8)
  function yarnGroup(m) {
    if (!(m > 0)) return '?';
    if (m >= 26.5) return 'feiner als A';
    if (m >= 22.5) return 'A';
    if (m >= 19.5) return 'B';
    if (m >= 15.5) return 'C';
    if (m >= 11.5) return 'D';
    if (m >= 8.5) return 'E';
    if (m >= 4.5) return 'F';
    return 'gröber als F';
  }

  const MEASURES = [
    ['bust', 'Brustumfang', 50, 180], ['shoulder', 'Schulterbreite (Schulterpunkt zu Schulterpunkt)', 20, 65],
    ['neck', 'Halsumfang', 20, 60], ['armhole', 'Achseltiefe (Schulterpunkt senkrecht bis Achsel)', 10, 40],
    ['upperArm', 'Oberarmumfang', 15, 60], ['wrist', 'Handgelenkumfang', 10, 30],
    ['body', 'Länge Achsel bis Saum', 10, 80], ['arm', 'Armlänge Achsel bis Handgelenk', 20, 70],
  ];
  const r1 = v => Math.round(v * 10) / 10;
  /* Armkugel: oben ein Drittel gerade, Seiten schräg. Ihr Rand muss so lang sein wie der Armausschnitt
     ohne Achselsteg (2 × Tiefe), sonst kräuselt oder spannt der Ärmel. Daraus folgt die Höhe. */
  function capHeight(upperArm, underarm, armDepth) {
    const up = Math.max(1, upperArm - underarm), side = armDepth - up / 6;
    return side > up / 3 ? Math.sqrt(side * side - up * up / 9) : 0;
  }
  /* Vorschläge aus den Körpermaßen; jeder Wert lässt sich im Schnitt überschreiben.
     style 'drop': überschnittene Schulter (fast so breit wie der Pulli), 'slim': Schulternaht sitzt auf der Schulter */
  function defaults(f, ease, easeArm, style = 'drop') {
    const chest = r1(f.bust + ease), armDepth = r1(f.armhole + 2), neckW = r1(f.neck * 0.45);
    const drop = style === 'drop', underarm = r1(drop ? clamp(3 + (chest / 2 - 51) * 0.32, 2, 12) : clamp(chest * 0.05, 2, 9));
    const crossW = r1(drop ? chest / 2 - underarm : f.shoulder + Math.max(0, ease) * 0.1);
    const upperArm = r1(drop ? Math.max(f.upperArm + easeArm, 2 * armDepth * 0.9) : f.upperArm + easeArm);
    const capH = r1(clamp(capHeight(upperArm, underarm, armDepth), 2, 30));
    return {
      chest, hem: chest, neckW, crossW, drop: drop ? r1(clamp((crossW - neckW) * 0.118, 3, 7)) : 4, armDepth, frontNeck: 8, underarm,
      upperArm, wrist: r1(f.wrist + 5), bodyLen: f.body, sleeveLen: drop ? r1(Math.max(5, f.arm + f.shoulder / 2 + f.armhole * 0.35 - crossW / 2 - capH)) : f.arm,
      capH, ribBody: 5, ribSleeve: 5, ribNeck: 3,
    };
  }
  // Beispielgrößen zum Ansehen ohne eigene Maße (runde Werte, keine Maßtabelle)
  const SIZES = [['XS', 80, 35, 34, 17, 26, 15], ['S', 88, 37, 35, 18, 28, 16], ['M', 96, 39, 37, 19, 30, 16.5], ['L', 106, 41, 39, 20, 33, 17], ['XL', 118, 43, 41, 21.5, 37, 18], ['XXL', 130, 45, 43, 23, 41, 19]]
    .map(([name, bust, shoulder, neck, armhole, upperArm, wrist]) => ({ id: 'size:' + name, name, bust, shoulder, neck, armhole, upperArm, wrist, body: 34, arm: 44 }));
  /* Werte aus einer Schnittzeichnung (flach gemessen, wie in Anleitungen). Was dort nicht steht, wird ergänzt. */
  function fromSchematic(v) {
    const chest = 2 * v.half, armDepth = v.armDepth, underarm = Math.max(1, r1(v.half - v.crossW)), drop = v.drop || r1(clamp((v.crossW - v.neckW) * 0.118, 3, 7));
    const upperArm = v.upper ? 2 * v.upper : r1(2 * armDepth * 0.95), capH = r1(clamp(capHeight(upperArm, underarm, armDepth), 2, 30));
    return { chest, hem: chest, neckW: v.neckW, crossW: r1(v.half - underarm), drop, armDepth, frontNeck: v.frontNeck || 8, underarm, upperArm, wrist: 2 * v.cuff,
      bodyLen: r1(v.length - armDepth - drop), sleeveLen: r1(v.sleeve - capH), capH, ribBody: v.ribBody || 0, ribSleeve: v.ribSleeve || 0, ribNeck: v.ribNeck || 3 };
  }
  const DESIGN = [
    ['chest', 'Brustweite fertig', 50, 220], ['hem', 'Saumweite fertig', 50, 240], ['crossW', 'Schulterbreite fertig', 20, 80], ['neckW', 'Halsausschnitt Breite', 8, 35],
    ['frontNeck', 'Halsausschnitt vorne tief', 3, 25], ['drop', 'Schulterneigung', 2, 8], ['armDepth', 'Armausschnitt tief', 12, 45], ['underarm', 'Achselsteg', 1, 14],
    ['bodyLen', 'Länge Achsel bis Saum', 10, 90], ['ribBody', 'davon Bündchen unten', 0, 25], ['upperArm', 'Ärmelweite oben', 15, 80], ['wrist', 'Ärmelweite unten', 12, 60],
    ['sleeveLen', 'Ärmellänge ab Achsel', 5, 75], ['ribSleeve', 'davon Bündchen Ärmel', 0, 25], ['capH', 'Armkugel hoch', 2, 30], ['ribNeck', 'Halsbündchen', 0, 25],
  ];

  function plan(d, g, opt = {}) {
    const warn = [], err = [];
    for (const [k, n, a, b] of DESIGN) if (!(d[k] >= a && d[k] <= b)) err.push(`${n}: bitte ${a}–${b} cm`);
    if (!(g && g.m >= 3 && g.m <= 60 && g.r >= 3 && g.r <= 80)) err.push('Maschenprobe fehlt oder ist unplausibel (Maschen 3–60, Reihen 3–80 auf 10 cm)');
    if (!err.length && d.crossW - d.neckW < 4) err.push('Schulterbreite muss mindestens 4 cm größer sein als der Halsausschnitt');
    if (!err.length && d.ribBody >= d.bodyLen) err.push('Das Bündchen ist so lang wie der ganze Körper');
    if (!err.length && d.ribSleeve >= d.sleeveLen) err.push('Das Bündchen ist so lang wie der ganze Ärmel');
    if (err.length) return { ok: false, err, warn };
    const s = g.m / 10, q = g.r / 10;

    // ---- Maschen Körper ----
    let H = Math.max(10, Math.round(d.chest / 2 * s));           // halbe Brustweite
    if (opt.bodyTile > 0) H = Math.max(1, Math.round(H / opt.bodyTile)) * opt.bodyTile;
    const Nn = Math.max(4, Math.round(d.neckW * s));
    let sh = Math.max(2, Math.round((d.crossW - d.neckW) / 2 * s));
    let Un = Math.max(1, Math.round(d.underarm * s));
    if ((H - Un - Nn) % 2) Un += (d.underarm * s >= Un || Un === 1) ? 1 : -1;   // Schultern links/rechts gleich
    const Be = H - Un;
    if (Nn + 4 > Be) return { ok: false, err: ['Halsausschnitt ist für diese Brustweite zu breit'], warn };
    const shWish = sh; while (Nn + 2 * sh > Be) sh--;
    const Ns = Nn + 2 * sh, a = (Be - Ns) / 2;
    if (sh < shWish && Math.abs(Ns / s - d.crossW) > 1.6 / s) warn.push(`Schulterbreite wird ${r1(Ns / s)} statt ${d.crossW} cm: Brustweite minus Achselsteg lässt nicht mehr zu`);

    // ---- Reihen Körper ----
    let slope = Math.max(2, even(2 * d.drop * q));
    if (sh > 2 * slope) { slope = even(Math.ceil(sh / 2) + 1); warn.push('Die Schulter ist sehr breit für diese Neigung, die Schräge wird etwas höher'); }
    const back = Math.max(2, even((d.armDepth - d.drop) * q));
    const total = slope + back;                                   // = Reihen Rücken = Reihen Vorderteil
    const arm = Math.min(a, back / 2);                            // Hinreihen mit Armausschnitt-Zunahmen
    if (a > arm) warn.push('Am Armausschnitt sind mehrere Zunahmen pro Reihe nötig');
    let f = Math.max(4, even(d.frontNeck * q));
    const fMax = total - Math.max(2, 2 * arm);
    if (f > fMax) { f = Math.max(2, fMax); warn.push(`Halsausschnitt vorne wird nur ${r1(f / q)} cm tief, sonst stößt er an den Armausschnitt`); }
    const e = Math.max(0, Math.min(Math.round(Nn * 0.25), f / 2 - 1, Math.floor((Nn - 1) / 2))), C = Nn - 2 * e;
    const slopeInc = spread(sh, slope), armInc = spread(a, Math.max(1, arm));

    // Zeilen: L/R = erste/letzte Masche (globale Spalten 0..H-1) NACH der Reihe
    const off = Math.floor((H - Be) / 2) + a + sh;                // linke Spalte des Nackenanschlags
    const armAt = (i, from, rows) => {                            // Zunahme je Seite in Reihe i (0-basiert)
      if (!arm || i % 2) return 0;
      const k = i / 2 - (rows / 2 - arm) - from / 2;
      return k >= 0 && k < arm ? armInc[k] : 0;
    };
    const mk = (L, R, i, iL, iR) => ({ L, R, n: R - L + 1, ws: i % 2 === 1, iL, iR });
    const backRows = [];
    { let L = off, R = off + Nn - 1;
      for (let i = 0; i < total; i++) { const v = i < slope ? slopeInc[i] : armAt(i, slope, back); L -= v; R += v; backRows.push(mk(L, R, i, v, v)); } }
    // Vorderteil von vorne gesehen: rechte Schulter der Trägerin liegt links im Bild
    const sL = off - sh, sR = off + Nn;                           // Außenkante rechts getragen / Innenkante links getragen
    const rightRows = [], leftRows = [], frontRows = [];
    for (let i = 0; i < f; i++) {
      const k = i / 2 - (f / 2 - e), v = e && i % 2 === 0 && k >= 0 ? 1 : 0;
      const pr = rightRows[i - 1] || { R: sL + sh - 1 }, pl = leftRows[i - 1] || { L: sR };
      rightRows.push(mk(sL, pr.R + v, i, 0, v)); leftRows.push(mk(pl.L - v, sR + sh - 1, i, v, 0));
    }
    { let L = sL, R = sR + sh - 1;
      for (let i = f; i < total; i++) { const v = armAt(i, slope, back); L -= v; R += v; frontRows.push(mk(L, R, i, v, v)); } }

    const N = 2 * H, ribB = Math.round(d.ribBody * q), bodyR = Math.max(1, Math.round(d.bodyLen * q) - ribB);
    let side = Math.round((d.hem - d.chest) * s / 4);             // je Ereignis 4 Maschen (2 an jeder Seite)
    if (Math.abs(side) > bodyR) { side = Math.sign(side) * bodyR; warn.push('Saumweite lässt sich auf dieser Länge nicht ganz erreichen'); }
    if (N + 4 * side < 8) return { ok: false, err: ['Saumweite ist zu eng'], warn };
    const sideAt = spread(Math.abs(side), bodyR), bodyRows = [];
    { let n = N; for (let i = 0; i < bodyR + ribB; i++) { const v = i < bodyR ? Math.sign(side) * sideAt[i] : 0; n += 4 * v; bodyRows.push({ L: 0, R: n - 1, n, ws: false, shape: 4 * v, rib: i >= bodyR }); } }

    // ---- Ärmel ----
    let Na = Math.max(8, even(d.upperArm * s));
    if (opt.sleeveTile > 0) { Na = Math.max(1, Math.round(Na / opt.sleeveTile)) * opt.sleeveTile; }
    const E = total + back;                                       // Randreihen des Armausschnitts
    if (Na < Un + 6) return { ok: false, err: ['Ärmel ist für den Achselsteg zu eng'], warn };
    const edge = Na - Un, ratio = edge / E;
    let T = Math.max(2, Math.round(edge / 3)); if ((edge - T) % 2) T++;
    const X = (edge - T) / 2;
    let turns = Math.max(1, Math.round(d.capH * q / 2));          // Wendungen je Seite
    if (turns > X) { turns = X; warn.push(`Armkugel wird ${r1(2 * turns / q)} statt ${d.capH} cm hoch, mehr Wendungen passen nicht`); }
    const perim = T / s + 2 * Math.hypot(X / s, 2 * turns / q), hole = E / q, sideRows = (E - T / s * q) / 2;
    const ideal = r1(capHeight(Na / s, Un / s, (back + slope / 2) / q));
    if (sideRows < 1 || X / sideRows > 1.1) warn.push('Der Ärmel ist für diesen Armausschnitt zu weit: Armausschnitt tiefer oder Ärmel enger machen');
    else if (Math.abs(perim / hole - 1) > 0.15) warn.push(`Armkugel passt nicht zum Armausschnitt (Rand ${r1(perim)} statt ${r1(hole)} cm). Passende Höhe: etwa ${ideal} cm`);
    const step = turns ? spread(X, turns) : [], ribS = Math.round(d.ribSleeve * q);
    const sleeveRows = [];
    { // Hinreihe ← endet links, Rückreihe → endet rechts. Spalten 0..Na-1, Achselmaschen links und rechts außen, Kugelmitte in der Mitte
      let L = Math.floor(Un / 2) + X, R = L + T - 1;
      for (let i = 0; i < turns; i++) {
        L -= step[i]; sleeveRows.push({ L, R, n: R - L + 1, ws: false, cap: true, shape: 0, turn: step[i] });
        R += step[i]; sleeveRows.push({ L, R, n: R - L + 1, ws: true, cap: true, shape: 0, turn: step[i] });
      } }
    const capRows = sleeveRows.length, armR = Math.max(1, Math.round(d.sleeveLen * q) - ribS);
    let Nw = Math.max(6, Math.round(d.wrist * s)); if ((Na - Nw) % 2) Nw += d.wrist * s >= Nw ? 1 : -1;
    let dec = (Na - Nw) / 2;
    if (Math.abs(dec) > armR) { dec = Math.sign(dec) * armR; Nw = Na - 2 * dec; warn.push('Ärmelweite unten lässt sich auf dieser Länge nicht ganz erreichen'); }
    const decAt = spread(Math.abs(dec), armR);
    { let L = 0, R = Na - 1; for (let i = 0; i < armR + ribS; i++) { const v = i < armR ? Math.sign(dec) * decAt[i] : 0; L += v; R -= v; sleeveRows.push({ L, R, n: R - L + 1, ws: false, shape: -2 * v, rib: i >= armR }); } }

    const neckPick = even(Nn + C + 2 * Math.round(f * s / q)), ribN = Math.round(d.ribNeck * q);
    const cm = [
      ['Brustweite', d.chest, N / s], ['Schulterbreite', d.crossW, Ns / s], ['Halsausschnitt Breite', d.neckW, Nn / s], ['Halsausschnitt vorne', d.frontNeck, f / q],
      ['Armausschnitt tief', d.armDepth, (back + slope / 2) / q], ['Länge Achsel bis Saum', d.bodyLen, (bodyR + ribB) / q], ['Saumweite', d.hem, (N + 4 * side) / s],
      ['Ärmelweite oben', d.upperArm, Na / s], ['Ärmelweite unten', d.wrist, Nw / s], ['Ärmellänge', d.sleeveLen, (armR + ribS) / q], ['Armkugel', d.capH, capRows / q],
    ].map(([n, soll, ist]) => ({ n, soll, ist: r1(ist) }));
    return {
      ok: true, err, warn, cm, s, q,
      n: { H, N, Nn, sh, Ns, Un, Be, a, arm, slope, back, total, f, e, C, bodyR, ribB, side, hem: N + 4 * side, Na, Nw, E, edge, ratio, perim, hole, sideRows, T, X, turns, capRows, armR, ribS, dec, neckPick, ribN, off, sL, sR },
      pieces: {
        back: { rows: backRows, W: H, start: 0 }, right: { rows: rightRows, W: H, start: 0 }, left: { rows: leftRows, W: H, start: 0 },
        front: { rows: frontRows, W: H, start: f }, body: { rows: bodyRows, W: Math.max(N, N + 4 * side), start: total, round: true }, sleeve: { rows: sleeveRows, W: Math.max(Na, Nw), start: 0, round: true },
      },
    };
  }
  const api = { SIZES, fromSchematic, plan, capHeight, defaults, yarnGroup, spread, MEASURES, DESIGN, r1, even };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SchnittCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
