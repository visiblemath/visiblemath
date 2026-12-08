// Checks the Lesson Plan page (/lesson-plan/, docs/GUIDELINES.md §10): autocomplete, 45-min default + 30/60/90 chips,
// pacing that always adds up, class/support chips, swappable step options that survive every chip change and a reload,
// checkboxes saved on this device + Reset checks, prefill from every tool (?tool=) and from a standard (?std=), the
// "Open in Lesson Plan" link in each tool's Teacher notes, #student / Projector Mode, and print.
// Usage (from the repo root):  npm i playwright   then   node tests/check-lesson-plan.mjs
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let chromium;
try { ({ chromium } = await import('playwright')); } catch (e) { console.error('Install Playwright first: npm i playwright'); process.exit(2); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0].split('#')[0]));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(d); });
}).listen(0);
const base = `http://localhost:${server.address().port}/`, LP = base + 'lesson-plan/';
const tools = [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/\{href:'(grade-\d\/[^']+?)(?:index\.html)?'/g)].map(m => m[1]);
const STD = JSON.parse(fs.readFileSync(path.join(ROOT, 'standards/az-math-6-8.json'), 'utf8')).standards;
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
let fail = 0;
const group = async (title, fn) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const pg = await ctx.newPage(), out = [];
  pg.on('pageerror', e => out.push('page error: ' + e.message));
  pg.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.text())) out.push('console: ' + m.text()); });
  try { await fn(pg, out, ctx); } catch (e) { out.push('crashed: ' + e.message.split('\n')[0]); }
  console.log((out.length ? '✗ ' : '✓ ') + title + (out.length ? '\n   ' + out.join('\n   ') : ''));
  if (out.length) fail++;
  await ctx.close();
};
const ready = pg => pg.waitForFunction(() => { const k = document.getElementById('lpkind').textContent; return !document.getElementById('plan').hidden && k && !/Loading/.test(k) && document.querySelectorAll('#lpflow > li').length; }, null, { timeout: 15000 });
const plan = pg => pg.evaluate(() => ({
  kind: document.getElementById('lpkind').textContent, title: document.getElementById('lptitle').textContent,
  mins: [...document.querySelectorAll('#lpflow .mins')].map(x => parseInt(x.textContent)),
  pace: [...document.querySelectorAll('#lppace span')].map(x => parseInt(x.textContent.match(/\d+$/)[0])),
  head: +document.getElementById('lpmin').textContent,
  picks: Object.fromEntries([...document.querySelectorAll('#lpflow select')].map(s => [s.dataset.st, s.value])),
  shown: Object.fromEntries([...document.querySelectorAll('#lpflow .lptxt')].map(s => [s.closest('li').dataset.st, s.textContent])),
  checked: [...document.querySelectorAll('#lpflow input:checked')].map(b => b.dataset.step),
  count: document.getElementById('flowCount').textContent, url: location.search
}));
const MINS = { launch: 3, explore: 5, discuss: 3, cfu: 3, practice: 5, ticket: 4 };
const pick = (pg, st, v) => pg.selectOption(`#o-${st}`, v);

