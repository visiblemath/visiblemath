/* VisibleMath animal avatars — 100 head portraits in ONE style (window.VMA).
   Order = assignment order: Sonoran Desert / U.S. Southwest first, then the rest of the U.S.
   The Live server assigns them (live/src/avatar-ids.js must list the same ids in the same order — tests check it).

   STYLE LOCK (every avatar is built from the same parts, so the set looks drawn by one hand):
   - canvas: viewBox 0 0 64 64, round badge r = 30, head centred at (32, 36), nothing drawn outside the badge
   - outline: 2 px, round caps + joins, colour --av-k (same dark brown-black in light and dark mode)
   - markings (masks, stripes, spots, patches) have NO outline; shapes (heads, ears, beaks, horns) always do
   - flat colour only from the --av-* palette in avatars.css: no gradients, no shadows, no opacity tricks
   - eyes: the same dot + white highlight on every animal (owls: same, inside a gold iris)
   - long parts (antlers, ears, beaks) stay inside the badge; heads keep the same size, so the set lines up on a podium
   Variants: after all 100 are used, VMA.svg(id, v) gives the same animal on another badge colour (v = 1, 2, …). */
(function () {
  'use strict';
  // ---------- drawing parts ----------
  const E = (cx, cy, rx, ry, c, x = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" class="${c}"${x}/>`;
  const C = (cx, cy, r, c) => `<circle cx="${cx}" cy="${cy}" r="${r}" class="${c}"/>`;
  const P = (d, c) => `<path d="${d}" class="${c}"/>`;
  const rot = (a, x, y) => ` transform="rotate(${a} ${x} ${y})"`;
  const both = s => s + `<g transform="matrix(-1 0 0 1 64 0)">${s}</g>`;          // draw the left side, mirror it
  const tube = (d, c) => P(d, 'tk') + P(d, 't' + c);                              // outlined stroke (antlers, horns)
  // expressive eye: dark iris, big + small catch-light (light comes from the top-left on every avatar)
  const eye = (x, y, r = 3.2) => C(x, y, r, 'k n') + C(x + r * .33, y - r * .36, r * .38, 'wh n') + C(x - r * .34, y + r * .34, r * .17, 'wh n');
  // ---------- depth: one shadow tone + one highlight tone, same placement on every head ----------
  let UID = 0; const TAG = Math.random().toString(36).slice(2, 6);
  const uid = () => 'av' + TAG + (++UID).toString(36);
  const ellD = (cx, cy, rx, ry) => `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
  // soft head: cheeks a little wider and lower than the crown — friendlier than a plain ellipse
  const softD = (rx, ry, cy, cx = 32) => `M${cx - rx} ${cy + 1}C${cx - rx} ${cy - ry * .8} ${cx - rx * .62} ${cy - ry} ${cx} ${cy - ry}C${cx + rx * .62} ${cy - ry} ${cx + rx} ${cy - ry * .8} ${cx + rx} ${cy + 1}C${cx + rx} ${cy + ry * .72} ${cx + rx * .56} ${cy + ry} ${cx} ${cy + ry}C${cx - rx * .56} ${cy + ry} ${cx - rx} ${cy + ry * .72} ${cx - rx} ${cy + 1}Z`;
  // fill → shadow (lower right) + highlight (upper left), both clipped to the shape → outline on top
  const shaded = (d, f, box) => {
    const [cx, cy, rx, ry] = box, id = uid();
    return P(d, f + ' n') + `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">`
      + E(cx + rx * .42, cy + ry * .62, rx * 1.05, ry * .72, 'shade n') + E(cx - rx * .42, cy - ry * .5, rx * .42, ry * .26, 'hi n', rot(-28, cx - rx * .42, cy - ry * .5))
      + '</g>' + P(d, 'no');
  };
  const SHOULDER = 'M5 64C6 52 17 49.5 32 49.5C47 49.5 58 52 59 64Z';
  const shoulders = f => shaded(SHOULDER, f, [32, 57, 24, 8]);
  const blush = (y = 42, dx = 10.5, c = 'blush') => both(E(32 - dx, y, 3, 1.8, c + ' n'));
  const eyes = (y = 33, dx = 7) => eye(32 - dx, y) + eye(32 + dx, y);
  const nose = (y = 41, c = 'bk') => P(`M28.4 ${y - .4}C28.4 ${y - 2} 35.6 ${y - 2} 35.6 ${y - .4}C35.6 ${y + 1.4} 33.4 ${y + 3} 32 ${y + 3}C30.6 ${y + 3} 28.4 ${y + 1.4} 28.4 ${y - .4}Z`, c) + E(30.9, y - .6, 1.2, .65, 'hi2 n');
  // smile: a small "w" under the nose
  const mouth = y => P(`M32 ${y} L32 ${y + 1.8} M28.6 ${y + 2.3} Q30.3 ${y + 4.4} 32 ${y + 1.8} Q33.7 ${y + 4.4} 35.4 ${y + 2.3}`, 'no');
  const whisk = y => both(P(`M22 ${y} L13 ${y - 2} M22 ${y + 2.5} L13 ${y + 3}`, 'no thin'));

  // ears (left side; mirrored)
  const EARS = {
    pointy: (f, i) => both(P('M16.5 31C15.5 24 16 16 18.6 11.6C22.5 14 27 18 30.5 23Z', f) + P('M19.4 26C19 21.5 19.3 18.5 20.2 16.4C22.3 18 24.4 20.2 26.2 22.6Z', i + ' n')),
    tuft: (f, i) => both(P('M16.5 31C15.5 24 16 16 18.6 11.6C22.5 14 27 18 30.5 23Z', f) + P('M19.4 26C19 21.5 19.3 18.5 20.2 16.4C22.3 18 24.4 20.2 26.2 22.6Z', i + ' n') + P('M18.6 11.6C18 9 17.6 7.5 16.6 5.6', 'no')),
    huge: (f, i) => both(P('M15 34C12.5 24 11.5 14 12.6 6.4C19 10.5 25.5 16 30.5 22Z', f) + P('M17.4 28.5C15.8 22 15.2 17 15.6 12.6C19.6 15.6 23.2 18.8 26.2 22.6Z', i + ' n')),
    round: (f, i) => both(C(19, 24, 7, f) + C(19, 24, 3.5, i + ' n')),
    tall: (f, i) => both(E(23, 15, 5, 13, f, rot(-14, 23, 15)) + E(23, 16, 2.2, 9, i + ' n', rot(-14, 23, 16))),
    side: (f, i) => both(E(13, 28, 9, 4.5, f, rot(-24, 13, 28)) + E(13.5, 28, 5, 2, i + ' n', rot(-24, 13.5, 28))),
    small: f => both(C(20, 25, 4, f)),
    none: () => ''
  };
  // horns / antlers (behind the head)
  const HORNS = {
    curl: () => both(P('M25 25 C12 13 1 29 10 40 C15 46 24 41 19 34 C17 31 20 29 23 31 Z', 'sa')),
    antler: c => both(tube('M24 25 L19 13 L13 8 M19 13 L21 5 M20.5 17 L12 16', c)),
    palm: () => both(P('M24 27 L16 24 Q6 22 5 12 L9 15 L9 9 L13 14 L14 8 L17 14 L19 10 L20 19 L25 23 Z', 'ta')),
    fork: () => both(tube('M25 24 L22 10 M23 16 L19 14', 'bk')),
    spike: () => both(tube('M26 24 L23 9', 'bk')),
    bison: () => both(tube('M21 30 Q10 28 12 18', 'bk')),
    musk: () => both(P('M31 25 Q18 20 14 30 Q13 38 18 40 Q17 32 31 31 Z', 'sa')),
    caribou: () => both(tube('M25 25 L21 14 L15 4 M21 14 L14 13 M17 9 L11 9', 'ta')),
    none: () => ''
  };
  // markings (no outline)
  const MARK = {
    mask: () => P('M13 33 Q32 25 51 33 Q47 41 39 37.5 Q32 35.5 25 37.5 Q17 41 13 33 Z', 'bk n'),
    stripe: (c = 'wh') => P('M29 20 Q32 17 35 20 L33.5 38 L30.5 38 Z', c + ' n'),
    spots: (c = 'db') => C(22, 27, 1.6, c + ' n') + C(42, 27, 1.6, c + ' n') + C(27, 23, 1.4, c + ' n') + C(37, 23, 1.4, c + ' n') + C(32, 22, 1.4, c + ' n') + C(19, 39, 1.4, c + ' n') + C(45, 39, 1.4, c + ' n'),
    rosettes: () => both(C(21, 27, 2.2, 'db n') + C(21, 27, 1, 'go n') + C(26, 22, 2, 'db n') + C(26, 22, .9, 'go n') + C(18, 38, 1.8, 'db n')) + C(32, 21, 2, 'db n'),
    rings: () => both(C(25, 33, 5, 'wh n')),
    cheeks: (c = 'wh') => both(P('M18 37 Q22 46 30 47 L26 36 Z', c + ' n')),
    blaze: (c = 'wh') => P('M30 22 L34 22 L33 34 L31 34 Z', c + ' n'),
    collar: () => P('M15 45 Q32 54 49 45 L49 49 Q32 58 15 49 Z', 'cr n'),
    brow: (c = 'bk') => both(P('M20 29 L28 30.5', 'no ' + c + 'l')),
    tigerline: () => both(P('M17 30 L22 31 M16 35 L21 35', 'no thin')),
    face: (c = 'cr') => E(32, 41, 10, 9, c + ' n'),
    eyepatch: (c = 'bk') => both(E(24.5, 33, 4.2, 3.4, c + ' n', rot(-20, 24.5, 33))),
    whiteface: () => P('M20 32 Q32 22 44 32 Q46 46 32 50 Q18 46 20 32 Z', 'wh n'),
    bands: () => both(P('M18 30 L24 27 M17 38 L23 37', 'no rul thick')) + P('M28 22 L36 22', 'no rul thick')
  };
  const SNOUT = {
    std: (f = 'cr') => E(32, 44, 8, 6, f) + nose(41) + mouth(43),
    canid: f => P('M24 39 Q32 35 40 39 L35 51 Q32 54 29 51 Z', f) + nose(42.5) + P('M32 46 L32 48', 'no'),
    cat: f => E(27.5, 44, 5, 4, f) + E(36.5, 44, 5, 4, f) + P('M30 40.5 L34 40.5 L32 43 Z', 'pk') + whisk(43),
    long: (f = 'cr') => E(32, 47, 9.5, 7.5, f) + E(28.5, 48, 1.4, 2, 'k n') + E(35.5, 48, 1.4, 2, 'k n') + P('M28 52.5 Q32 54.5 36 52.5', 'no'),
    pig: () => E(32, 45, 7, 5.5, 'pk') + E(29.5, 45, 1.2, 1.8, 'k n') + E(34.5, 45, 1.2, 1.8, 'k n'),
    rodent: (f = 'cr') => E(32, 43, 6, 4.5, f) + nose(40.5, 'pk') + P('M30.5 44 L30.5 47.5 L33.5 47.5 L33.5 44', 'wh') + whisk(41),
    beaver: f => E(32, 43, 8, 6, f) + nose(39.5) + P('M29.5 45 L29.5 50 L34.5 50 L34.5 45', 'wh') + P('M32 45 L32 50', 'no thin'),
    seal: (f = 'cr') => E(28, 43, 5, 4, f) + E(36, 43, 5, 4, f) + nose(40.5) + both(P('M24 43 L14 41 M24 45 L15 46', 'no thin')),
    walrus: () => P('M29 46 L28 59 Q30 60 31 58 L31 47 M35 46 L36 59 Q34 60 33 58 L33 47', 'wh') + E(27.5, 43, 6, 5, 'sa') + E(36.5, 43, 6, 5, 'sa') + nose(40) + both(P('M24 44 L15 43 M24 46.5 L16 48', 'no thin')),
    bear: (f = 'sa') => E(32, 44, 8.5, 6.5, f) + nose(40.5) + mouth(43),
    opossum: () => P('M24 38 Q32 34 40 38 L34 50 Q32 52 30 50 Z', 'wh') + C(32, 49.5, 2.4, 'pk'),
    armadillo: () => P('M27 38 L37 38 L34 54 Q32 56 30 54 Z', 'pk') + C(32, 54, 1.8, 'db n'),
    dolphin: () => P('M26 42 Q32 39 38 42 L35 56 Q32 59 29 56 Z', 'gy') + P('M28.5 51 Q32 53 35.5 51', 'no'),
    manatee: () => E(32, 45, 11, 8, 'gy') + C(29, 43, 1, 'k n') + C(35, 43, 1, 'k n') + both(C(25, 47, .7, 'k n') + C(27, 49, .7, 'k n'))
  };
  // birds (front view)
  const BEAK = {
    cone: (c = 'or') => P('M28 39 L36 39 L32 46.5 Z', c),
    small: (c = 'bk') => P('M29.5 39 L34.5 39 L32 44 Z', c),
    hook: (c = 'go') => P('M27.5 38 Q32 35.5 36.5 38 Q37 45 32 49.5 Q30.5 45 27.5 38 Z', c),
    thin: (c = 'bk') => P('M30.6 39 L33.4 39 L32 58 Z', c),
    long: (c = 'go') => P('M29.5 38.5 L34.5 38.5 L32 57 Z', c),
    road: () => P('M29.5 38.5 L34.5 38.5 L32 54 Z', 'bk'),
    duck: (c = 'go') => P('M25.5 41 Q32 37 38.5 41 Q39 48.5 32 49.5 Q25 48.5 25.5 41 Z', c),
    pouch: () => P('M28.5 38 L35.5 38 L33 57 L31 57 Z', 'go') + P('M31 44 Q24 52 31 57 Z', 'or'),
    puffin: () => P('M26.5 38 L37.5 38 L32 51 Z', 'or') + P('M27.8 41 L36.2 41 L35.3 43 L28.7 43 Z', 'go n') + P('M26.5 38 L37.5 38 L36.6 40 L27.4 40 Z', 'gy n'),
    flamingo: () => P('M28 38 L36 38 L34 47 Q32 52 30 47 Z', 'wh') + P('M30.4 47 L33.6 47 Q32 54 30.4 47 Z', 'bk n'),
    goose: () => P('M28 40 Q32 37 36 40 L34.5 49 Q32 51 29.5 49 Z', 'bk')
  };
  const CREST = {
    spiky: c => P('M25 23 L27 8 L31 20 L35 7 L36 20 L42 11 L40 25 Z', c),
    plume: () => P('M32 21 Q28 8 38 7 Q34 11 33.5 21 Z', 'bk'),
    cap: c => P('M21 26 Q32 15 43 26 Q32 22 21 26 Z', c + ' n'),
    tufts: c => both(P('M19 25 L16 9 L27 21 Z', c)),
    knob: () => C(32, 20, 3.4, 'bk')
  };
  const bird = o => {
    const f = o.f, body = o.body || f;
    let s = '';
    if (o.body !== 'none') s += shoulders(body);
    if (o.crestBack) s += CREST[o.crestBack[0]](o.crestBack[1]);
    s += o.neck ? E(32, 46, 9, 14, f) : '';
    const r = o.r || 15;
    s += shaded(ellD(32, 34, r, r), f, [32, 34, r, r]);
    if (o.cap) s += CREST.cap(o.cap);
    if (o.face) s += E(32, 38, 10, 8, o.face + ' n');
    if (o.mask) s += MARK.eyepatch(o.mask);
    if (o.stripe) s += both(P('M17 32 Q24 29 30 32', 'no ' + o.stripe + 'l thick'));
    if (o.throat) s += P('M24 43 Q32 50 40 43 Q32 55 24 43 Z', o.throat + ' n');
    if (o.owl) s += both(C(25, 34, 8.5, o.owl)) + both(C(25, 34, 4.8, 'go n'));
    if (!o.owl && o.blush !== false) s += blush(40.5, 10, 'blush');
    s += o.owl ? eyes(34, 7) : eyes(o.ey || 33, o.edx || 6.5);
    if (o.ring) s += both(C(25.5, 33, 4, 'no ' + o.ring + 'l'));
    s += BEAK[o.beak[0]](o.beak[1]);
    if (o.wattle) s += P('M33 44 Q36 52 33 56 Q30 52 33 44 Z', 're');
    if (o.cheek) s += both(C(22, 40, 2.4, o.cheek + ' n'));
    return s;
  };
  const CANID = 'M16 31C16 24 23 19.5 32 19.5C41 19.5 48 24 48 31C48 39 42 46.5 32 53C22 46.5 16 39 16 31Z';
  const mammal = o => {
    const f = o.f, i = o.ein || 'pk';
    let s = o.noBody ? '' : shoulders(o.bf || f);
    if (o.mane) s += C(32, 36, 20, o.mane);
    s += (HORNS[o.horns || 'none'])(o.hc || 'ta');
    s += (EARS[o.ears || 'none'])(o.ef || f, i);
    const [rx, ry, cy] = o.head || [15, 14, 37];
    if (o.fluff) s += both(P(`M${32 - rx + 1} ${cy + 1}L${32 - rx - 4.5} ${cy + 4}L${32 - rx} ${cy + 6}L${32 - rx - 3.5} ${cy + 9.5}L${32 - rx + 5} ${cy + 9}Z`, f));
    s += o.canid ? shaded(CANID, f, [32, 36, 16, 16]) : shaded(softD(rx, ry, cy), f, [32, cy, rx, ry]);
    if (o.tuftTop !== false && !o.canid && !o.mane && ['pointy', 'tuft', 'round', 'small', 'tall', 'huge'].includes(o.ears || 'none')) {
      const t = cy - ry;   // top of the head
      s += P(`M28.6 ${t + 2.6}L29.6 ${t - 1.6}L31.6 ${t + .9}L33.2 ${t - 2.2}L34.3 ${t + .8}L35.8 ${t - .9}L35.6 ${t + 2.6}Z`, f + ' n')
        + P(`M28.4 ${t + .5}L29.6 ${t - 1.6}L31.6 ${t + .9}L33.2 ${t - 2.2}L34.3 ${t + .8}L35.8 ${t - .9}L36 ${t + .6}`, 'no');
    }
    if (o.horns2) s += HORNS[o.horns2]();
    (o.marks || []).forEach(m => { s += Array.isArray(m) ? MARK[m[0]](m[1]) : MARK[m](); });
    if (o.blush !== false) s += blush((o.ey || 33) + 8.5, (o.edx || 7) + 3.5, f === 'bk' || f === 'db' ? 'blush2' : 'blush');
    s += eyes(o.ey || 33, o.edx || 7);
    const sn = o.snout || ['std'];
    s += SNOUT[sn[0]](sn[1]);
    if (o.tusks) s += both(P('M26 46 Q23 43 24 40', 'no wh thick'));
    return s;
  };
  const reptile = o => {
    let s = '';
    if (o.shell) s += P('M8 64 Q12 44 32 42 Q52 44 56 64 Z', o.shell) + P('M20 52 L26 47 L32 50 L38 47 L44 52 L38 58 L32 55 L26 58 Z', 'no thin');
    if (o.neck) s += E(32, 52, 9, 12, o.f);
    s += both(shaded(ellD(22, 28, 6, 6), o.f, [22, 28, 6, 6]));
    if (o.crown) s += both(P('M15 30 L10 22 L19 27 Z M20 24 L19 15 L25 22 Z', o.f)) + P('M29 22 L32 14 L35 22 Z', o.f);
    const w = o.w || 19, h = o.h || 13;
    s += o.snake ? shaded('M14 34C14 25 21 21 32 21C43 21 50 25 50 34C50 43 42 51 32 53C22 51 14 43 14 34Z', o.f, [32, 36, 18, 16]) : shaded(softD(w, h, 38), o.f, [32, 38, w, h]);
    if (o.tongue) s += P('M32 52 L32 59 L29.5 62 M32 59 L34.5 62', 'no rel thick');
    (o.marks || []).forEach(m => { s += m; });
    s += eye(22, 28.5, 3) + eye(42, 28.5, 3) + blush(43, 13, 'blush');
    if (o.lid) s += both(P('M17 26.5 Q22 22 27 26.5', 'no'));
    s += C(29, 36, .9, 'k n') + C(35, 36, .9, 'k n');
    s += P(o.smile || 'M17 41 Q32 49 47 41', 'no');
    if (o.teeth) s += both(P('M20 42.5 L21.5 45.5 L23 43.3 Z M25 44.2 L26.5 47 L28 45 Z', 'wh thin'));
    return s;
  };
  // spots/bands as raw markup for reptiles
  const dots = (c, pts) => pts.map(([x, y, r]) => C(x, y, r, c + ' n')).join('');

  // ---------- the 100 animals (id, name, region, art) ----------
  const SW = 'sw', US = 'us';
  const A = [
    // U.S. Southwest / Sonoran Desert first
    ['roadrunner', 'Roadrunner', SW, () => bird({ f: 'ta', body: 'sa', crestBack: ['spiky', 'db'], face: 'cr', beak: ['road'] }) + both(E(19.5, 33.5, 2.6, 1.7, 'bl n') + E(16.6, 33.5, 1.5, 1.3, 'or n')) + dots('db', [[24, 44, 1.2], [40, 44, 1.2], [28, 48, 1.1], [36, 48, 1.1]])],
    ['gila-monster', 'Gila Monster', SW, () => reptile({ f: 'bk', w: 19, h: 14, marks: [dots('or', [[22, 40, 3], [42, 40, 3], [32, 31, 2.6], [27, 45, 2], [37, 45, 2], [32, 42, 2.2]])], lid: true })],
    ['jackrabbit', 'Jackrabbit', SW, () => mammal({ f: 'ta', ears: 'tall', ein: 'pk', head: [14, 13, 39], ey: 36, snout: ['rodent', 'cr'], marks: [] }) + both(P('M23 6 L25 11', 'no thin'))],
    ['coyote', 'Coyote', SW, () => mammal({ f: 'ta', ears: 'pointy', ein: 'cr', canid: true, marks: [['cheeks', 'cr']], ey: 32, snout: ['canid', 'cr'] })],
    ['javelina', 'Javelina', SW, () => mammal({ f: 'gy', ears: 'small', head: [16, 14, 37], marks: [['collar'], ['spots', 'sl']], snout: ['pig'], tusks: true })],
    ['horned-lizard', 'Horned Lizard', SW, () => reptile({ f: 'sa', crown: true, w: 20, h: 12, marks: [dots('db', [[20, 40, 2.2], [44, 40, 2.2], [32, 33, 1.8]])], lid: true })],
    ['bighorn-sheep', 'Desert Bighorn Sheep', SW, () => mammal({ f: 'ta', horns: 'curl', ears: 'side', ein: 'cr', head: [12, 15, 37], marks: [['face', 'cr']], snout: ['long', 'cr'] })],
    ['bobcat', 'Bobcat', SW, () => mammal({ f: 'sa', ears: 'tuft', ein: 'cr', head: [16, 13, 38], marks: [['spots', 'db'], ['tigerline'], ['cheeks', 'cr']], snout: ['cat', 'cr'] })],
    ['burro', 'Burro', SW, () => mammal({ f: 'gy', ears: 'tall', ein: 'cr', head: [12, 15, 37], marks: [], snout: ['long', 'cr'], ey: 32 })],
    ['elf-owl', 'Elf Owl', SW, () => bird({ f: 'ta', body: 'sa', owl: 'cr', beak: ['small', 'go'] }) + both(P('M21 23 L27 26', 'no wh thick'))],
    ['gambels-quail', "Gambel's Quail", SW, () => bird({ f: 'gy', body: 'sa', crestBack: ['plume'], cap: 'ru', throat: 'bk', stripe: 'wh', beak: ['small', 'bk'] })],
    ['coati', 'Coati', SW, () => mammal({ f: 'br', ears: 'small', head: [14, 13, 36], marks: [['rings']], snout: ['canid', 'wh'], ey: 33 })],
    ['ringtail', 'Ringtail', SW, () => mammal({ f: 'sa', ears: 'huge', ein: 'pk', head: [14, 13, 38], marks: [['rings'], ['face', 'cr']], snout: ['rodent', 'cr'], ey: 35 })],
    ['kit-fox', 'Kit Fox', SW, () => mammal({ f: 'sa', ears: 'huge', ein: 'cr', canid: true, marks: [['cheeks', 'cr']], snout: ['canid', 'cr'] })],
    ['mountain-lion', 'Mountain Lion', SW, () => mammal({ f: 'ta', ears: 'small', ef: 'ta', head: [15, 14, 37], marks: [['face', 'cr'], ['blaze', 'sa']], snout: ['cat', 'wh'] })],
    ['desert-tortoise', 'Desert Tortoise', SW, () => reptile({ f: 'ol', shell: 'br', neck: true, w: 15, h: 12, smile: 'M22 42 Q32 47 42 42' })],
    ['cactus-wren', 'Cactus Wren', SW, () => bird({ f: 'br', body: 'cr', cap: 'db', stripe: 'wh', throat: 'cr', beak: ['long', 'bk'] }) + dots('db', [[22, 58, 1.6], [28, 57, 1.6], [36, 57, 1.6], [42, 58, 1.6]])],
    ['gila-woodpecker', 'Gila Woodpecker', SW, () => bird({ f: 'sa', body: 'bk', cap: 're', beak: ['long', 'bk'] })],
    ['harris-hawk', "Harris's Hawk", SW, () => bird({ f: 'db', body: 'ru', beak: ['hook', 'go'], ring: 'go' })],
    ['pronghorn', 'Pronghorn', SW, () => mammal({ f: 'ta', horns: 'fork', ears: 'side', ein: 'wh', head: [12, 15, 37], marks: [['blaze', 'wh']], snout: ['long', 'wh'] }) + P('M22 50 Q32 46 42 50', 'no whl thick')],
    ['mule-deer', 'Mule Deer', SW, () => mammal({ f: 'gy', horns: 'antler', hc: 'sa', ears: 'side', ein: 'pk', head: [12, 15, 37], marks: [['blaze', 'wh']], snout: ['long', 'wh'] })],
    ['diamondback', 'Western Diamondback', SW, () => reptile({ f: 'sa', snake: true, tongue: true, marks: [P('M27 25 L32 21 L37 25 L32 29 Z', 'br n'), both(P('M16 33 L27 37', 'no brl thick'))], smile: 'M22 44 Q32 48 42 44' })],
    ['chuckwalla', 'Chuckwalla', SW, () => reptile({ f: 'bk', w: 18, h: 13, marks: [P('M14 44 Q32 56 50 44 L48 50 Q32 60 16 50 Z', 'or n')], lid: true })],
    ['collared-lizard', 'Collared Lizard', SW, () => reptile({ f: 'te', w: 18, h: 12, marks: [dots('ye', [[24, 34, 1.4], [40, 34, 1.4], [32, 31, 1.4]]), P('M15 45 Q32 53 49 45', 'no bkl thick')], lid: true })],
    ['sonoran-toad', 'Sonoran Desert Toad', SW, () => reptile({ f: 'ol', w: 21, h: 13, smile: 'M14 40 Q32 48 50 40' }) + both(E(14, 37, 3, 5, 'wh n'))],
    ['kangaroo-rat', 'Kangaroo Rat', SW, () => mammal({ f: 'sa', ears: 'round', ein: 'pk', head: [14, 13, 38], marks: [['face', 'cr']], snout: ['rodent', 'cr'], ey: 34, edx: 8 })],
    ['ground-squirrel', 'Round-tailed Ground Squirrel', SW, () => mammal({ f: 'sa', ears: 'small', head: [14, 14, 37], marks: [['face', 'cr']], snout: ['rodent', 'cr'] }) + both(P('M21 31 L28 31', 'no crl thick'))],
    ['great-horned-owl', 'Great Horned Owl', SW, () => bird({ f: 'br', body: 'ta', crestBack: ['tufts', 'br'], owl: 'sa', beak: ['small', 'bk'] }) + P('M26 49 L38 49', 'no whl thick')],
    ['turkey-vulture', 'Turkey Vulture', SW, () => bird({ f: 're', r: 12, body: 'bk', beak: ['hook', 'cr'], ey: 32 }) + E(32, 55, 14, 5, 'bk n')],
    ['costas-hummingbird', "Costa's Hummingbird", SW, () => bird({ f: 'gr', body: 'cr', cap: 'pu', throat: 'pu', beak: ['thin', 'bk'] })],
    ['mexican-wolf', 'Mexican Gray Wolf', SW, () => mammal({ f: 'ta', ears: 'pointy', ein: 'cr', canid: true, marks: [['cheeks', 'cr'], ['blaze', 'gy']], snout: ['canid', 'cr'] })],
    ['badger', 'American Badger', SW, () => mammal({ f: 'gy', ears: 'small', ef: 'bk', head: [16, 13, 38], marks: [['eyepatch', 'bk'], ['stripe'], ['cheeks', 'wh']], snout: ['std', 'wh'] })],
    ['hooded-skunk', 'Hooded Skunk', SW, () => mammal({ f: 'bk', ears: 'small', head: [15, 13, 38], marks: [['stripe'], ['blaze', 'wh']], snout: ['std', 'bk'] })],
    ['jaguar', 'Jaguar', SW, () => mammal({ f: 'go', ears: 'small', ef: 'go', head: [16, 14, 37], marks: [['rosettes'], ['face', 'cr']], snout: ['cat', 'wh'] })],
    ['burrowing-owl', 'Burrowing Owl', SW, () => bird({ f: 'br', body: 'cr', owl: 'sa', beak: ['small', 'cr'] }) + both(P('M20 25 L28 27', 'no whl thick')) + P('M25 47 Q32 51 39 47', 'no whl thick')],
    ['raven', 'Common Raven', SW, () => bird({ f: 'bk', body: 'bk', beak: ['hook', 'bk'], ring: 'sl' })],
    // rest of the U.S.
    ['bison', 'American Bison', US, () => mammal({ f: 'br', mane: 'db', horns: 'bison', ears: 'side', ef: 'db', head: [14, 14, 39], snout: ['long', 'db'], ey: 34 })],
    ['bald-eagle', 'Bald Eagle', US, () => bird({ f: 'wh', body: 'db', beak: ['hook', 'go'], ring: 'go' })],
    ['moose', 'Moose', US, () => mammal({ f: 'db', horns: 'palm', ears: 'side', ef: 'db', head: [12, 15, 37], snout: ['long', 'br'] }) + P('M32 55 L32 61', 'no thick')],
    ['raccoon', 'Raccoon', US, () => mammal({ f: 'gy', ears: 'pointy', ein: 'wh', head: [16, 13, 38], marks: [['whiteface'], ['mask']], snout: ['std', 'wh'] })],
    ['beaver', 'Beaver', US, () => mammal({ f: 'br', ears: 'small', head: [16, 14, 37], snout: ['beaver', 'ta'] })],
    ['prairie-dog', 'Prairie Dog', US, () => mammal({ f: 'sa', ears: 'small', head: [13, 15, 38], marks: [['face', 'cr']], snout: ['rodent', 'cr'], edx: 6 })],
    ['gray-wolf', 'Gray Wolf', US, () => mammal({ f: 'gy', ears: 'pointy', ein: 'wh', canid: true, marks: [['cheeks', 'wh']], snout: ['canid', 'wh'] })],
    ['sea-otter', 'Sea Otter', US, () => mammal({ f: 'br', ears: 'small', head: [16, 14, 37], marks: [['face', 'cr']], snout: ['seal', 'cr'] })],
    ['black-bear', 'Black Bear', US, () => mammal({ f: 'bk', ears: 'round', ein: 'sl', head: [16, 14, 37], snout: ['bear', 'ta'] })],
    ['red-fox', 'Red Fox', US, () => mammal({ f: 'or', ears: 'pointy', ein: 'bk', canid: true, marks: [['cheeks', 'wh']], snout: ['canid', 'wh'] })],
    ['grizzly-bear', 'Grizzly Bear', US, () => mammal({ f: 'br', ears: 'round', ein: 'db', head: [16, 14, 37], marks: [['blaze', 'ta']], snout: ['bear', 'sa'] })],
    ['polar-bear', 'Polar Bear', US, () => mammal({ f: 'wh', ears: 'round', ein: 'cr', head: [15, 14, 37], snout: ['bear', 'cr'] })],
    ['elk', 'Elk', US, () => mammal({ f: 'ta', horns: 'antler', hc: 'cr', ears: 'side', head: [12, 15, 37], marks: [['face', 'sa']], snout: ['long', 'br'] })],
    ['white-tailed-deer', 'White-tailed Deer', US, () => mammal({ f: 'ta', horns: 'antler', hc: 'sa', ears: 'side', ein: 'wh', head: [12, 15, 37], snout: ['long', 'wh'] }) + both(C(25, 33, 4, 'no whl'))],
    ['caribou', 'Caribou', US, () => mammal({ f: 'br', horns: 'caribou', ears: 'side', head: [12, 15, 37], marks: [['face', 'wh']], snout: ['long', 'wh'] })],
    ['mountain-goat', 'Mountain Goat', US, () => mammal({ f: 'wh', horns: 'spike', ears: 'side', ein: 'cr', head: [12, 15, 37], snout: ['long', 'cr'] }) + P('M29 55 L32 62 L35 55 Z', 'wh')],
    ['opossum', 'Opossum', US, () => mammal({ f: 'gy', ears: 'round', ef: 'bk', ein: 'pk', head: [14, 12, 36], marks: [['whiteface']], snout: ['opossum'], ey: 34 })],
    ['porcupine', 'Porcupine', US, () => mammal({ f: 'db', mane: 'cr', ears: 'small', head: [14, 13, 38], snout: ['std', 'br'] }) + both(P('M14 22 L8 16 M20 16 L17 7 M27 13 L26 4', 'no crl thick'))],
    ['armadillo', 'Nine-banded Armadillo', US, () => mammal({ f: 'gy', ears: 'tall', ein: 'pk', head: [11, 9, 32], snout: ['armadillo'], ey: 32, edx: 5 }) + P('M18 26 Q32 20 46 26', 'no')],
    ['chipmunk', 'Eastern Chipmunk', US, () => mammal({ f: 'or', ears: 'small', head: [14, 14, 38], marks: [['face', 'cr'], ['stripe', 'db']], snout: ['rodent', 'cr'] }) + both(P('M19 31 L27 32', 'no whl thick'))],
    ['gray-squirrel', 'Eastern Gray Squirrel', US, () => mammal({ f: 'gy', ears: 'pointy', ein: 'wh', head: [14, 14, 38], marks: [['face', 'wh']], snout: ['rodent', 'wh'] })],
    ['groundhog', 'Groundhog', US, () => mammal({ f: 'br', ears: 'small', head: [16, 15, 38], marks: [['face', 'sa']], snout: ['beaver', 'ta'] })],
    ['river-otter', 'River Otter', US, () => mammal({ f: 'br', ears: 'small', head: [15, 12, 37], marks: [['face', 'sa']], snout: ['seal', 'sa'], ey: 32 })],
    ['wolverine', 'Wolverine', US, () => mammal({ f: 'db', ears: 'round', ein: 'br', head: [16, 13, 38], marks: [['blaze', 'ta']], snout: ['bear', 'br'] }) + P('M14 28 Q32 22 50 28', 'no sal thick')],
    ['lynx', 'Canada Lynx', US, () => mammal({ f: 'gy', ears: 'tuft', ein: 'wh', head: [16, 13, 38], marks: [['cheeks', 'wh'], ['tigerline']], snout: ['cat', 'wh'] })],
    ['snowshoe-hare', 'Snowshoe Hare', US, () => mammal({ f: 'wh', ears: 'tall', ein: 'pk', head: [14, 13, 39], ey: 36, snout: ['rodent', 'cr'] }) + both(P('M22 4 L25 9', 'no bkl thick'))],
    ['arctic-fox', 'Arctic Fox', US, () => mammal({ f: 'wh', ears: 'small', ef: 'wh', canid: true, snout: ['canid', 'cr'] })],
    ['pika', 'American Pika', US, () => mammal({ f: 'sa', ears: 'round', ein: 'cr', head: [15, 14, 39], snout: ['rodent', 'cr'], ey: 36 })],
    ['ferret', 'Black-footed Ferret', US, () => mammal({ f: 'cr', ears: 'small', head: [15, 12, 37], marks: [['mask']], snout: ['std', 'wh'] })],
    ['mustang', 'Wild Mustang', US, () => mammal({ f: 'br', ears: 'pointy', ein: 'db', head: [12, 15, 37], marks: [['blaze', 'wh']], snout: ['long', 'br'] }) + P('M22 22 Q30 14 36 20 L30 26 Z', 'db')],
    ['musk-ox', 'Musk Ox', US, () => mammal({ f: 'db', mane: 'br', horns2: 'musk', head: [13, 15, 39], snout: ['long', 'sa'] })],
    ['manatee', 'Manatee', US, () => mammal({ f: 'gy', head: [17, 15, 36], snout: ['manatee'], ey: 32, edx: 8 })],
    ['walrus', 'Walrus', US, () => mammal({ f: 'ta', head: [17, 14, 35], snout: ['walrus'], ey: 31 })],
    ['harbor-seal', 'Harbor Seal', US, () => mammal({ f: 'gy', head: [16, 15, 37], marks: [['spots', 'sl']], snout: ['seal', 'wh'] })],
    ['sea-lion', 'California Sea Lion', US, () => mammal({ f: 'br', ears: 'small', head: [14, 15, 37], snout: ['seal', 'ta'] })],
    ['dolphin', 'Bottlenose Dolphin', US, () => mammal({ f: 'gy', head: [15, 13, 34], snout: ['dolphin'], ey: 33, edx: 9 }) + C(32, 22, 1.6, 'sl n')],
    ['orca', 'Orca', US, () => mammal({ f: 'bk', head: [16, 15, 36], marks: [], snout: ['std', 'wh'], ey: 31 }) + both(E(23, 28, 4, 2.4, 'wh n', rot(-20, 23, 28)))],
    ['alligator', 'American Alligator', US, () => reptile({ f: 'ol', w: 17, h: 18, teeth: true, marks: [P('M18 30 L46 30', 'no thin')], smile: 'M15 42 Q32 52 49 42' })],
    ['snapping-turtle', 'Snapping Turtle', US, () => reptile({ f: 'ol', shell: 'db', neck: true, w: 16, h: 12, smile: 'M22 41 L32 47 L42 41' })],
    ['bullfrog', 'American Bullfrog', US, () => reptile({ f: 'gr', w: 21, h: 13, marks: [both(C(15, 40, 4, 'ol n'))], smile: 'M13 40 Q32 49 51 40' })],
    ['box-turtle', 'Eastern Box Turtle', US, () => reptile({ f: 'or', shell: 'br', neck: true, w: 15, h: 12, marks: [dots('go', [[25, 36, 1.6], [39, 36, 1.6]])], smile: 'M22 42 Q32 47 42 42' })],
    ['hellbender', 'Hellbender', US, () => reptile({ f: 'br', w: 21, h: 12, marks: [dots('db', [[20, 38, 2], [44, 38, 2], [32, 33, 1.6], [27, 43, 1.6]])], smile: 'M13 41 Q32 46 51 41' })],
    ['wild-turkey', 'Wild Turkey', US, () => bird({ f: 'bl', r: 12, body: 'db', beak: ['small', 'cr'], wattle: true, ey: 32 }) + both(P('M10 56 Q20 50 26 56', 'no gol thick'))],
    ['blue-jay', 'Blue Jay', US, () => bird({ f: 'bl', body: 'wh', crestBack: ['spiky', 'bl'], face: 'wh', beak: ['cone', 'bk'] }) + P('M19 44 Q32 52 45 44', 'no thick')],
    ['cardinal', 'Northern Cardinal', US, () => bird({ f: 're', crestBack: ['spiky', 're'], face: 'bk', beak: ['cone', 'or'] })],
    ['robin', 'American Robin', US, () => bird({ f: 'sl', body: 'or', beak: ['cone', 'go'], ring: 'wh' })],
    ['mallard', 'Mallard', US, () => bird({ f: 'gr', body: 'br', beak: ['duck', 'ye'] }) + P('M19 47 Q32 52 45 47', 'no whl thick')],
    ['canada-goose', 'Canada Goose', US, () => bird({ f: 'bk', body: 'ta', cheek: 'wh', beak: ['goose'] }) + both(P('M19 36 Q22 44 29 44 L26 34 Z', 'wh n'))],
    ['brown-pelican', 'Brown Pelican', US, () => bird({ f: 'wh', body: 'br', cap: 'go', beak: ['pouch'] })],
    ['flamingo', 'American Flamingo', US, () => bird({ f: 'pk', body: 'pk', beak: ['flamingo'] })],
    ['puffin', 'Atlantic Puffin', US, () => bird({ f: 'bk', body: 'wh', face: 'wh', beak: ['puffin'] })],
    ['barn-owl', 'Barn Owl', US, () => bird({ f: 'go', body: 'cr', owl: 'wh', beak: ['small', 'cr'] }) + P('M32 22 L32 46', 'no thin')],
    ['snowy-owl', 'Snowy Owl', US, () => bird({ f: 'wh', body: 'wh', owl: 'wh', beak: ['small', 'bk'] }) + dots('bk', [[22, 58, 1.4], [30, 60, 1.4], [38, 58, 1.4], [44, 61, 1.4]])],
    ['peregrine-falcon', 'Peregrine Falcon', US, () => bird({ f: 'sl', body: 'cr', face: 'wh', beak: ['hook', 'go'], ring: 'go' }) + both(P('M24 36 L23 44', 'no bkl thick'))],
    ['pileated-woodpecker', 'Pileated Woodpecker', US, () => bird({ f: 'bk', crestBack: ['spiky', 're'], stripe: 'wh', beak: ['long', 'sl'] })],
    ['loon', 'Common Loon', US, () => bird({ f: 'bk', body: 'bk', beak: ['long', 'bk'], ring: 're' }) + P('M18 50 L46 50', 'no whl thick')],
    ['great-blue-heron', 'Great Blue Heron', US, () => bird({ f: 'gy', body: 'sl', face: 'wh', stripe: 'bk', beak: ['long', 'go'] })],
    ['chickadee', 'Black-capped Chickadee', US, () => bird({ f: 'wh', body: 'sa', cap: 'bk', throat: 'bk', beak: ['small', 'bk'] })],
    ['bluebird', 'Eastern Bluebird', US, () => bird({ f: 'bl', body: 'or', beak: ['small', 'bk'] })],
    ['mockingbird', 'Northern Mockingbird', US, () => bird({ f: 'gy', body: 'wh', stripe: 'bk', beak: ['long', 'bk'] })],
    ['nene', 'Nene (Hawaiian Goose)', US, () => bird({ f: 'sa', body: 'gy', cap: 'bk', beak: ['goose'] }) + both(P('M22 36 L26 42', 'no bkl thick'))],
    ['cottontail', 'Eastern Cottontail', US, () => mammal({ f: 'ta', ears: 'tall', ein: 'pk', head: [14, 13, 39], ey: 36, snout: ['rodent', 'wh'] })],
    ['ocelot', 'Ocelot', US, () => mammal({ f: 'go', ears: 'small', ef: 'bk', head: [15, 13, 37], marks: [['rosettes'], ['tigerline'], ['cheeks', 'wh']], snout: ['cat', 'wh'] })],
    ['red-wolf', 'Red Wolf', US, () => mammal({ f: 'ru', ears: 'pointy', ein: 'ta', canid: true, marks: [['cheeks', 'ta']], snout: ['canid', 'sa'] })]
  ].map(([id, name, region, draw]) => ({ id, name, region, draw }));

  const list = A.map(({ id, name, region }) => ({ id, name, region }));
  const byId = new Map(A.map(a => [a.id, a]));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // svg(id, v = 0, {size, label}) → one avatar. v = variant (0 = first use; 1, 2… = same animal, other badge colour).
  function svg(id, v = 0, o = {}) {
    const a = byId.get(id) || A[0];
    const size = o.size || 48, bg = 'b' + ((v + (a.region === 'sw' ? 0 : 1)) % 6), ring = a.region === 'sw' ? 'rsw' : 'rus';
    const label = o.label === false ? '' : (o.label || a.name + (v ? ' ' + (v + 1) : ''));
    const cid = uid();
    return `<svg class="av" viewBox="0 0 64 64" width="${size}" height="${size}" stroke-linecap="round" stroke-linejoin="round"${label ? ` role="img" aria-label="${esc(label)}"><title>${esc(label)}</title>` : ' aria-hidden="true">'}`
      + `<clipPath id="${cid}"><circle cx="32" cy="32" r="30"/></clipPath>`
      + C(32, 32, 30, bg + ' n') + `<g clip-path="url(#${cid})">` + E(32, 9, 24, 11, 'bghi n') + `<g class="avart">${a.draw()}</g></g>`
      + C(32, 32, 28.2, 'ring2') + C(32, 32, 30, 'ring ' + ring) + (v ? `<text x="54" y="58" class="avv">${v + 1}</text>` : '') + '</svg>';
  }
  const name = (id, v = 0) => ((byId.get(id) || A[0]).name) + (v ? ' ' + (v + 1) : '');
  window.VMA = { list, ids: list.map(a => a.id), svg, name, count: list.length };
})();
