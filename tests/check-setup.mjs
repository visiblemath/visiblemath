// Game setup checks (/host): search by standard (substring: ns → 6.NS + 7.NS) + keyword + many words, grade + topic chips,
// clear/reset, Select/Clear shown, re-teach prompt from recent games, selection kept while filtering, selection summary, last selection (localStorage only), phone layout.   npm i playwright · node tests/check-setup.mjs
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = await import('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(d); });
}).listen(0);
const base = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message));
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
await page.route('**/live/new', r => r.fulfill({ status: 503, body: 'test' }));         // never open a real game
await page.route('**/grade-*/**', r => r.request().resourceType() === 'document' && r.request().frame() !== page.mainFrame() ? r.fulfill({ status: 404, body: '' }) : r.continue());

await page.goto(base + 'host/');
await page.waitForSelector('#picks .pick');
const total = await page.$$eval('#picks .pick', b => b.length);
const shown = () => page.$$eval('#picks .pick:not([hidden])', b => b.map(x => x.dataset.h.split('/')[1]));
const search = async q => { await page.fill('#fq', q); return shown(); };

// search by standard code (exact, cluster, prefix) and by concept word
let r = await search('6.RP.A.3'); ok(r.sort().join() === 'percents,ratios', 'standard code 6.RP.A.3 → ' + r);
r = await search('7.NS'); ok(r.join() === 'rational-numbers', 'cluster 7.NS → ' + r);
r = await search('8.g.b'); ok(r.join() === 'pythagorean', 'lower-case 8.g.b → ' + r);
r = await search('slope'); ok(r.join() === 'linear-functions', 'keyword slope → ' + r);
r = await search('proportional'); ok(r.includes('unit-rate'), 'keyword proportional → ' + r);
r = await search('integer'); ok(r.includes('sea-level') && r.includes('rational-numbers') && r.length === 2, 'keyword integer → ' + r);
r = await search('pythag'); ok(r.join() === 'pythagorean', 'prefix pythag → ' + r);
r = await search('equation grade 6'); ok(r.join() === 'equations', 'two words AND + grade: "equation grade 6" → ' + r);
r = await search('Agua'); ok(r.join() === 'ratios', 'title word Agua → ' + r);

// substring standard codes: a domain finds every grade, with or without "AZ"
const NS = ['fraction-division', 'rational-numbers', 'sea-level'];
for (const q of ['ns', 'NS', 'AZ NS', 'ns.c', '.ns']) { r = await search(q); ok(r.sort().join() === (q === 'ns.c' ? 'sea-level' : NS.join()), `"${q}" → ` + r); }
r = await search('rp'); ok(r.sort().join() === 'percents,ratios,unit-rate', 'rp → 6.RP + 7.RP: ' + r);
r = await search('6 ns'); ok(r.sort().join() === 'fraction-division,sea-level', 'two tokens "6 ns" → ' + r);
r = await search('7 ns'); ok(r.join() === 'rational-numbers', 'two tokens "7 ns" → ' + r);
r = await search('7.EE'); ok(r.includes('two-step-equations') && !r.includes('equations'), 'standard 7.EE → ' + r);
r = await search('equation'); ok(r.includes('two-step-equations') && r.includes('equations'), 'keyword equation → ' + r);
r = await search('work backward'); ok(r.join() === 'two-step-equations', 'two words "work backward" → ' + r);
r = await search('ratio table'); ok(r.join() === 'ratios', 'two words "ratio table" → ' + r);
r = await search('sea level'); ok(r.join() === 'sea-level', 'context "sea level" → ' + r);
for (const [q, want] of [['taco', 'ratios'], ['thermometer', 'rational-numbers'], ['rational', 'rational-numbers'], ['pythagorean', 'pythagorean']]) { r = await search(q); ok(r.includes(want), `context word ${q} → ` + r); }
r = await search('rate'); ok(r.includes('unit-rate') && r.includes('ratios'), 'rate → ' + r);
r = await search('ns slope'); ok(r.length === 0 && await page.isVisible('#fempty'), 'all tokens must match: "ns slope" → none');

// clear button + Esc
ok(await page.isVisible('#fclear'), 'clear button appears while typing');
await page.click('#fclear');
ok((await shown()).length === total && (await page.inputValue('#fq')) === '' && await page.evaluate(() => document.activeElement.id === 'fq'), 'clear (×) resets the list and keeps focus in the box');
await page.fill('#fq', 'ratio'); await page.press('#fq', 'Escape');
ok((await shown()).length === total, 'Esc clears the search');