// 1. autocomplete: quick picks on focus, 1–2 letters filter tools + standards fast, keyboard, free text
await group('autocomplete: quick picks, 2-letter search, standards, keyboard, custom topic', async (pg, out) => {
  await pg.goto(LP);
  await pg.waitForFunction(() => document.querySelectorAll('#quick [data-h]').length);
  if (await pg.locator('#quick [data-h]').count() !== tools.length) out.push(`empty state shows ${await pg.locator('#quick [data-h]').count()} quick picks, want ${tools.length}`);
  await pg.click('#lpq');
  const n0 = await pg.locator('#lplist [role=option]').count();
  if (n0 < tools.length) out.push(`focus on the empty box shows ${n0} quick picks (want every tool: ${tools.length})`);
  if (await pg.getAttribute('#lpq', 'aria-expanded') !== 'true') out.push('combobox aria-expanded not true when the list is open');
  await pg.keyboard.type('ra');
  const t0 = Date.now();
  await pg.waitForFunction(() => [...document.querySelectorAll('#lplist [role=option]')].some(o => /Agua fresca/.test(o.textContent)) && !/Quick picks/.test(document.getElementById('lplist').textContent));
  if (Date.now() - t0 > 600) out.push(`"ra" took ${Date.now() - t0} ms to filter (debounce should be ~120 ms)`);
  await pg.fill('#lpq', '7.ee');
  await pg.waitForFunction(() => /AZ 7\.EE\.B\.4/.test(document.getElementById('lplist').textContent));
  await pg.fill('#lpq', 'slope');
  await pg.waitForFunction(() => /Monsoon rain tank/.test(document.getElementById('lplist').textContent));
  await pg.fill('#lpq', 'probability');
  await pg.waitForFunction(() => /7\.SP\.C/.test(document.getElementById('lplist').textContent));
  // keyboard: ArrowDown + Enter picks the first option
  await pg.fill('#lpq', 'pecan'); await pg.waitForFunction(() => /Pecan balance/.test(document.getElementById('lplist').textContent));
  await pg.keyboard.press('ArrowDown');
  if (!(await pg.getAttribute('#lpq', 'aria-activedescendant'))) out.push('ArrowDown does not set aria-activedescendant');
  await pg.keyboard.press('Enter'); await ready(pg);
  let p = await plan(pg);
  if (!/Pecan balance/.test(p.title)) out.push(`ArrowDown + Enter picked "${p.title}"`);
  if (!/tool=grade-6\/equations\//.test(p.url)) out.push(`URL after picking a tool: ${p.url}`);
  // free text that matches nothing → template
  await pg.fill('#lpq', 'Spinner games at the Pima County Fair'); await pg.keyboard.press('Enter'); await ready(pg);
  p = await plan(pg);
  if (p.kind !== 'Custom topic' || p.title !== 'Spinner games at the Pima County Fair') out.push(`free text → "${p.kind}" / "${p.title}"`);
  if (p.mins.length !== 6) out.push(`custom topic has ${p.mins.length} steps (want 6)`);
  if (await pg.locator('#lpmc .mc').count() < 2) out.push('custom topic: fewer than 2 misconceptions');
  if (!/topic=/.test(p.url)) out.push('custom topic not kept in the URL');
});

// 2. pacing: 45 min by default; every length × class × ELL adds up and keeps each step long enough
await group('pacing: 45 default, 30/60/90 × Foundation/Standard/Challenge × ELL add up', async (pg, out) => {
  await pg.goto(LP + '?tool=grade-7/unit-rate/'); await ready(pg);
  let p = await plan(pg);
  if (p.head !== 45 || p.mins.reduce((a, b) => a + b, 0) !== 45) out.push(`default: head ${p.head}, steps add to ${p.mins.reduce((a, b) => a + b, 0)} (want 45)`);
  if (await pg.getAttribute('#dur [data-v="45"]', 'aria-pressed') !== 'true') out.push('45m chip not pressed on load');
  for (const d of [30, 45, 60, 90]) for (const lv of ['found', 'std', 'chal']) for (const ell of [false, true]) {
    await pg.click(`#dur [data-v="${d}"]`); await pg.click(`#lev [data-v="${lv}"]`);
    if ((await pg.getAttribute('#sup [data-v="ell"]', 'aria-pressed') === 'true') !== ell) await pg.click('#sup [data-v="ell"]');
    p = await plan(pg);
    const sum = p.mins.reduce((a, b) => a + b, 0), psum = p.pace.reduce((a, b) => a + b, 0), ids = Object.keys(MINS);
    if (sum !== d || psum !== d || p.head !== d) out.push(`${d} min ${lv}${ell ? ' ELL' : ''}: steps ${sum}, pace chips ${psum}, heading ${p.head}`);
    p.mins.forEach((m, i) => { if (m < MINS[ids[i]]) out.push(`${d} min ${lv}: ${ids[i]} is only ${m} min`); });
  }
});

// 3. teacher's step choices survive length + chip changes and a reload; Low-tech changes only the defaults
await group('step options: kept across 30–90 min, class, ELL, Low-tech and a reload', async (pg, out) => {
  await pg.goto(LP + '?tool=grade-6/ratios/'); await ready(pg);
  // iPhone Safari: a select that is rebuilt or gets focus() right after a pick opens its picker again (2026-12-08 bug)
  await pg.evaluate(() => { window.__selFocus = 0; const f = HTMLElement.prototype.focus; HTMLElement.prototype.focus = function (...a) { if (this.tagName === 'SELECT') window.__selFocus++; return f.apply(this, a); };
    document.querySelectorAll('#lpflow select').forEach(x => x.dataset.same = 1); });
  await pick(pg, 'launch', 'estimate');
  const iosSafe = await pg.evaluate(() => ({ same: document.querySelectorAll('#lpflow select[data-same]').length, focus: window.__selFocus,
    txt: document.querySelector('[data-st="launch"] .lptxt').textContent, d: document.querySelector('[data-st="launch"] .lpd').textContent, mine: !document.querySelector('[data-st="launch"] .mine').hidden }));
  if (iosSafe.same !== 6) out.push('picking an option rebuilt the selects (re-opens the picker on iPhone)');
  if (iosSafe.focus) out.push('picking an option calls focus() on a select (re-opens the picker on iPhone)');
  if (iosSafe.txt !== 'Estimate first' || !/too-low guess/.test(iosSafe.d) || !iosSafe.mine) out.push(`after a pick the step shows "${iosSafe.txt}" / "${iosSafe.d.slice(0, 30)}", your choice ${iosSafe.mine}`);
  if (!/steps=launch\.estimate/.test(await pg.evaluate(() => location.search))) out.push('a pick is not saved in the URL');
  await pick(pg, 'explore', 'stations'); await pick(pg, 'discuss', 'mistake'); await pick(pg, 'practice', 'game');
  const want = { explore: 'stations', discuss: 'mistake', practice: 'game' };
  const check = async (when) => { const p = await plan(pg); for (const [k, v] of Object.entries(want)) if (p.picks[k] !== v) out.push(`${when}: ${k} became "${p.picks[k]}" (teacher chose "${v}")`);
    for (const k of Object.keys(p.picks)) { const sel = await pg.$eval(`#o-${k}`, s => s.selectedOptions[0].textContent); if (p.shown[k] !== sel) out.push(`${when}: ${k} shows "${p.shown[k]}" but the select has "${sel}"`); } };
  for (const d of [30, 60, 90, 45]) { await pg.click(`#dur [data-v="${d}"]`); await check(`${d}m`); }
  await pg.click('#lev [data-v="chal"]'); await check('Challenge');
  await pg.click('#sup [data-v="ell"]'); await check('ELL on');
  await pg.click('#sup [data-v="low"]'); await check('Low-tech on');
  let p = await plan(pg);
  if (p.picks.cfu !== 'boards' || p.picks.ticket !== 'print') out.push(`Low-tech defaults: cfu ${p.picks.cfu}, ticket ${p.picks.ticket} (want boards, print)`);
  if (!(await pg.locator('[data-st="practice"] .lpwarn').count())) out.push('Low-tech + a device step chosen by the teacher: no "needs devices" note');
  await pg.reload(); await ready(pg); await check('after reload');
  p = await plan(pg);
  if (!/min=45/.test(p.url) && !/class=chal/.test(p.url)) out.push(`URL lost the chips: ${p.url}`);
  if (await pg.getAttribute('#sup [data-v="low"]', 'aria-pressed') !== 'true') out.push('Low-tech chip lost after reload');
});

// 4. checkboxes: saved on this device, kept across chip changes and reload, Reset checks clears
await group('progress checks: save, survive changes + reload, Reset checks', async (pg, out) => {
  await pg.goto(LP + '?tool=grade-8/systems-of-equations/'); await ready(pg);
  await pg.check('[data-st="launch"] input'); await pg.check('[data-st="cfu"] input');
  let p = await plan(pg);
  if (p.count !== '2 of 6 steps done') out.push(`count "${p.count}"`);
  await pg.click('#dur [data-v="60"]'); await pg.click('#sup [data-v="ell"]');
  p = await plan(pg); if (p.checked.join() !== 'launch,cfu') out.push(`after chip changes checks = ${p.checked}`);
  await pg.reload(); await ready(pg);
  p = await plan(pg); if (p.checked.join() !== 'launch,cfu') out.push(`after reload checks = ${p.checked}`);
  if (!(await pg.locator('[data-st="launch"].done').count())) out.push('a checked step does not fold (.done)');
  await pg.click('#flowReset');
  p = await plan(pg); if (p.checked.length || p.count !== '0 of 6 steps done') out.push(`Reset checks left ${p.checked}`);
  const ls = await pg.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('vm-lp:')));
  if (!ls.length) out.push('checks not stored in localStorage (vm-lp:…)');
  if (!/this device only/.test(await pg.textContent('.lpnote'))) out.push('no note that checks stay on this device');
});

