// Checks every tool listed on the homepage against docs/GUIDELINES.md, plus the live game's typed-answer grader.
// Usage (from the repo root):  npm i playwright   then   node tests/check-tools.mjs
// Optional: CHROME_PATH=/path/to/chrome node tests/check-tools.mjs
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;

// ---------- 1. typed-answer grader (live/src/index.js) ----------
{
  const { parseNum, sameNum } = await import(pathToFileURL(path.join(ROOT, 'live/src/index.js')));
  const cases = [ // [typed, answer, should be correct]
    ['12.5', 12.5, true], ['  12.5  ', 12.5, true], ['12.50', 12.5, true], ['12.5 cups', 12.5, true], ['12.5cups', 12.5, true], ['$12.50', 12.5, true],
    ['12,5', 12.5, true], ['25/2', 12.5, true], ['12 1/2', 12.5, true], ['12  1/2', 12.5, true], ['12 1/2 cups', 12.5, true],
    ['0.5', 0.5, true], ['.5', 0.5, true], ['1/2', 0.5, true], ['1 / 2', 0.5, true], ['2/4', 0.5, true], ['50%', 50, true],
    ['-3', -3, true], ['−3', -3, true], ['- 3', -3, true], ['-3 ft', -3, true], ['−1/4', -0.25, true],
    ['1,200', 1200, true], ['1200 ft', 1200, true], ['1/3', 0.33, true], ['2/3', 0.67, true], ['12.504', 12.5, true],
    ['12.49', 12.5, false], ['3', -3, false], ['1/0', 0, false], ['abc', 0, false], ['', 0, false], ['12 5', 12.5, false], ['1/2/3', 0.5, false]
  ];
  const bad = cases.filter(([t, a, ok]) => sameNum(parseNum(t), a) !== ok);
  console.log((bad.length ? '✗ ' : '✓ ') + `typed-answer grader: ${cases.length - bad.length}/${cases.length} cases` + (bad.length ? '\n   ' + bad.map(([t, a, ok]) => `"${t}" vs ${a} should be ${ok ? 'correct' : 'wrong'} (parsed ${parseNum(t)})`).join('\n   ') : ''));
  if (bad.length) fail++;
}

// ---------- 2. every tool page ----------
let chromium;
try { ({ chromium } = await import('playwright')); } catch (e) { console.error('Install Playwright first: npm i playwright'); process.exit(2); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0].split('#')[0]));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(d); });
}).listen(0);
const base = `http://localhost:${server.address().port}/`;
const tools = [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/\{href:'(grade-\d\/[^']+)'/g)].map(m => m[1]);
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});

// ---------- 2a. homepage card pictures: every tool has its own animated thumbnail (GUIDELINES §8) ----------
{
  const out = [];
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const page = await browser.newPage({ viewport: { width: 360, height: 740 }, reducedMotion });
    page.on('pageerror', e => out.push(e.message));
    await page.goto(base + 'index.html');
    for (const c of await page.$$('a.card.t')) {
      const href = await c.getAttribute('href'), p = href + (reducedMotion === 'reduce' ? ' (reduced motion)' : '');
      await c.evaluate(e => e.scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(900);
      const r = await c.evaluate(e => {
        const v = e.querySelector('.pic svg');
        if (!v) return { parts: 0, t: 0, running: 0, own: false };
        return { own: !/>VisibleMath<\/text>/.test(v.innerHTML), parts: v.querySelectorAll('[class^="k-"],[class*=" k-"]').length,
          t: +v.dataset.t, running: v.getAnimations({ subtree: true }).length };
      });
      if (reducedMotion === 'reduce') { if (r.running) out.push(`${p}: still animates`); continue; }
      if (!r.own) out.push(`${p}: no own thumbnail in PICS`);
      if (r.parts < 6) out.push(`${p}: only ${r.parts} animated parts (need ≥ 6)`);
      if (!(r.t >= 6 && r.t <= 12)) out.push(`${p}: data-t ${r.t} (story loop must be 6–12 s)`);
      if (!r.running) out.push(`${p}: does not animate on screen`);
    }
    await page.close();
  }
  console.log((out.length ? '✗ ' : '✓ ') + 'homepage thumbnails: own, animated on screen, still with reduced motion' + (out.length ? '\n   ' + out.join('\n   ') : ''));
  if (out.length) fail++;
}

