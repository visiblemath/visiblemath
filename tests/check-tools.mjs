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
if (process.env.ONLY) tools.splice(0, tools.length, ...tools.filter(t => t.includes(process.env.ONLY)));
const STDS = JSON.parse(fs.readFileSync(path.join(ROOT, 'standards/az-math-6-8.json'), 'utf8')).standards;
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

// ---------- 2c. homepage search: same matcher as /game (VM.search) — whole words, domains, code pieces ----------
{
  const out = [], page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('pageerror', e => out.push(e.message));
  await page.goto(base + 'index.html');
  const shown = async q => { await page.fill('#q', q); return page.$$eval('#list a.card.t', as => as.map(a => ({ href: a.getAttribute('href'), std: [...a.querySelectorAll('.tag')].map(t => t.textContent.replace(/^AZ /, '')) }))); };
  const dom = s => s.split('.')[1];
  for (const [q, ok, min] of [
    ['ee', c => c.std.some(s => dom(s) === 'EE'), 3], ['rp', c => c.std.some(s => dom(s) === 'RP'), 2], ['g', c => c.std.some(s => dom(s) === 'G'), 1],
    ['f', c => c.std.some(s => dom(s) === 'F'), 1], ['ns', c => c.std.some(s => dom(s) === 'NS'), 2],
    ['7.ee', c => c.std.some(s => s.startsWith('7.EE')), 2], ['8.f', c => c.std.some(s => s.startsWith('8.F')), 1], ['8.ee.c', c => c.std.some(s => s.startsWith('8.EE.C')), 2],
    ['AZ 6.RP.A.3', c => c.std.includes('6.RP.A.3'), 1], ['thermometer', c => /rational-numbers/.test(c.href), 1], ['7 ee', c => c.std.some(s => s.startsWith('7.EE')), 2]]) {
    const r = await shown(q);
    if (r.length < min) out.push(`"${q}" shows ${r.length} tools (expected ≥ ${min})`);
    const wrong = r.filter(c => !ok(c));
    if (wrong.length) out.push(`"${q}" also shows ${wrong.map(c => c.href).join(', ')} (false match)`);
  }
  if ((await shown('zzqx')).length) out.push('"zzqx" should show no tools');
  await page.close();
  console.log((out.length ? '✗ ' : '✓ ') + 'homepage search: domains (ee ≠ "see"), code pieces (7.ee, 8.f), keywords' + (out.length ? '\n   ' + out.join('\n   ') : ''));
  if (out.length) fail++;
}

