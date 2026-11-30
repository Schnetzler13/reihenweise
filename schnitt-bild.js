'use strict';
/* Schnittzeichnung wie in Strickanleitungen (flach liegend, Maße in cm) – als Maßbild und als kleines Bild am Rand */
(function (root) {
  const r1 = v => Math.round(v * 10) / 10, de = v => String(r1(v)).replace('.', ',');
  const EXPL = {
    chest: 'Einmal ganz rund um die Brust. In Schnittzeichnungen steht meist die halbe Weite.', hem: 'Einmal ganz rund um den unteren Rand. Gleich wie die Brustweite = gerader Pulli.',
    crossW: 'Von einer Armnaht zur anderen. Fast so breit wie der Pulli = überschnittene Schulter.', neckW: 'Breite der Halsöffnung, also auch des Nackenanschlags.',
    frontNeck: 'Wie weit der Ausschnitt vorne nach unten reicht.', drop: 'Wie viel die Schulter vom Hals bis zur Armnaht abfällt.', armDepth: 'Von der Schulter senkrecht nach unten bis zur Achsel.',
    underarm: 'Maschen, die unter dem Arm neu angeschlagen werden. Macht den Pulli unter dem Arm weiter.', bodyLen: 'Von der Achsel bis ganz unten, Bündchen eingerechnet.', ribBody: 'Höhe des Bündchens unten.',
    upperArm: 'Einmal rund um den Ärmel ganz oben.', wrist: 'Einmal rund um den Ärmel am Handgelenk.', sleeveLen: 'Ärmel nach der Armkugel bis zum Ende, Bündchen eingerechnet.', ribSleeve: 'Höhe des Bündchens am Ärmel.',
    capH: 'Der gewölbte Teil oben am Ärmel. Muss zum Armausschnitt passen, deshalb rechnet die App ihn aus.', ribNeck: 'Höhe des Bündchens am Hals.',
  };
  const PART = { back: 'Rücken', right: 'Rechte Schulter', left: 'Linke Schulter', front: 'Vorderteil', yoke: 'Passe', body: 'Körper', sleeveL: 'Linker Ärmel', sleeveR: 'Rechter Ärmel', sleeve: 'Ärmel', neck: 'Halsbündchen', info: 'Nachschlagen', other: 'Ganzer Pulli' };
  let uid = 0;
  /* o.hi = aktives Teil, o.frac = wie weit es ist (0–1), o.done = {Teil: true}, o.dims = Maße zeigen, o.act = aktives Maß */
  function draw(d, o = {}) {
    const id = 'sb' + (++uid), back = o.hi === 'back' || (o.view === 'back'), S = d.crossW / 2, N = d.neckW / 2, X = d.chest / 4, Hm = d.hem / 4, ay = d.drop + d.armDepth, by = ay + d.bodyLen, fn = Math.min(d.frontNeck, ay - 1), B = N * 0.55;
    const t = 14 * Math.PI / 180, L = d.capH + d.sleeveLen, cx = Math.cos(t), cy = Math.sin(t), tip = [S + cx * L, d.drop + cy * L], w = d.wrist / 2, cuffB = [tip[0] - cy * w, tip[1] + cx * w];
    const P = a => a.map(p => p.map(v => v.toFixed(2)).join(' ')).join(' L'), poly = a => `M${P(a)} Z`, mir = a => a.map(([x, y]) => [-x, y]);
    const left = back ? [[N, 0], [S, d.drop], [S, ay * .6], [0, ay * .6], [0, 0]] : [[N, 0], [S, d.drop], [S, fn], [B, fn], [N, fn * .55]];
    const rightS = mir(left), front = [[-S, fn], [S, fn], [S, ay], [-S, ay]], upper = [[-N, 0], [-S, d.drop], [-S, ay], [S, ay], [S, d.drop], [N, 0]];
    const body = [[-X, ay], [X, ay], [Hm, by], [-Hm, by]], slR = [[S, d.drop], tip, cuffB, [X, ay], [S, ay]], slL = mir(slR);
    const shapes = back ? [['sleeveL', slL], ['sleeveR', slR], ['back', upper], ['body', body]] : [['sleeveR', slL], ['sleeveL', slR], ['right', rightS], ['left', left], ['front', front], ['body', body]];
    const isHi = k => o.hi === k || (o.hi === 'sleeve' && k.startsWith('sleeve')) || (o.hi === 'yoke' && ['right', 'left', 'front', 'back'].includes(k)) || o.hi === 'other';
    const isDone = k => o.done && (o.done[k] || (k.startsWith('sleeve') && o.done.sleeve) || (o.done.yoke && ['right', 'left', 'front', 'back'].includes(k)));
    const grad = (k, a) => { // gestrickter Anteil von oben nach unten (Ärmel: von der Schulter zur Hand)
      const s = k.startsWith('sleeve'), sg = a[1][0] < 0 ? -1 : 1, ys = a.map(p => p[1]), [x1, y1, x2, y2] = s ? [sg * S, d.drop, sg * tip[0], tip[1]] : [0, Math.min(...ys), 0, Math.max(...ys)], f = Math.max(0, Math.min(1, o.frac || 0));
      return `<linearGradient id="${id}-${k}" gradientUnits="userSpaceOnUse" x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}"><stop offset="${f}" stop-color="#e4572e"/><stop offset="${f}" stop-color="#ffd9c9"/></linearGradient>`;
    };
    let defs = '', g = '';
    for (const [k, a] of shapes) { const hi = isHi(k); if (hi) defs += grad(k, a); g += `<path data-part="${k}" d="${poly(a)}" fill="${hi ? `url(#${id}-${k})` : isDone(k) ? '#bcd9c2' : '#fffdf9'}" stroke="none"/>`; }
    const line = (a, x = '') => `<path d="M${P(a)}" fill="none" stroke="#2d2620" stroke-width=".7" stroke-linejoin="round" ${x}/>`;
    const neckF = [[-N, 0], [-N, fn * .55], [-B, fn], [B, fn], [N, fn * .55], [N, 0]], dash = 'stroke-dasharray="1.4 1.2" stroke-opacity=".6"';
    g += line([[-N, 0], [-S, d.drop], [-S, ay], [-X, ay], [-Hm, by], [Hm, by], [X, ay], [S, ay], [S, d.drop], [N, 0]]) + line(back ? [[-N, 0], [N, 0]] : neckF) + (back ? '' : line([[-N, 0], [N, 0]], dash));
    for (const a of [slR, slL]) g += line([a[0], a[1], a[2], a[3]]);
    if (d.ribBody) { const y = by - d.ribBody, x = X + (Hm - X) * (d.bodyLen - d.ribBody) / d.bodyLen; g += line([[-x, y], [x, y]]); }
    if (d.ribSleeve) { const q = d.ribSleeve, f = 1 - q / L, e = [X + (cuffB[0] - X) * f, ay + (cuffB[1] - ay) * f]; for (const s of [1, -1]) g += line([[s * (S + cx * (L - q)), d.drop + cy * (L - q)], [s * e[0], e[1]]]); }
    if (!back && (o.hi === 'neck' || isDone('neck'))) g += `<path d="M${P(neckF)}" fill="none" stroke="${o.hi === 'neck' ? '#e4572e' : '#7fb08a'}" stroke-width="${Math.max(1.4, d.ribNeck * .7)}" stroke-linejoin="round"/>`;
    let x0 = -tip[0] - 2, x1 = tip[0] + 2, y0 = -4, y1 = Math.max(by, cuffB[1]) + 2;
    if (o.dims) {
      // Maße: [Schlüssel, x1,y1,x2,y2, Text, Textversatz x,y, Drehung]
      const c0 = [S + cx * d.capH, d.drop + cy * d.capH], off = (p, n) => [p[0] + cy * n, p[1] - cx * n], A = off([S, d.drop], 4), Bq = off(c0, 4), Cq = off(tip, 4), rb = off([S + cx * (L - d.ribSleeve), d.drop + cy * (L - d.ribSleeve)], 4), mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const D = [['crossW', -S, -11, S, -11, d.crossW], ['neckW', -N, -5, N, -5, d.neckW], ['chest', -X, ay + 3, X, ay + 3, `${de(d.chest / 2)} (rundum ${de(d.chest)})`], ['hem', -Hm, by + 5, Hm, by + 5, `${de(d.hem / 2)} (rundum ${de(d.hem)})`], ['frontNeck', B * .2, 0, B * .2, fn, d.frontNeck],
        ['drop', S + 2.2, 0, S + 2.2, d.drop, d.drop], ['armDepth', -S - 3.5, d.drop, -S - 3.5, ay, d.armDepth], ['bodyLen', -Math.max(X, Hm) - 5, ay, -Math.max(X, Hm) - 5, by, d.bodyLen], ['underarm', S - 1, ay + 7.5, X + 1, ay + 7.5, d.underarm],
        ['capH', ...A, ...Bq, d.capH], ['sleeveLen', ...Bq, ...Cq, d.sleeveLen], ['wrist', tip[0] + 3, tip[1], cuffB[0] + 3 + cy * w, cuffB[1], `${de(w)} (rundum ${de(d.wrist)})`], ['upperArm', S + 5, d.drop + 1.4, S + 5 - cy * 2, ay, `${de(d.upperArm / 2)} (rundum ${de(d.upperArm)})`]];
      if (d.ribBody) D.push(['ribBody', Math.max(X, Hm) + 4, by - d.ribBody, Math.max(X, Hm) + 4, by, d.ribBody]); if (d.ribSleeve) D.push(['ribSleeve', ...off(rb, 5), ...off(Cq, 5), d.ribSleeve]); if (d.ribNeck) D.push(['ribNeck', -N * .5, fn - d.ribNeck, -N * .5, fn, d.ribNeck]);
      const POS = { chest: [0, 4.2], hem: [0, 4.4], crossW: [0, -1.6], neckW: [0, -1.3], frontNeck: [3.2, 1], drop: [3, 1.4], armDepth: [-2.2, 0, -90], bodyLen: [-2.2, 0, -90], underarm: [0, 4.6], capH: [1, -2.6], sleeveLen: [1, -2.6], wrist: [10.5, 1], upperArm: [10.5, 1], ribBody: [3, 1], ribSleeve: [1.5, -2.4], ribNeck: [-3, 1] };
      const tick = (x, y, a) => `<line x1="${x - Math.sin(a) * 1.2}" y1="${y + Math.cos(a) * 1.2}" x2="${x + Math.sin(a) * 1.2}" y2="${y - Math.cos(a) * 1.2}"/>`;
      for (const [k, a, b, c, e, v] of D) { const on = o.act === k, m = mid([a, b], [c, e]), ang = Math.atan2(e - b, c - a), [px, py, rot] = POS[k], tx = m[0] + px, ty = m[1] + py, txt = typeof v === 'number' ? de(v) : v;
        g += `<g data-dim="${k}" class="sb-dim${on ? ' on' : ''}"><line class="sb-hit" x1="${a}" y1="${b}" x2="${c}" y2="${e}"/><line x1="${a}" y1="${b}" x2="${c}" y2="${e}"/>${tick(a, b, ang)}${tick(c, e, ang)}<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" ${rot ? `transform="rotate(${rot} ${tx.toFixed(1)} ${ty.toFixed(1)})"` : ''}>${on || !/rundum/.test(txt) ? txt : txt.replace(/ \(.*/, '')}</text></g>`; }
      x0 = -tip[0] - 4; x1 = tip[0] + 22; y0 = -18; y1 = Math.max(by + 12, cuffB[1] + 4);
    }
    return `<svg class="sb ${o.dims ? 'sb-big' : 'sb-mini'}" viewBox="${x0.toFixed(1)} ${y0} ${(x1 - x0).toFixed(1)} ${(y1 - y0).toFixed(1)}" role="img" aria-label="Schnittzeichnung${o.hi ? ': ' + PART[o.hi] : ''}"><defs>${defs}</defs>${g}</svg>`;
  }
  const mini = (d, o, cap) => `<figure class="sb-fig">${draw(d, o)}<figcaption>${cap || PART[o.hi] || ''}${o.hi === 'back' ? ' <small>(von hinten)</small>' : ''}</figcaption></figure>`;
  const api = { draw, mini, EXPL, PART };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SchnittBild = api;
})(typeof window !== 'undefined' ? window : globalThis);