// ---------- 2b. homepage hero graphs keep true proportions: 1 unit on x = 1 unit on y on screen ----------
{
  const out = [];
  for (const width of [360, 430, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.on('pageerror', e => out.push(e.message));
    await page.goto(base + 'index.html');
    await page.click('#hwt7');
    const k = await page.evaluate(() => {
      const scr = (el, x, y) => new DOMPoint(x, y).matrixTransform(el.getScreenCTM());
      const svg = document.getElementById('kx'), pts = [...svg.querySelectorAll('#kpts circle')].map(c => scr(c, +c.getAttribute('cx'), +c.getAttribute('cy')));
      const o = scr(svg, +document.getElementById('kline').getAttribute('x1'), +document.getElementById('kline').getAttribute('y1'));
      const box = document.getElementById('hw').getBoundingClientRect();
      const ticks = [...svg.querySelectorAll('#kgrid text[text-anchor=end]')].map(t => ({ t: t.textContent, r: t.getBoundingClientRect() }));
      const hl = [...svg.querySelectorAll('#kgrid line')].filter(l => l.getAttribute('y1') === l.getAttribute('y2')).map(l => scr(l, 0, +l.getAttribute('y1')).y);
      const vl = [...svg.querySelectorAll('#kgrid line')].filter(l => l.getAttribute('x1') === l.getAttribute('x2')).map(l => scr(l, +l.getAttribute('x1'), 0).x);
      const g = document.getElementById('kgy'), gs = scr(g, +g.getAttribute('x1'), +g.getAttribute('y1'));
      return { pts: pts.map(p => [p.x - o.x, o.y - p.y]), ticks: ticks.map(t => ({ t: t.t, mid: (t.r.top + t.r.bottom) / 2, l: t.r.left, r: t.r.right })),
        hl, vl, guide: [gs.x, gs.y], box: [box.left, box.right] };
    });
    const u = k.pts[0][0], near = (a, b) => Math.abs(a - b) < 0.6;
    k.pts.forEach(([x, y], i) => { if (!near(x, (i + 1) * u) || !near(y, 2 * (i + 1) * u)) out.push(`${width}px: point (${i + 1}, ${2 * (i + 1)}) is at ${x.toFixed(1)}, ${y.toFixed(1)} px (unit ${u.toFixed(1)} px): axes not 1 : 1`); });
    k.pts.forEach(([x, y], i) => { if (!k.vl.some(v => near(v - (k.vl[0]), x)) || !k.hl.some(h => near(k.hl[0] - h, y))) out.push(`${width}px: point ${i + 1} not on a grid crossing`); });
    for (const n of [2, 4, 6, 8, 10]) {
      const t = k.ticks.find(x => x.t === String(n));
      if (!t) { out.push(`${width}px: y tick ${n} missing`); continue; }
      if (!k.hl.some(h => Math.abs(h - t.mid) < 3)) out.push(`${width}px: y tick ${n} not on a grid line`);
      if (t.l < k.box[0] || t.r > k.box[1]) out.push(`${width}px: y tick ${n} clipped`);
    }
    if (!k.hl.some(h => near(h, k.guide[1]))) out.push(`${width}px: dashed guide from (2, 4) misses the grid line`);
    await page.click('#hwt8');
    const p = await page.evaluate(() => {
      const t = [...document.querySelectorAll('#pyg polygon')].find(q => q.getAttribute('fill') === 'var(--paper)');
      const s = t.getAttribute('points').split(' ').map(x => x.split(',').map(Number)).map(([x, y]) => new DOMPoint(x, y).matrixTransform(t.getScreenCTM()));
      return s.map(q => [q.x, q.y]);
    });
    const [O, P, Q] = p, a = [P[0] - O[0], P[1] - O[1]], b = [Q[0] - O[0], Q[1] - O[1]];
    if (Math.abs(a[0] * b[0] + a[1] * b[1]) > 1) out.push(`${width}px: grade 8 right angle is not 90°`);
    if (Math.abs(Math.hypot(...a) / Math.hypot(...b) - 3 / 4) > 0.01) out.push(`${width}px: grade 8 legs not in ratio 3 : 4`);
    await page.close();
  }
  console.log((out.length ? '✗ ' : '✓ ') + 'homepage hero: y = 2x on a square grid with y ticks, true right triangle (360/430/1280 px)' + (out.length ? '\n   ' + out.join('\n   ') : ''));
  if (out.length) fail++;
}

for (const t of tools) {
  const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) errs.push(`${r.status()} ${r.url().replace(base, '/')}`); });
  await page.goto(base + t + '#student');
  try { await page.waitForFunction(() => window.VM && VM.tools.length, null, { timeout: 8000 }); } catch (e) { errs.push('VM.register missing'); }
  const r = errs.length ? {} : await page.evaluate(() => {
    const g = VM.tools[0], out = [], counts = {}, info = [];
    const bad = (s, x) => { counts[s] = (counts[s] || 0) + 1; if (counts[s] <= 2) out.push(s + ': ' + String(x).slice(0, 90)); };
    const nums = s => (String(s).replace(/(\d),(\d{3})/g, '$1$2').match(/\d+(\.\d+)?/g) || []).map(Number);
    const near = (x, y) => Math.abs(x - y) < 0.006;
    const junk = a => /NaN|undefined|Infinity|\[object|\d\.\d{4,}/.test(a.join(' '));
    const cents = a => /\$\d[\d,]*\.\d(?!\d)/.test(a.join(' '));   // money must show cents: $24.50, never $24.5 (GUIDELINES §7)
    const signedOK = g.std.some(s => s.startsWith('6.NS.C') || s.startsWith('7.NS') || s.startsWith('7.EE.B.4') || s.startsWith('8.F.B') || s.startsWith('8.F.A.3') || s.startsWith('8.EE.C.7') || s.startsWith('8.EE.C.8'));   // tools where negative answers are normal (7.EE.B.4: rational p, q, r; 8.F.B: falling rates of change; 8.F.A.3: rules such as y = x² − 4 at negative x; 8.EE.C.7: linear equations with rational coefficients; 8.EE.C.8: systems with any intersection point)
    const pyth = g.std.includes('8.G.B.7');
    // numbers a smart way may use: everything in the question + simple derived numbers + small constants
    function allowed(it) {
      const b0 = [...new Set([...nums(it.q), ...nums(it.fig ? it.fig.replace(/<[^>]+>/g, ' ') : ''), ...nums((it.steps || []).join(' ')), ...nums(it.hint || ''), Math.abs(it.a), ...(it.wrong || []).map(Math.abs)])], b = [...new Set([...b0, ...b0.map(Math.round)])], S = new Set(b);
      for (const x of b) { const f = Math.floor(Math.sqrt(x)); [x * x, Math.sqrt(x), x + 1, x - 1, x * 10, x / 10, f, f + 1, f * f, (f + 1) ** 2, Math.round(x), Math.floor(x), +(x - Math.floor(x)).toFixed(2)].forEach(v => S.add(v)); }
      for (const x of b) for (const y of b) { S.add(x + y); S.add(Math.abs(x - y)); S.add(x * y); if (y) S.add(x / y); }
      for (let i = 0; i <= 25; i++) S.add(i);
      [100, 0.25, 0.5, 0.75].forEach(x => S.add(x));
      return [...S];
    }
    const tipBad = (it, tips) => { const A = allowed(it); return tips.flatMap(tp => nums(tp).filter(n => !A.some(x => near(x, n)))); };
    // format leak: the right option must not be the only one shaped differently (units, $, number of decimals)
    const shape = s => { s = String(s).replace(/\d+(\.\d+)?/g, m => m.includes('.') ? 'D' : 'N').replace(/−/g, '-'); return signedOK ? s.replace(/-/g, '') : s; };   // whole vs decimal, units, $ (sign is content in signed-number tools)
    const leak = (opts, ans) => { if (opts.length < 3 || !opts.every(o => /\d/.test(o))) return false; const sh = opts.map(shape), others = sh.filter((_, i) => i !== ans); return others.every(x => x === others[0]) && sh[ans] !== others[0]; };
    const fmt = (v, unit) => unit === 'dollars' ? VM.money(Math.abs(v)) : VM.num(v) + (unit ? ' ' + unit : '');

    for (let lv = 1; lv <= 3; lv++) for (let i = 0; i < 150; i++) {
      const it = g.gen(lv);
      if (!it || !Number.isFinite(it.a)) { bad('gen a', it && it.q); continue; }
      if (!Array.isArray(it.wrong) || it.wrong.length !== 3 || new Set([it.a, ...it.wrong]).size !== 4) bad('gen wrong (3, all different)', it.q);
      if (!Array.isArray(it.why) || it.why.length !== 3 || !it.why.every(Boolean)) bad('gen why', it.q);
      if (!Array.isArray(it.tips) || !it.tips.length) bad('gen tips', it.q);
      if (!it.steps || !it.steps.length) bad('gen steps', it.q);
      if (!it.hint || it.hint[0] !== it.hint[0].toLowerCase()) bad('gen hint lowercase', it.hint);
      if (junk([it.q, ...(it.steps || []), ...(it.why || []), ...(it.tips || []), it.hint || ''])) bad('gen NaN/undefined/long decimals', it.q);
      if (cents([it.q, ...(it.steps || []), ...(it.why || []), ...(it.tips || []), it.hint || ''])) bad('gen money without cents ($x.5)', [it.q, ...(it.steps || []), ...(it.tips || [])].join(' | '));
      if ((it.steps || []).length && !nums(it.steps.join(' ')).some(n => near(n, Math.abs(it.a)))) bad('steps never reach the answer ' + it.a, it.q);
      if (it.tips) { const x = tipBad(it, it.tips); if (x.length) bad('tip uses numbers not from this question (' + x.join(', ') + ')', it.q); }
      if (!signedOK && (it.a <= 0 || (it.wrong || []).some(w => w <= 0))) bad('answer or wrong ≤ 0', it.q);
      if (it.pos && (it.a <= 0 || (it.wrong || []).some(w => w <= 0))) bad('pos:1 item (money, distance, count, time) has an answer or wrong ≤ 0', it.q);
      if (leak([it.a, ...it.wrong].map(v => fmt(v, it.unit)), 0)) bad('answer format differs from the wrong ones', it.q);
      if (pyth) {   // hypotenuse: max(a,b) < c < a+b ; leg: leg < hypotenuse
        const s0 = (it.steps || []).join(' | ');
        const leg = s0.match(/b² = (\d+)(²)? − (\d+)/);
        const hyp = !leg && (s0.match(/^(\d+(?:\.\d+)?)² \+ (\d+(?:\.\d+)?)²/) || s0.match(/Legs: (\d+) right and (\d+) up/));
        if (hyp) { const x = +hyp[1], y = +hyp[2]; if (!(Math.max(x, y) < it.a && it.a < x + y)) bad('hypotenuse not between max(a,b) and a+b', it.q); }
        if (leg) { const c = leg[2] ? +leg[1] : Math.sqrt(+leg[1]); if (!(it.a > 0 && it.a < c)) bad('leg not shorter than hypotenuse', it.q); }
      }
    }
    const kinds = new Set();
    for (let i = 0; i < 200; i++) for (const q of g.ticket()) {
      kinds.add(q.q.replace(/[\d.,$−-]+/g, '#'));
      if (q.ans < 0 || q.ans >= q.opts.length || new Set(q.opts).size !== q.opts.length) bad('ticket opts', q.q);
      if (!Array.isArray(q.why) || q.why.length !== q.opts.length || q.why.some((w, j) => j !== q.ans && !w)) bad('ticket why', q.q);
      if (!Array.isArray(q.tips) || !q.tips.length) bad('ticket tips', q.q);
      if (q.optFigs && q.optFigs.length !== q.opts.length) bad('ticket optFigs', q.q);
      if (junk([q.q, ...q.opts, ...(q.why || []), ...(q.tips || []), q.hint || ''])) bad('ticket NaN/undefined/long decimals', q.q);
      if (cents([q.q, ...q.opts, ...(q.why || []), ...(q.tips || []), q.hint || ''])) bad('ticket money without cents ($x.5)', q.q);
      if (leak(q.opts, q.ans)) bad('right option format differs from the others', q.opts.join(' / '));
    }
    if (kinds.size < 6) bad('ticket types', kinds.size + ' kinds seen (need ≥ 6)');
    if (document.documentElement.scrollWidth > innerWidth + 1) bad('360px', 'page scrolls sideways');

    // ELL: every English sentence frame has a Spanish twin (li[lang=es]) and the EN | ES toggle shows it (GUIDELINES §6)
    const fr = document.querySelector('.frames.vmfr');
    if (!fr) bad('ELL frames', 'no VM.frames block');
    else {
      const en = fr.querySelectorAll('li:not([lang="es"])').length, es = fr.querySelectorAll('li[lang="es"]').length;
      if (!en || en !== es) bad('ELL frames ES', `${en} English frames, ${es} Spanish`);
      const tg = fr.previousElementSibling && fr.previousElementSibling.querySelector('.frlang button[data-l="es"]');
      if (!tg) bad('ELL frames ES', 'no EN | ES toggle');
      else {
        tg.click();
        const shown = [...fr.querySelectorAll('li')].filter(l => l.offsetParent);
        if (!shown.length || shown.some(l => l.lang !== 'es')) bad('ELL frames ES', 'ES toggle does not show only Spanish');
        fr.querySelectorAll('li[lang="es"] .blank[data-k]').forEach(x => { if (!x.textContent.trim() || /undefined|NaN/.test(x.textContent)) bad('ELL frames ES', 'empty blank ' + x.dataset.k); });
        fr.previousElementSibling.querySelector('.frlang button[data-l="en"]').click();
      }
    }

    // where the right answer lands after VM.quiz shuffles (each position 18–32% for 4 choices)
    const quiz = document.getElementById('quiz'), again = quiz && quiz.previousElementSibling && quiz.previousElementSibling.querySelector('button');
    if (quiz && again) {
      const pos = {};
      for (let i = 0; i < 1500; i++) { again.click(); quiz.querySelectorAll('.opts').forEach(o => { const bs = [...o.querySelectorAll('button')], n = bs.length, k = bs.findIndex(b => b.hasAttribute('data-c')); (pos[n] = pos[n] || Array(n).fill(0))[k]++; }); }
      for (const [n, arr] of Object.entries(pos)) {
        const tot = arr.reduce((x, y) => x + y, 0), sd = 3 * Math.sqrt((1 / n) * (1 - 1 / n) / tot), lo = n == 4 ? 0.18 : 1 / n - Math.max(0.08, sd), hi = n == 4 ? 0.32 : 1 / n + Math.max(0.08, sd);
        info.push(`${n} choices: ${arr.map(c => Math.round(100 * c / tot) + '%').join(' ')}`);
        if (tot > 300 && arr.some(c => c / tot < lo || c / tot > hi)) bad(`answer position (${n} choices)`, arr.map(c => Math.round(100 * c / tot) + '%').join(' '));
      }
    } else bad('exit ticket', 'no #quiz with a "New exit ticket" button');
    return { out, info };
  });
  // §9 step by step: walkthroughs move one step per click ("Next step"), never on a timer
  // (a timer that is not a walkthrough, e.g. a pour animation, ends its line with `// §9 ok: <reason>`)
  const src = fs.readFileSync(path.join(ROOT, t.endsWith('/') ? t + 'index.html' : t), 'utf8').split('\n').filter(l => !l.includes('// §9 ok:')).join('\n');
  const timers = (src.match(/setTimeout\(/g) || []).length;
  if (/setInterval\(/.test(src) || timers > 1) errs.push(`§9 step by step: ${timers} setTimeout${/setInterval\(/.test(src) ? ' + setInterval' : ''} — walkthroughs must use a Next step button, not timers (or mark a non-walkthrough timer with // §9 ok: reason)`);
  const problems = [...errs, ...(r.out || [])];
  console.log((problems.length ? '✗ ' : '✓ ') + t + (r.info && r.info.length ? '   [right answer position — ' + r.info.join(' · ') + ']' : '') + (problems.length ? '\n   ' + problems.join('\n   ') : ''));
  if (problems.length) fail++;
  await page.close();
}
await browser.close(); server.close();
console.log(fail ? `${fail} check group(s) need fixing.` : `All checks pass (grader + ${tools.length} tools).`);
process.exit(fail ? 1 : 0);