// ---------- 2d. exit-ticket tool codes: 2 capital letters, unique, listed in docs/LESSON_GUIDELINES.md §4 ----------
const LG = fs.readFileSync(path.join(ROOT, 'docs/LESSON_GUIDELINES.md'), 'utf8');
const codes = {};
for (const t of tools) {
  const m = fs.readFileSync(path.join(ROOT, t), 'utf8').match(/VM\.quiz\([^;]*\{code:'([^']*)'/);
  codes[t] = m ? m[1] : null;
}
{
  const out = [];
  for (const [t, c] of Object.entries(codes)) {
    if (!c) { out.push(`${t}: VM.quiz has no {code} (Form Code + Print (4-per-page) missing)`); continue; }
    if (!/^[A-Z]{2}$/.test(c)) out.push(`${t}: code "${c}" must be 2 capital letters`);
    const same = Object.entries(codes).filter(([u, d]) => d === c && u !== t).map(([u]) => u);
    if (same.length) out.push(`${t}: code ${c} also used by ${same.join(', ')}`);
    if (!new RegExp('\\| ' + c + ' \\|').test(LG)) out.push(`${t}: code ${c} is not in the Form Code table in docs/LESSON_GUIDELINES.md §4`);
  }
  console.log((out.length ? '✗ ' : '✓ ') + `exit-ticket Form Codes: ${Object.values(codes).join(' ')} (2 letters, unique, documented)` + (out.length ? '\n   ' + out.join('\n   ') : ''));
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
    const minusBad = s => /(^|[\s(=,:])-\s?\d|\d\s-\s\d|[=(]\s?-[a-z]/.test(String(s));   // −3, never -3 (math text)
    const oneX = s => /(?<![\d.])1[a-z](?![\w²])/.test(String(s).replace(/\(1x = x\)/g, ''));           // "y = 1x + 3" → "y = x + 3"
    const fmt = (v, unit) => unit === 'dollars' ? VM.money(Math.abs(v)) : VM.num(v) + (unit ? ' ' + unit : '');

    for (let lv = 1; lv <= 3; lv++) for (let i = 0; i < 150; i++) {
      const it = g.gen(lv);
      if (!it || !Number.isFinite(it.a)) { bad('gen a', it && it.q); continue; }
      if (!Array.isArray(it.wrong) || it.wrong.length !== 3 || new Set([it.a, ...it.wrong]).size !== 4) bad('gen wrong (3, all different)', it.q);
      if (!Array.isArray(it.why) || it.why.length !== 3 || !it.why.every(Boolean)) bad('gen why', it.q);
      if (!Array.isArray(it.tips) || !it.tips.length) bad('gen tips', it.q);
      if (!it.steps || !it.steps.length) bad('gen steps', it.q);
      else if (it.steps.length < 2) bad('gen steps: one line only (GUIDELINES §9: step by step + Check)', it.q);
      { const all = [it.q, ...(it.steps || []), ...(it.why || []), ...(it.tips || []), it.hint || ''];
        if (all.some(minusBad)) bad('hyphen used as a minus sign (write − U+2212)', all.find(minusBad));
        if (all.some(oneX)) bad('coefficient 1 written as 1x (write x)', all.find(oneX)); }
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
      { const all = [q.q, ...q.opts, ...(q.why || []), ...(q.tips || []), q.hint || ''];
        if (all.some(minusBad)) bad('ticket: hyphen used as a minus sign (write − U+2212)', all.find(minusBad));
        if (all.some(oneX)) bad('ticket: coefficient 1 written as 1x (write x)', all.find(oneX)); }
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

    // sentence-frame choices show their whole text (a <select> cut off long choices on iPhone)
    document.querySelectorAll('.vmfr select.frsel').forEach(x => {
      const p = x.closest('.frpick'), t = p && p.querySelector('.frtxt');
      if (!t) { bad('ELL frame choice', 'dropdown not wrapped in .frpick (text would be cut off)'); return; }
      [...x.options].forEach((o, i) => { x.selectedIndex = i; x.dispatchEvent(new Event('change'));
        if (t.textContent !== o.text || (p.offsetParent && p.scrollWidth > p.clientWidth + 1)) bad('ELL frame choice', 'choice not fully shown: ' + o.text); });
      x.selectedIndex = 0; x.dispatchEvent(new Event('change'));
    });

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
    // lesson features (docs/LESSON_GUIDELINES.md, from the Agua fresca pilot)
    const mcs = document.querySelectorAll('.card.teacher .miscon .mc');
    if (mcs.length < 2 || mcs.length > 3) bad('Common Misconceptions', `${mcs.length} items (need 2 or 3)`);
    mcs.forEach((m, i) => { const b = m.querySelector('button'); if (!b) bad('Common Misconceptions', `item ${i + 1} has no "Show it in the tool" demo button`); else b.click(); });
    // Teacher notes v2 (docs/LESSON_GUIDELINES.md §1): 3 groups, learning target EN + ES, vocabulary, checkable flow, cross-way check
    const tc = [...document.querySelectorAll('.card.teacher')].find(c => c.querySelector('.miscon'));
    const tn = tc ? tc.querySelectorAll(':scope > details.tn') : [];
    if (tn.length !== 3) bad('Teacher notes', `${tn.length} groups (need 3 details.tn: Standards & learning goal, Lesson flow, Tools & print)`);
    if (!tc || !tc.querySelector('.lt [lang="en"]') || !tc.querySelector('.lt [lang="es"]')) bad('Teacher notes', 'learning target needs an English and a Spanish "I can…" line (.lt)');
    if (!tc || tc.querySelectorAll('.kv li').length < 4) bad('Teacher notes', 'key vocabulary needs at least 4 words (.kv li)');
    const flow = tc && tc.querySelector('#flow');
    if (!flow) bad('Teacher notes', 'no Lesson flow (#flow)');
    else {
      const fb = [...flow.querySelectorAll(':scope > li')];
      if (fb.length < 5 || fb.some(l => !l.querySelector('label.chk input[type=checkbox]'))) bad('Teacher notes', 'Lesson flow needs ≥ 5 steps, each with a checkbox (label.chk)');
      if (!flow.querySelector('input[data-step="cfu"]') || flow.querySelectorAll('.cfu3 > li').length !== 3) bad('Teacher notes', 'Check for understanding step needs one bullet per way (.cfu3, 3 items)');
      const mins = [...tc.querySelectorAll('.pace span')].reduce((t, x) => t + (+(x.textContent.match(/\d+$/) || [0])[0]), 0);
      if (mins !== 45) bad('Teacher notes', `pacing adds up to ${mins} min (want 45)`);
      const rs = document.getElementById('flowReset');
      if (!rs) bad('Teacher notes', 'no "Reset checks" button (#flowReset)');
      else { fb.forEach(l => l.querySelector('input').click()); if (fb.some(l => !l.classList.contains('done'))) bad('Teacher notes', 'checking a step does not mark it done (VM.flow)'); rs.click(); if (fb.some(l => l.querySelector('input').checked)) bad('Teacher notes', '"Reset checks" did not clear every step'); }
    }
    const hs = document.querySelectorAll('#hintp .hsteps > li');
    if (hs.length !== 3) bad('Need a hint?', `${hs.length} steps (need 3)`);
    hs.forEach((l, i) => { if (!l.querySelector('[lang="en"]') || !l.querySelector('[lang="es"]')) bad('Need a hint?', `step ${i + 1} needs an English and a Spanish twin`); });
    const cq = document.querySelectorAll('#chalp .chq');
    if (cq.length !== 2) bad('Challenge', `${cq.length} prompts (need 2)`);
    cq.forEach((c, i) => { if (!c.querySelector('[lang="en"]') || !c.querySelector('[lang="es"]') || !c.querySelector('details.nostudent')) bad('Challenge', `prompt ${i + 1} needs EN + ES text and a teacher answer (details.nostudent)`); });
    if (!document.body.classList.contains('vm-proj')) bad('Projector Mode', 'body has no class vm-proj');
    const talk = document.querySelector('main section.card.talk.proj-max .frames.vmfr');
    if (!talk) bad('Projector Mode', 'no "Talk about it" card (section.card.talk.proj-max with VM.frames)');
    else if (!talk.querySelector('li[lang="es"]')) bad('Talk about it', 'frame has no Spanish twin');
    // Predict first (LESSON_GUIDELINES §3): Surprise me moves sliders + hides answers; Show next reveals one part at a time
    {
      const pb = document.getElementById('vm-pred'), cc = pb && pb.closest('.card');
      if (!pb) bad('Predict first', 'no Surprise me / Hide answers bar (VM.predict)');
      else {
        const ans = [...cc.querySelectorAll('.ans')].filter(x => x.textContent.trim());
        if (!ans.length) bad('Predict first', 'the controls card has no .ans part with text (mark the live answer)');
        if (ans.some(x => x.querySelector('input'))) bad('Predict first', '.ans must not contain sliders or inputs');
        const sl = [...cc.querySelectorAll('input[type=range]')].filter(o => !o.closest('[hidden]') && !o.disabled), v0 = sl.map(o => o.value).join();
        let moved = false;
        for (let i = 0; i < 5 && !moved; i++) { document.getElementById('vm-sur').click(); moved = sl.map(o => o.value).join() !== v0; }
        if (sl.length && !moved) bad('Predict first', 'Surprise me did not move any slider');
        const n = document.querySelectorAll('.vm-masked').length, ways = document.querySelectorAll('main .way').length;
        if (n < ways + 1) bad('Predict first', `${n} parts hidden after Surprise me (want the answer + ${ways} ways + talk)`);
        const a1 = cc.querySelector('.ans'); if (a1 && !/blur/.test(getComputedStyle(a1).filter)) bad('Predict first', 'the answer is not blurred when hidden');
        if (/NaN|undefined/.test(cc.textContent)) bad('Predict first', 'NaN/undefined in the controls card after Surprise me');
        const nx = document.getElementById('vm-next'); let k = 0;
        while (!nx.hidden && k < 10) { const b = document.querySelectorAll('.vm-masked').length; nx.click(); k++; if (document.querySelectorAll('.vm-masked').length !== b - 1) { bad('Predict first', 'Show next did not show exactly one part'); break; } }
        if (document.querySelectorAll('.vm-masked').length) bad('Predict first', 'parts still hidden after Show next');
        if (getComputedStyle(nx).display !== 'none') bad('Predict first', '"Show next" still shows when nothing is hidden');
        if ([...document.querySelectorAll('main .way *')].some(x => x.inert)) bad('Predict first', 'a way stays inert after it is shown');
      }
    }
    // iPhone Safari re-opens a picker whose <select> is rebuilt or gets focus() after a pick: a change must do neither
    {
      let f = 0; const of = HTMLElement.prototype.focus; HTMLElement.prototype.focus = function (...a) { if (this.tagName === 'SELECT') f++; return of.apply(this, a); };
      const sels = [...document.querySelectorAll('main select')].filter(x => x.options.length > 1);
      sels.forEach(x => { const i = x.selectedIndex; x.selectedIndex = (i + 1) % x.options.length; x.dispatchEvent(new Event('change', { bubbles: true })); });
      if (sels.some(x => !x.isConnected)) bad('select', 'a change rebuilt a <select> (iPhone re-opens its picker)');
      if (f) bad('select', 'a change called focus() on a <select> (iPhone re-opens its picker)');
      HTMLElement.prototype.focus = of;
    }
    // practice: never the same template twice in a row (VM.practice)
    const pr = document.getElementById('prac');
    if (pr) {
      const key = s => s.replace(/[−-]?\$?\d[\d,.]*/g, '#').replace(/\b[A-Z][a-z]+\b/g, 'A');
      for (const lv of pr.querySelectorAll('.lvl')) {
        lv.click(); let prev = key(pr.querySelector('.pq').textContent), rep = 0, kinds = new Set([prev]);
        for (let i = 0; i < 40; i++) { pr.querySelector('[data-new]').click(); const k = key(pr.querySelector('.pq').textContent); kinds.add(k); if (k === prev) rep++; prev = k; }
        if (rep && kinds.size > 1) bad('practice', `${lv.textContent}: same template twice in a row ${rep}× in 40 (VM.practice should prevent it)`);
      }
    } else bad('practice', 'no #prac');
    return { out, info };
  });
  // teacher view at 360 and 430 px: Print (4-per-page) + Form Code stay together on one line; vocab speakers aligned
  if (!errs.length) for (const w of [360, 430, 768]) {
    const pg = await browser.newPage({ viewport: { width: w, height: 800 } });
    await pg.goto(base + t); await pg.waitForFunction(() => window.VM && VM.tools.length);
    const lay = await pg.evaluate(() => {
      const o = [], g = document.querySelector('.printgrp'), fc = g && g.querySelector('.formcode'), pb = g && g.querySelector('button');
      if (!g || !fc || !pb) return ['Print (4-per-page) + Form Code group (.printgrp) missing'];
      if (!/^Form [A-Z]{2}-\d{3}$/.test(fc.textContent.trim())) o.push(`Form Code text "${fc.textContent.trim()}" (want "Form XX-123")`);
      const a = pb.getBoundingClientRect(), b = fc.getBoundingClientRect();
      if (Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) > 4 || b.height > 30) o.push('Form Code is not on the same line as Print (4-per-page)');
      if (b.right > innerWidth) o.push('Form Code is cut off at the right edge');
      document.querySelectorAll('.v .es').forEach(e => { const s = e.querySelector('.spk'); if (!s) return o.push(`vocab "${e.textContent.trim()}" has no Spanish speaker`); const r = e.getBoundingClientRect(), k = s.getBoundingClientRect(); if (k.right < r.right - 2) o.push(`vocab "${e.textContent.trim()}": Spanish speaker not aligned right`); });
      document.querySelectorAll('#vmmini .mi span').forEach(x => { if (x.scrollWidth > x.clientWidth + 1 || x.getBoundingClientRect().right > innerWidth) o.push(`quick-controls label cut off: "${x.textContent}"`); });
      if (document.documentElement.scrollWidth > innerWidth) o.push('page scrolls sideways');
      const lp = document.querySelector('.flowbar #vm-lp');   // Teacher notes → Lesson Plan with this topic (VM.chrome adds it)
      if (!lp || !/lesson-plan\/\?tool=grade-\d\/[^/]+\/$/.test(lp.getAttribute('href'))) o.push('Teacher notes: no "Open in Lesson Plan" link in the lesson-flow bar');
      else if (lp.getBoundingClientRect().right > innerWidth) o.push('"Open in Lesson Plan" is cut off');
      return o;
    });
    // modes: #student hides notes + answers; Projector hides notes but keeps "Show answers" on the exit ticket
    for (const [h, want] of [['student', 'student'], ['projector', 'present']]) {
      await pg.goto(base + t + '#' + h); await pg.waitForFunction(m => document.body.dataset.mode === m, want);
      const m = await pg.evaluate(() => { const v = e => e.offsetParent !== null, o = [];
        if ([...document.querySelectorAll('.teacher')].some(v)) o.push('Teacher notes visible');
        if (document.body.dataset.mode === 'student' && [...document.querySelectorAll('.nostudent')].some(v)) o.push('answers visible');
        const qb = document.getElementById('quiz')?.closest('section');
        if (document.body.dataset.mode === 'present' && !(qb && [...qb.querySelectorAll('.ansbtn')].some(v))) o.push('exit ticket "Show answers" hidden');
        return o; });
      m.forEach(x => lay.push(`#${h}: ${x}`));
    }
    lay.forEach(x => errs.push(`${w}px: ${x}`));
    await pg.close();
  }
  // Share challenge (LESSON_GUIDELINES §3): the link brings back the same numbers, answers hidden, question shown as text
  if (!errs.length) {
    const pg = await browser.newPage({ viewport: { width: 390, height: 800 } }), pe = [];
    pg.on('pageerror', e => pe.push(e.message));
    await pg.goto(base + t); await pg.waitForFunction(() => window.VM && VM.tools.length);
    const Q = 'Predict y <b>first</b> & why?';
    const before = await pg.evaluate(q => {
      const card = document.getElementById('vm-pred').closest('.card');
      const bs = [...card.querySelectorAll('button[aria-pressed]')].filter(b => !b.closest('#vm-pred'));
      if (bs.length > 1) bs[bs.length - 1].click();          // a non-default choice must come back too
      document.getElementById('vm-sur').click();
      const ids = [...card.querySelectorAll('input[type=range],input[type=checkbox]')].filter(o => !o.closest('#vm-pred'));
      return { link: VM.challengeLink(q), noid: ids.filter(o => !o.id).length, vals: ids.map(o => o.id + '=' + (o.type === 'checkbox' ? o.checked : o.value)).join(' '),
        pressed: bs.map(b => b.getAttribute('aria-pressed')).join() };
    }, Q);
    if (before.noid) errs.push(`Share challenge: ${before.noid} control(s) in the controls card have no id`);
    await pg.goto(before.link); await pg.waitForFunction(() => window.VM && VM.tools.length); await pg.waitForTimeout(50);
    const after = await pg.evaluate(() => {
      const card = document.getElementById('vm-pred').closest('.card');
      const bs = [...card.querySelectorAll('button[aria-pressed]')].filter(b => !b.closest('#vm-pred'));
      const ids = [...card.querySelectorAll('input[type=range],input[type=checkbox]')].filter(o => !o.closest('#vm-pred'));
      const bn = document.getElementById('vm-chban');
      return { vals: ids.map(o => o.id + '=' + (o.type === 'checkbox' ? o.checked : o.value)).join(' '), pressed: bs.map(b => b.getAttribute('aria-pressed')).join(),
        mode: document.body.dataset.mode, masked: document.querySelectorAll('.vm-masked').length, q: bn && bn.querySelector('.chbq')?.textContent, html: bn && bn.querySelector('.chbq b') };
    });
    if (after.vals !== before.vals) errs.push(`Share challenge: numbers not restored (${before.vals} → ${after.vals})`);
    if (after.pressed !== before.pressed) errs.push(`Share challenge: choice buttons not restored (${before.pressed} → ${after.pressed})`);
    if (after.mode !== 'student') errs.push('Share challenge: link does not open in Student mode');
    if (!after.masked) errs.push('Share challenge: answers not hidden on the challenge link');
    if (after.q !== Q || after.html) errs.push('Share challenge: question not shown as plain text');
    pe.forEach(x => errs.push('Share challenge: ' + x));
    await pg.close();
  }
  // print: the worksheet fits on ≤ 4 pages (questions + answer key) and the 4-per-page exit ticket on 2 (tickets + key), at A4 and Letter.
  // Hidden page parts must not take space in print (visibility:hidden alone made 8–9 pages, mostly blank).
  {
    const pg = await browser.newPage({ viewport: { width: 390, height: 800 } });
    await pg.goto(base + t);
    try { await pg.waitForFunction(() => window.VM && VM.tools.length, null, { timeout: 8000 }); } catch (e) {}
    const pages = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    for (const format of ['A4', 'Letter']) {
      await pg.emulateMedia({ media: 'print' });
      const ws = pages(await pg.pdf({ format }));
      const ink = await pg.evaluate(() => { const w = document.getElementById('ws'); return w && w.offsetHeight > 0 && /Answer key/.test(w.innerText); });
      await pg.emulateMedia({ media: 'screen' });
      if (ws > 4) errs.push(`print ${format}: worksheet is ${ws} pages (max 4) — hidden parts take space in print?`);
      if (!ink) errs.push(`print ${format}: worksheet or its answer key is not shown in print`);
      const has = await pg.evaluate(() => { const b = document.querySelector('.printgrp button'); if (!b) return false; window.print = () => {}; b.click(); return true; });
      if (!has) { errs.push('print: no "Print (4-per-page)" exit-ticket button'); break; }
      await pg.emulateMedia({ media: 'print' });
      // answer key never on page 1 with the tickets (Safari ignored the break inside position:absolute), Form Code not cut off
      const kp = await pg.evaluate(() => {
        const o = [], box = document.getElementById('vmtix'), pgEl = box.querySelector('.tix-page'), key = box.querySelector('.tix-key'), cs = getComputedStyle;
        if (cs(box).position === 'absolute' || cs(box).position === 'fixed') o.push('#vmtix is position:' + cs(box).position + ' in print (WebKit ignores page breaks there)');
        if (cs(key).breakBefore !== 'page' && cs(key).pageBreakBefore !== 'always') o.push('no page break before the answer key');
        if (cs(pgEl).breakAfter !== 'page' && cs(pgEl).pageBreakAfter !== 'always') o.push('no page break after the tickets');
        if (pgEl.getBoundingClientRect().height > 9.65 * 96) o.push('tickets taller than 9.6 in (Safari margins + header/footer)');
        box.querySelectorAll('.tix-code').forEach(c => { const t = c.closest('.tix'); if (t && c.getBoundingClientRect().right > t.getBoundingClientRect().right - 1) o.push(`Form Code cut off in ticket header (${Math.round(c.getBoundingClientRect().right)} > ${Math.round(t.getBoundingClientRect().right)})`); });
        return [...new Set(o)];
      });
      kp.forEach(x => errs.push(`print: ${x}`));
      const tx = pages(await pg.pdf({ format }));
      const fit = await pg.evaluate(() => { const p = document.querySelector('#vmtix .tix-page'); return p ? p.getBoundingClientRect().width <= 7.47 * 96 + 1 : false; });
      await pg.emulateMedia({ media: 'screen' });
      await pg.evaluate(() => document.body.classList.remove('print-tix'));
      if (tx !== 2) errs.push(`print ${format}: exit tickets are ${tx} pages (want 2: tickets + key)`);
      if (!fit) errs.push(`print ${format}: exit-ticket page is wider than A4 (7.47 in inside .4 in margins)`);
    }
    // Safari iPhone: Print keeps the scroll spot (print CSS shrinks the page, so it used to jump to the top),
    // calls print() once, right inside the tap (a late or double print() is blocked as "automatic printing")
    const pr = await pg.evaluate(() => {
      const b = document.getElementById('wsPrint'); if (!b) return 'no #wsPrint button';
      b.scrollIntoView(); const y = scrollY; let n = 0;
      window.print = () => { n++; scrollTo(0, 0); dispatchEvent(new Event('afterprint')); };
      b.click(); if (n !== 1) return `Print called print() ${n} times inside the tap (want 1, at once)`;
      window.print = () => { n++; }; b.click(); b.click();
      if (n !== 2) return 'a double tap on Print calls print() twice (Safari blocks the 2nd)';
      return Math.abs(scrollY - y) > 2 ? `after Print the page is at ${Math.round(scrollY)}px, not back at ${Math.round(y)}px` : '';
    });
    if (pr) errs.push('print: ' + pr);
    // picture choices (optFigs) and question figures are on the printed 4-per-page tickets, like on screen
    const pf = await pg.evaluate(() => {
      const t = VM.tools[0]; let it = null;
      for (let i = 0; i < 300 && !it; i++) it = t.ticket().find(q => q.optFigs);
      if (!it) return '';
      window.print = () => {}; VM.printTickets([it], 'T-1', { title: 'x' });
      const want = it.optFigs.filter(Boolean).length + (it.fig ? 1 : 0), got = document.querySelectorAll('#vmtix .tix:first-child .qfig svg, #vmtix .tix:first-child .qfig table').length;
      document.body.classList.remove('print-tix');
      return got < want ? `ticket picture choices not printed (${got} of ${want} figures)` : '';
    });
    if (pf) errs.push('print: ' + pf);
    await pg.close();
  }
  // each Print button prints ITS part, also like iPhone Safari: print() returns at once and the sheet opens later
  // (after "Allow"), with no afterprint. Real order: worksheet Print, then exit-ticket Print, then worksheet again.
  {
    const pg = await browser.newPage({ viewport: { width: 390, height: 800 } });
    await pg.addInitScript(() => { window.print = () => {}; });
    await pg.goto(base + t);
    try { await pg.waitForFunction(() => window.VM && VM.tools.length, null, { timeout: 8000 }); } catch (e) {}
    const shows = async () => { await pg.emulateMedia({ media: 'print' });
      const r = await pg.evaluate(() => { const v = id => { const e = document.getElementById(id); return !!e && e.offsetHeight > 0; }; return v('vmtix') && !v('ws') ? 'tickets' : v('ws') && !v('vmtix') ? 'worksheet' : 'both/none'; });
      await pg.emulateMedia({ media: 'screen' }); return r; };
    const steps = [['#wsPrint', 'worksheet'], ['.printgrp button', 'tickets'], ['#wsPrint', 'worksheet']];
    for (const [sel, want] of steps) {
      await pg.evaluate(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
      await pg.click(sel);
      await pg.waitForTimeout(1700); // the sheet opens late on iPhone; the page must still print the same part
      const got = await shows();
      if (got !== want) { errs.push(`print: "${sel}" prints ${got} 1.7 s later, want ${want}`); break; }
    }
    await pg.close();
  }
  if (/window\.print\(|[^.\w]print\(\)/.test(fs.readFileSync(path.join(ROOT, t.endsWith('/') ? t + 'index.html' : t), 'utf8')))
    errs.push('print: call VM.print() (keeps the scroll spot, no double print), not window.print()');
  // §9 step by step: walkthroughs move one step per click ("Next step"), never on a timer
  // (a timer that is not a walkthrough, e.g. a pour animation, ends its line with `// §9 ok: <reason>`)
  const src = fs.readFileSync(path.join(ROOT, t.endsWith('/') ? t + 'index.html' : t), 'utf8').split('\n').filter(l => !l.includes('// §9 ok:')).join('\n');
  const timers = (src.match(/setTimeout\(/g) || []).length;
  if (/setInterval\(/.test(src) || timers > 1) errs.push(`§9 step by step: ${timers} setTimeout${/setInterval\(/.test(src) ? ' + setInterval' : ''} — walkthroughs must use a Next step button, not timers (or mark a non-walkthrough timer with // §9 ok: reason)`);
  // Teacher notes: official standard text, word for word, in <q> (CLAUDE.md); every "Tools & print workflow" line starts
  // with its bold name (a retrofit once dropped "Projector Mode" from 11 tools)
  {
    const html = fs.readFileSync(path.join(ROOT, t.endsWith('/') ? t + 'index.html' : t), 'utf8');
    const tn = (html.match(/<p class="tnstd">([\s\S]*?)<\/p>/) || [])[1] || '';
    const qs = [...tn.matchAll(/AZ ([0-9.A-Za-z]+) — <q>([\s\S]*?)<\/q>/g)];
    if (!qs.length) errs.push('Teacher notes: standards must quote the official text in <q> (AZ code — <q>text</q>)');
    const off = c => { for (const s of STDS) { if (s.code === c) return s.text; const p = s.parts.find(p => p.code === c); if (p) return p.text; } return null; };
    const norm = x => x.replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
    for (const [, c, q] of qs) { const o = off(c); if (o == null) errs.push(`Teacher notes: ${c} is not in standards/az-math-6-8.json`); else if (norm(q) !== norm(o)) errs.push(`Teacher notes: ${c} quote differs from the official text`); }
    const tl = (html.match(/<ul class="notes tools">([\s\S]*?)<\/ul>/) || [])[1] || '';
    [...tl.matchAll(/<li>([\s\S]*?)<\/li>/g)].forEach(([, li]) => { if (!/^<b>/.test(li.trim())) errs.push(`Tools & print workflow: line "${li.trim().slice(0, 30)}…" has no bold name`); });
  }
  const problems = [...errs, ...(r.out || [])];
  console.log((problems.length ? '✗ ' : '✓ ') + t + (r.info && r.info.length ? '   [right answer position — ' + r.info.join(' · ') + ']' : '') + (problems.length ? '\n   ' + problems.join('\n   ') : ''));
  if (problems.length) fail++;
  await page.close();
}
await browser.close(); server.close();
console.log(fail ? `${fail} check group(s) need fixing.` : `All checks pass (grader + ${tools.length} tools).`);
process.exit(fail ? 1 : 0);