// grade filter + empty state + reset
await page.click('#fgrade [data-v="7"]');
r = await shown(); ok(r.length === 4 && r.every(h => ['unit-rate', 'rational-numbers', 'two-step-equations', 'two-step-inequalities'].includes(h)), 'Grade 7 filter → ' + r);
ok(await page.$$eval('#picks .pgrp:not([hidden])', g => g.map(x => x.dataset.g).join()) === '7', 'other grade headings hide');
await page.fill('#fq', 'pythagorean');
ok(await page.isVisible('#fempty') && (await shown()).length === 0, 'Grade 7 + pythagorean → empty state with Reset filters');
await page.click('#freset');
ok((await shown()).length === total && (await page.inputValue('#fq')) === '' && await page.getAttribute('#fgrade [data-v="0"]', 'aria-pressed') === 'true', 'Reset filters → all tools, grade All');

// topic chips (one tap, no typing) combine with grade + search; tap again turns off
ok(await page.$$eval('#fdom button', b => b.map(x => x.dataset.v).join()) === 'RP,NS,EE,G,F', 'topic chips from the catalog: RP NS EE G F');
await page.click('#fdom [data-v="NS"]'); r = await shown(); ok(r.sort().join() === NS.join(), 'chip NS → ' + r);
await page.click('#fgrade [data-v="7"]'); r = await shown(); ok(r.join() === 'rational-numbers', 'chip NS + Grade 7 → ' + r);
await page.click('#fgrade [data-v="0"]'); await page.click('#fdom [data-v="NS"]');
ok((await shown()).length === total && await page.getAttribute('#fdom [data-v="NS"]', 'aria-pressed') === 'false', 'tap NS again → off');

// Select shown / Clear shown keep tools chosen from other searches
await search('slope'); await page.click('.pick[data-h^="grade-8/linear-functions"]');
await search('ns');
ok(await page.isVisible('#fselall') && /Select shown \(3\)/.test(await page.innerText('#fselall')), 'Select shown (3) appears while filtered');
await page.click('#fselall');
let ch = await page.$$eval('.pick[aria-pressed="true"]', b => b.map(x => x.dataset.h.split('/')[1]).sort().join());
ok(ch === 'fraction-division,linear-functions,rational-numbers,sea-level' && /4 tools chosen/.test(await page.innerText('#chosenN')), 'Select shown adds every NS unit, keeps slope: ' + ch);
ok(await page.isDisabled('#fselall'), 'Select shown disabled when all shown are chosen');
await page.click('#fclrall');
ch = await page.$$eval('.pick[aria-pressed="true"]', b => b.map(x => x.dataset.h.split('/')[1]).join());
ok(ch === 'linear-functions', 'Clear shown removes only the shown ones: ' + ch);
await page.click('#fclear'); await page.click('#fdom [data-v="RP"]'); await page.click('#fselall'); await page.click('#freset2');
ch = await page.$$eval('.pick[aria-pressed="true"]', b => b.map(x => x.dataset.h.split('/')[1]).sort().join());
ok((await shown()).length === total && ch === 'linear-functions,percents,ratios,unit-rate' && !(await page.isVisible('#fbulk')), 'Reset filters (bar) → full list, selection kept, helpers hide: ' + ch);
await page.click('#fdom [data-v="RP"]'); await page.fill('#fq', 'xyz'); await page.click('#freset');
ch = await page.$$eval('.pick[aria-pressed="true"]', b => b.map(x => x.dataset.h.split('/')[1]).sort().join());
ok(ch === 'linear-functions,percents,ratios,unit-rate' && await page.getAttribute('#fdom [data-v="RP"]', 'aria-pressed') === 'false', 'Reset filters (empty state) clears chip + search, keeps selection: ' + ch);
for (const b of await page.$$('.pick[aria-pressed="true"]')) await b.click();

// selection kept while filtering + live summary
await search('ratio'); await page.click('.pick[data-h^="grade-6/ratios"]');
await search('slope'); await page.click('.pick[data-h^="grade-8/linear-functions"]');
await page.click('#fclear');
const pressed = await page.$$eval('.pick[aria-pressed="true"]', b => b.map(x => x.dataset.h.split('/')[1]).sort().join());
ok(pressed === 'linear-functions,ratios', 'selection survives search + clear: ' + pressed);
let sum = await page.innerText('.lsum');
ok(/2 tools chosen/.test(sum) && /10 questions \(≈ 5 per tool\)/.test(sum) && /about \d+ min/.test(sum), 'summary: ' + sum.replace(/\n/g, ' | '));
await page.click('#oN [data-v="20"]'); await page.click('#oTimer [data-v="90"]');
ok(/Long for a quick class activity/.test(await page.innerText('#chosenWarn')), '20 questions × 90 s → "long" warning');
await page.click('#oN [data-v="5"]');
for (const b of await page.$$('.pick[aria-pressed="false"]')) await b.click();
ok(/More tools than questions/.test(await page.innerText('#chosenWarn')), `${total} tools with 5 questions → "more tools than questions" warning`);
ok(await page.isEnabled('#open'), 'Open session enabled');

