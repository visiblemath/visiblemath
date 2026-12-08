// Phone / tablet layout audit for EVERY page (docs/GUIDELINES.md §10): homepage, about, privacy, /host, /join,
// /lesson-plan and every tool, at 360, 375, 390, 430 px (phones), 768 × 1024 and 1024 × 768 (tablet portrait and
// landscape) and 812 × 375 (phone landscape), on a touch screen. Tools and the Lesson Plan also in #student and
// Projector Mode. Fails on: sideways scroll, a control off screen, a button whose text is cut off, two controls on
// top of each other, a tap target under 40 px (buttons, links styled as buttons, selects, inputs, checkbox labels),
// or a page error.
// Usage (from the repo root):  npm i playwright   then   node tests/check-layout.mjs      (ONLY=<path part> for one page)
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let chromium;
try { ({ chromium } = await import('playwright')); } catch (e) { console.error('Install Playwright first: npm i playwright'); process.exit(2); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0].split('#')[0]));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  if (f.endsWith(path.sep) || f.endsWith('/')) f = path.join(f, 'index.html');
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(d); });
}).listen(0);
const base = `http://localhost:${server.address().port}/`;
const tools = [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/\{href:'(grade-\d\/[^']+)'/g)].map(m => m[1]);
let pages = ['index.html', 'about.html', 'privacy.html', 'host/', 'join/', 'lesson-plan/', 'lesson-plan/?tool=grade-6/ratios/&ell=1', 'lesson-plan/?std=6.NS.A.1', ...tools];
if (process.env.ONLY) pages = pages.filter(p => p.includes(process.env.ONLY));
const VIEWS = [[360, 740], [375, 812], [390, 844], [430, 932], [768, 1024], [1024, 768], [812, 375]];
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
let fail = 0;
for (const p of pages) {
  const found = {};
  const modes = /^grade-|^lesson-plan/.test(p) ? ['', '#student', '#projector'] : [''];
  for (const [w, h] of VIEWS) for (const mode of modes) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 1000 });
    const pg = await ctx.newPage(), errs = [];
    pg.on('pageerror', e => errs.push('page error: ' + e.message));
    await pg.goto(base + p + mode);
    await pg.waitForTimeout(/lesson-plan\/\?tool/.test(p) ? 1800 : 500);
    const r = await pg.evaluate(() => {
      const o = [], W = document.documentElement.clientWidth;
      const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && e.offsetParent !== null; };
      const name = e => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''} "${(e.textContent || e.value || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 28)}"`;
      if (document.documentElement.scrollWidth > W + 1) o.push(`page scrolls sideways (${document.documentElement.scrollWidth} > ${W})`);
      const ctl = [...document.querySelectorAll('button, a.btn, a.tb, select, input:not([type=hidden]), summary')]
        .filter(e => vis(e) && !e.closest('#vmmini:not(.show), #vmtix, .sr, iframe'));
      const fixedIn = e => { for (let x = e; x && x !== document.body; x = x.parentElement) { const ps = getComputedStyle(x).position; if (ps === 'fixed' || ps === 'sticky') return x; } return null; };
      for (const e of ctl) {
        const r = e.getBoundingClientRect(), t = e.type;
        if (t === 'checkbox' || t === 'radio') { const l = e.closest('label'), lr = l ? l.getBoundingClientRect() : r; if (lr.height < 40) o.push(`checkbox tap area ${Math.round(lr.height)} px: ${name(l || e)}`); continue; }
        if (t === 'range') continue;
        if (r.height < 40 || (r.width < 40 && e.tagName !== 'INPUT')) o.push(`tap target ${Math.round(r.width)}×${Math.round(r.height)} px: ${name(e)}`);
        if (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 2) o.push(`text cut off: ${name(e)}`);
        if (r.right > W + 1 || r.left < -1) o.push(`off screen: ${name(e)}`);
      }
      // two controls on top of each other (a fixed/sticky bar over scrolling content is fine; so is a button placed inside its own input)
      const rs = ctl.filter(e => !e.closest('.frpick, .lpsel')).map(e => [e, e.getBoundingClientRect(), fixedIn(e)]);
      for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
        const [a, A, fa] = rs[i], [c, C, fc] = rs[j];
        if (a.contains(c) || c.contains(a) || fa !== fc) continue;
        if (a.closest('label') && a.closest('label') === c.closest('label')) continue;
        if (a.parentElement === c.parentElement && [a, c].some(x => getComputedStyle(x).position === 'absolute')) continue;
        const ix = Math.min(A.right, C.right) - Math.max(A.left, C.left), iy = Math.min(A.bottom, C.bottom) - Math.max(A.top, C.top);
        if (ix > 4 && iy > 4) o.push(`overlap: ${name(a)} / ${name(c)}`);
      }
      return o;
    });
    for (const x of [...r, ...errs]) (found[x] ||= []).push(`${w}×${h}${mode}`);
    await ctx.close();
  }
  const list = Object.entries(found);
  console.log((list.length ? '✗ ' : '✓ ') + p + (list.length ? '\n   ' + list.map(([k, v]) => `${k}  [${v.length > 4 ? v.slice(0, 4).join(', ') + ` +${v.length - 4}` : v.join(', ')}]`).join('\n   ') : ''));
  if (list.length) fail++;
}
await browser.close(); server.close();
console.log(fail ? `${fail} page(s) need fixing.` : `All layout checks pass (${pages.length} pages × ${VIEWS.length} sizes, touch screen).`);
process.exit(fail ? 1 : 0);