// 5. every tool: ?tool= prefill reads its Teacher notes (target, vocab, misconceptions, Check for understanding, Form Code)
for (const t of tools) await group(`prefill from ${t}: target, vocab, misconceptions, 3-way check, Form Code, link back`, async (pg, out) => {
  await pg.goto(base + t + 'index.html');
  await pg.waitForSelector('#vm-lp');
  const href = await pg.getAttribute('#vm-lp', 'href'), mcN = await pg.locator('.miscon .mc').count(), code = (await pg.textContent('.formcode')).match(/[A-Z]{2}/)[0];
  if (href !== `../../lesson-plan/?tool=${t}`) out.push(`"Open in Lesson Plan" href ${href}`);
  await pg.click('#vm-lp'); await ready(pg);
  const p = await plan(pg);
  if (!/^VisibleMath tool · Grade \d$/.test(p.kind)) out.push(`kind "${p.kind}"`);
  if (p.mins.reduce((a, b) => a + b, 0) !== 45) out.push('not 45 min');
  const r = await pg.evaluate(() => ({ target: document.querySelector('#lpgoal p[lang=en]')?.textContent || '', kv: document.querySelectorAll('#lpvocab li').length,
    mc: document.querySelectorAll('#lpmc .mc').length, demo: [...document.querySelectorAll('#lpmc dd')].filter(d => d.previousElementSibling.textContent === 'Show it').length,
    cfu3: document.querySelectorAll('[data-st="cfu"] .cfu3 li').length, std: document.querySelector('#lpstd q') ? 1 : 0, mat: document.getElementById('lpmat').textContent,
    launch: document.querySelector('[data-st="launch"] .lpd').textContent.trim() }));
  if (!/^I can /.test(r.target)) out.push(`learning target "${r.target}"`);
  if (r.kv < 4) out.push(`${r.kv} vocabulary words`);
  if (r.mc !== mcN || r.demo !== mcN) out.push(`${r.mc} misconceptions / ${r.demo} demo actions (tool has ${mcN})`);
  if (r.cfu3 !== 3) out.push(`Check for understanding shows ${r.cfu3} ways (want 3)`);
  if (!r.std) out.push('official standard text missing');
  if (!r.mat.includes(code + '-')) out.push(`Form Code ${code} not in Materials`);
  if (r.launch.length < 40) out.push('launch text missing');
  await pg.click('#sup [data-v="ell"]');
  const es = await pg.evaluate(() => ({ t: document.querySelector('#lpgoal p[lang=es]')?.textContent || '', v: document.querySelectorAll('#lpvocab .vl [lang=es]').length }));
  if (!es.t || es.v < 4) out.push(`ELL: Spanish target "${es.t.slice(0, 20)}", ${es.v} Spanish words`);
});

