// Prints sample questions for a careful AI / human review (docs/GUIDELINES.md "Sample audit").
// Every template is covered: questions are grouped by their text with the numbers blanked out,
// and N samples of each group are printed (default 1) for gen levels 1–3 and for the exit ticket.
// Usage:  node tests/sample-questions.mjs [tool-path-part] [N]     e.g.  node tests/sample-questions.mjs pythagorean 2
// Output: tests/out/samples-<tool>.md   (git-ignored). Needs Playwright (npm i playwright) or CHROME_PATH.
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
let chromium;
try { ({ chromium } = await import('playwright')); } catch (e) { console.error('Install Playwright first: npm i playwright'); process.exit(2); }
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [only = '', N = '1'] = process.argv.slice(2);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); res.end(d); });
}).listen(0);
const base = `http://localhost:${server.address().port}/`;
const tools = [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/\{href:'(grade-\d\/[^']+)'/g)].map(m => m[1]).filter(t => t.includes(only));
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
fs.mkdirSync(path.join(ROOT, 'tests/out'), { recursive: true });
for (const t of tools) {
  const page = await browser.newPage();
  await page.goto(base + t + '#student'); await page.waitForFunction(() => window.VM && VM.tools.length);
  const md = await page.evaluate(n => {
    const g = VM.tools[0], key = s => s.replace(/−?\$?\d[\d,.]*/g, '#').replace(/\b(Stand [AB]|[A-Z][a-z]+ (Park|Avenue|Canyon))\b/g, '@'), L = [];
    const strip = h => (h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
    L.push(`# Sample audit — ${g.title} (${g.std.join(', ')})`, '', 'Check each item: is the answer right? does each wrong answer really come from its "why"? are steps and smart ways correct math with these numbers? simple English?', '');
    for (let lv = 1; lv <= 3; lv++) {
      const seen = {};
      for (let i = 0; i < 400; i++) { const it = g.gen(lv), k = key(it.q); (seen[k] = seen[k] || []).length < n && seen[k].push(it); }
      L.push(`## gen level ${lv} — ${Object.keys(seen).length} templates`, '');
      Object.values(seen).flat().forEach((it, i) => {
        L.push(`### L${lv}.${i + 1} ${it.q}`, it.fig ? `- fig: ${strip(it.fig)}` : '', `- answer: **${it.a}** ${it.unit}`);
        it.wrong.forEach((w, j) => L.push(`- wrong ${w} — ${(it.why || [])[j] || '(no why)'}`));
        L.push(`- hint: ${it.hint}`, `- steps: ${(it.steps || []).join(' | ')}`, ...(it.tips || []).map(t => `- tip: ${t}`), '');
      });
    }
    const seen = {};
    for (let i = 0; i < 300; i++) for (const q of g.ticket()) { const k = key(q.q); (seen[k] = seen[k] || []).length < n && seen[k].push(q); }
    L.push(`## exit ticket — ${Object.keys(seen).length} templates`, '');
    Object.values(seen).flat().forEach((q, i) => {
      L.push(`### T${i + 1} ${q.q}`, q.fig ? `- fig: ${strip(q.fig)}` : '');
      q.opts.forEach((o, j) => L.push(`- ${j === q.ans ? '✓' : '✗'} ${o}${j === q.ans ? '' : ' — ' + ((q.why || [])[j] || '(no why)')}`));
      L.push(`- hint: ${q.hint}`, ...(q.tips || []).map(t => `- tip: ${t}`), '');
    });
    return L.filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
  }, +N);
  const out = path.join(ROOT, 'tests/out', 'samples-' + t.split('/')[1] + '.md');
  fs.writeFileSync(out, md); console.log('wrote', path.relative(ROOT, out), md.split('\n').length, 'lines');
  await page.close();
}
await browser.close(); server.close();