// last selection: saved when a game opens, offered back after reload (this browser only)
for (const b of await page.$$('.pick[aria-pressed="true"]')) await b.click();
await page.click('.pick[data-h^="grade-7/unit-rate"]'); await page.click('.pick[data-h^="grade-8/pythagorean"]');
await page.click('#open');
await page.waitForTimeout(300);
const stored = await page.evaluate(() => localStorage.getItem('vm-game-last'));
ok(stored && JSON.parse(stored).tools.length === 2 && !/name|pin|student/i.test(stored), 'last selection stored locally (tool links only): ' + stored);
await page.goto(base + 'host/'); await page.waitForSelector('#picks .pick');
ok(await page.isVisible('#flast') && /Use last selection \(2\)/.test(await page.innerText('#flast')), 'after reload: "Use last selection (2)" shows');
await page.click('#flast');
const back = await page.$$eval('.pick[aria-pressed="true"]', b => b.map(x => x.dataset.h.split('/')[1]).sort().join());
ok(back === 'pythagorean,unit-rate' && /2 tools chosen/.test(await page.innerText('#chosenN')), 'one tap restores it: ' + back);

// re-teach prompt: recent low-accuracy tools (class totals only, this browser), one tap to add, × hides until a new game
await page.evaluate(() => localStorage.setItem('vm-game-recent', JSON.stringify({ games: [
  { at: Date.now() - 864e5, tools: [{ h: 'grade-6/sea-level/', right: 4, given: 10 }, { h: 'grade-6/ratios/', right: 9, given: 10 }, { h: 'grade-7/unit-rate/', right: 1, given: 2 }] },
  { at: Date.now() - 30 * 864e5, tools: [{ h: 'grade-8/pythagorean/', right: 0, given: 20 }] }] })));
await page.reload(); await page.waitForSelector('#picks .pick');
const rt = await page.innerText('#frecent').catch(() => '');
ok(await page.isVisible('#frecent') && /6\.NS/.test(rt) && /40% correct/.test(rt) && !/Agua|Pythag|Unit Rate/i.test(rt), 're-teach prompt: only sea level (40%); ratios 90%, unit-rate < 4 answers, pythagorean too old: ' + rt.replace(/\n/g, ' | '));
await page.click('#frecentGo');
ok((await page.$$eval('.pick[aria-pressed="true"]', b => b.map(x => x.dataset.h.split('/')[1]))).includes('sea-level'), 'one tap adds the weak tool');
await page.click('#frecentX'); await page.reload(); await page.waitForSelector('#picks .pick');
ok(!(await page.isVisible('#frecent')), '× hides the prompt until a newer game');
ok(!/name|pin|student/i.test(await page.evaluate(() => localStorage.getItem('vm-game-recent'))), 'recent data has no names or PIN');

// accessibility basics
ok(await page.$eval('#fq', i => !!document.querySelector(`label[for="${i.id}"]`)) && await page.getAttribute('#fclear', 'aria-label') === 'Clear search' && await page.getAttribute('#fcount', 'aria-live') === 'polite', 'search has a label, clear has aria-label, result count is announced');
await page.keyboard.press('/'); ok(await page.evaluate(() => document.activeElement.id === 'fq'), '"/" jumps to the search box');

// phone: no horizontal overflow, launch bar stays on screen while scrolling the list
const phone = await ctx.newPage(); await phone.setViewportSize({ width: 360, height: 700 });
await phone.goto(base + 'host/'); await phone.waitForSelector('#picks .pick');
await phone.click('.pick');
ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '360 px: no horizontal overflow');
await phone.click('#fdom [data-v="NS"]');
const clip = await phone.$$eval('#fdom button, #fgrade button, #fbulk button, #fclear, #fq', els => els.filter(e => e.offsetParent).filter(e => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || e.scrollWidth > e.clientWidth + 1; }).map(e => e.id || e.textContent));
ok(!clip.length && await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '360 px with chip + helpers: nothing clipped' + (clip.length ? ': ' + clip : ''));
await phone.click('#freset2');
await phone.evaluate(() => document.querySelector('#picks .pick').scrollIntoView());
const lb = await phone.$eval('#launch', e => { const r = e.getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.top < innerHeight; });
ok(lb, '360 px: Open session bar stays in view while choosing tools');
if (process.env.SHOTS) { fs.mkdirSync(path.join(ROOT, 'tests/out'), { recursive: true }); await phone.fill('#fq', '7.'); await phone.screenshot({ path: path.join(ROOT, 'tests/out/setup-360.png') }); }

ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await browser.close(); server.close();
console.log(fail ? `${fail} check(s) failed.` : 'Setup checks pass.');
process.exit(fail ? 1 : 0);