// 6. a standard with no tool, and an unknown ?tool
await group('prefill from a standard (?std=6.NS.B.3) and a bad ?tool (a standard with no tool yet)', async (pg, out) => {
  const s = STD.find(x => x.code === '6.NS.B.3');
  await pg.goto(LP + '?std=6.NS.B.3'); await ready(pg);
  const p = await plan(pg);
  if (!/Arizona standard · Grade 6/.test(p.kind)) out.push(`kind "${p.kind}"`);
  if (!(await pg.textContent('#lpstd')).includes(s.text.slice(0, 60))) out.push('official text from standards/az-math-6-8.json not shown');
  if (!(await pg.locator('#lpt').count())) out.push('learning target is not editable for a standard without a tool');
  await pg.goto(LP + '?tool=grade-9/nothing/');
  await pg.waitForSelector('#quick [data-h]');
  if (!(await pg.isVisible('#lpempty'))) out.push('bad ?tool: empty state (quick picks) not shown');
});

// 7. modes + print
await group('#student (goal + agenda only), Projector Mode (agenda, big), print (plan only, ≤ 3 pages)', async (pg, out) => {
  const vis = s => pg.evaluate(q => [...document.querySelectorAll(q)].some(e => e.offsetParent !== null), s);
  await pg.goto(LP + '?tool=grade-6/ratios/#student'); await ready(pg);
  for (const [s, want] of [['.lpset', 0], ['#lpmc', 0], ['.lpd', 0], ['#lpflow input', 0], ['#lpgoal', 1], ['#lpflow .chk', 1], ['#lpact', 0], ['.lpstu', 1]])
    if (await vis(s) !== !!want) out.push(`#student: ${s} ${want ? 'hidden' : 'visible'}`);
  await pg.goto(LP + '?tool=grade-6/ratios/#projector'); await pg.reload(); await ready(pg);
  for (const [s, want] of [['.lpset', 0], ['#lpmc', 0], ['.lpd', 0], ['#lpflow input', 1], ['#lpgoal', 1], ['.bar nav', 0]])
    if (await vis(s) !== !!want) out.push(`Projector: ${s} ${want ? 'hidden' : 'visible'}`);
  await pg.keyboard.press('Escape');
  if (await pg.evaluate(() => document.body.dataset.mode) !== 'teacher') out.push('Esc does not leave Projector Mode');
  await pg.evaluate(() => { window.print = () => {}; });
  await pg.click('#lpprint');
  await pg.emulateMedia({ media: 'print' });
  for (const [s, want] of [['.lpset', 0], ['.bar', 0], ['#lptitle', 1], ['#lpmc .mc', 1], ['[data-st="explore"] .lpd', 1], ['[data-st="explore"] .lptxt', 1]])
    if (await vis(s) !== !!want) out.push(`print: ${s} ${want ? 'missing' : 'printed'}`);
  const pdf = await pg.pdf({ format: 'Letter' }), pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  if (pages < 1 || pages > 3) out.push(`print: ${pages} pages (want 1–3)`);
});

await browser.close(); server.close();
console.log(fail ? `${fail} check group(s) need fixing.` : `All Lesson Plan checks pass (${tools.length} tools).`);
process.exit(fail ? 1 : 0);
