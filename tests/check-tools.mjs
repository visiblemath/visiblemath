// Checks every tool listed on the homepage against docs/GUIDELINES.md.
// Usage (from the repo root):  npm i playwright   then   node tests/check-tools.mjs
// Optional: CHROME_PATH=/path/to/chrome node tests/check-tools.mjs
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
let chromium;
try { ({ chromium } = await import('playwright')); } catch (e) { console.error('Install Playwright first: npm i playwright'); process.exit(2); }

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0].split('#')[0]));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(d); });
}).listen(0);
const base = `http://localhost:${server.address().port}/`;

const home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const tools = [...home.matchAll(/\{href:'(grade-\d\/[^']+)'/g)].map(m => m[1]);
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
let fail = 0;
for (const t of tools) {
  const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) errs.push(`${r.status()} ${r.url().replace(base, '/')}`); });
  await page.goto(base + t + '#student');
  try { await page.waitForFunction(() => window.VM && VM.tools.length, null, { timeout: 8000 }); } catch (e) { errs.push('VM.register missing'); }
  const r = errs.length ? {} : await page.evaluate(() => {
    const g = VM.tools[0], out = [], bad = (s, x) => { if (out.length < 6) out.push(s + ': ' + String(x).slice(0, 60)); };
    const nan = a => /NaN|undefined|Infinity|\[object/.test(a.join(' '));
    for (let lv = 1; lv <= 3; lv++) for (let i = 0; i < 150; i++) {
      const it = g.gen(lv);
      if (!it || !Number.isFinite(it.a)) { bad('gen a', it && it.q); continue; }
      if (!Array.isArray(it.wrong) || it.wrong.length !== 3 || new Set([it.a, ...it.wrong]).size !== 4) bad('gen wrong', it.q);
      if (!Array.isArray(it.why) || it.why.length !== 3 || !it.why.every(Boolean)) bad('gen why', it.q);
      if (!Array.isArray(it.tips) || !it.tips.length) bad('gen tips', it.q);
      if (!it.steps || !it.steps.length) bad('gen steps', it.q);
      if (!it.hint || it.hint[0] !== it.hint[0].toLowerCase()) bad('gen hint lowercase', it.hint);
      if (nan([it.q, ...(it.steps || []), ...(it.why || []), ...(it.tips || [])])) bad('gen NaN/undefined', it.q);
    }
    const seen = new Set();
    for (let i = 0; i < 200; i++) for (const q of g.ticket()) {
      seen.add(q.q.replace(/[\d.,$−-]+/g, '#'));
      if (q.ans < 0 || q.ans >= q.opts.length || new Set(q.opts).size !== q.opts.length) bad('ticket opts', q.q);
      if (!Array.isArray(q.why) || q.why.length !== q.opts.length || q.why.some((w, j) => j !== q.ans && !w)) bad('ticket why', q.q);
      if (!Array.isArray(q.tips) || !q.tips.length) bad('ticket tips', q.q);
      if (q.optFigs && q.optFigs.length !== q.opts.length) bad('ticket optFigs', q.q);
      if (nan([q.q, ...q.opts, ...(q.why || []), ...(q.tips || [])])) bad('ticket NaN/undefined', q.q);
    }
    if (seen.size < 6) bad('ticket types', seen.size + ' kinds seen (need ≥ 6)');
    if (document.documentElement.scrollWidth > innerWidth + 1) bad('360px', 'page scrolls sideways');
    return { out };
  });
  const problems = [...errs, ...(r.out || [])];
  console.log((problems.length ? '✗ ' : '✓ ') + t + (problems.length ? '\n   ' + problems.join('\n   ') : ''));
  if (problems.length) fail++;
  await page.close();
}
await browser.close(); server.close();
console.log(fail ? `${fail} tool(s) need fixing.` : `All ${tools.length} tools pass.`);
process.exit(fail ? 1 : 0);
