// Game setup checks (/game): search by standard + keyword, grade filter, clear/reset, selection kept while filtering,
// selection summary, last selection (localStorage only), phone layout.   npm i playwright · node tests/check-setup.mjs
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

await page.goto(base + 'game/');
await page.waitForSelector('#picks .pick');
const total = await page.$$eval('#picks .pick', b => b.length);
const shown = () => page.$$eval('#picks .pick:not([hidden])', b => b.map(x => x.dataset.h.split('/')[1]));
const search = async q => { await page.fill('#fq', q); return shown(); };

// search by standard code (exact, cluster, prefix) and by concept word
let r = await search('6.RP.A.3'); ok(r.join() === 'ratios', 'standard code 6.RP.A.3 → ' + r);
r = await search('7.NS'); ok(r.join() === 'rational-numbers', 'cluster 7.NS → ' + r);
r = await search('8.g.b'); ok(r.join() === 'pythagorean', 'lower-case 8.g.b → ' + r);
r = await search('slope'); ok(r.join() === 'linear-functions', 'keyword slope → ' + r);
r = await search('proportional'); ok(r.includes('unit-rate'), 'keyword proportional → ' + r);
r = await search('integer'); ok(r.includes('sea-level') && r.includes('rational-numbers') && r.length === 2, 'keyword integer → ' + r);
r = await search('pythag'); ok(r.join() === 'pythagorean', 'prefix pythag → ' + r);
r = await search('equation grade 6'); ok(r.join() === 'equations', 'two words AND + grade: "equation grade 6" → ' + r);
r = await search('Agua'); ok(r.join() === 'ratios', 'title word Agua → ' + r);

// clear button + Esc
ok(await page.isVisible('#fclear'), 'clear button appears while typing');
await page.click('#fclear');
ok((await shown()).length === total && (await page.inputValue('#fq')) === '' && await page.evaluate(() => document.activeElement.id === 'fq'), 'clear (×) resets the list and keeps focus in the box');
await page.fill('#fq', 'ratio'); await page.press('#fq', 'Escape');
ok((await shown()).length === total, 'Esc clears the search');

// grade filter + empty state + reset
await page.click('#fgrade [data-v="7"]');
r = await shown(); ok(r.length === 2 && r.every(h => ['unit-rate', 'rational-numbers'].includes(h)), 'Grade 7 filter → ' + r);
ok(await page.$$eval('#picks .pgrp:not([hidden])', g => g.map(x => x.dataset.g).join()) === '7', 'other grade headings hide');
await page.fill('#fq', 'pythagorean');
ok(await page.isVisible('#fempty') && (await shown()).length === 0, 'Grade 7 + pythagorean → empty state with Reset filters');
await page.click('#freset');
ok((await shown()).length === total && (await page.inputValue('#fq')) === '' && await page.getAttribute('#fgrade [data-v="0"]', 'aria-pressed') === 'true', 'Reset filters → all tools, grade All');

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
ok(await page.isEnabled('#open'), 'Open game enabled');

// last selection: saved when a game opens, offered back after reload (this browser only)
for (const b of await page.$$('.pick[aria-pressed="true"]')) await b.click();
await page.click('.pick[data-h^="grade-7/unit-rate"]'); await page.click('.pick[data-h^="grade-8/pythagorean"]');
await page.click('#open');
await page.waitForTimeout(300);
const stored = await page.evaluate(() => localStorage.getItem('vm-game-last'));
ok(stored && JSON.parse(stored).tools.length === 2 && !/name|pin|student/i.test(stored), 'last selection stored locally (tool links only): ' + stored);
await page.goto(base + 'game/'); await page.waitForSelector('#picks .pick');
ok(await page.isVisible('#flast') && /Use last selection \(2\)/.test(await page.innerText('#flast')), 'after reload: "Use last selection (2)" shows');
await page.click('#flast');
const back = await page.$$eval('.pick[aria-pressed="true"]', b => b.map(x => x.dataset.h.split('/')[1]).sort().join());
ok(back === 'pythagorean,unit-rate' && /2 tools chosen/.test(await page.innerText('#chosenN')), 'one tap restores it: ' + back);

// accessibility basics
ok(await page.$eval('#fq', i => !!document.querySelector(`label[for="${i.id}"]`)) && await page.getAttribute('#fclear', 'aria-label') === 'Clear search' && await page.getAttribute('#fcount', 'aria-live') === 'polite', 'search has a label, clear has aria-label, result count is announced');
await page.keyboard.press('/'); ok(await page.evaluate(() => document.activeElement.id === 'fq'), '"/" jumps to the search box');

// phone: no horizontal overflow, launch bar stays on screen while scrolling the list
const phone = await ctx.newPage(); await phone.setViewportSize({ width: 360, height: 700 });
await phone.goto(base + 'game/'); await phone.waitForSelector('#picks .pick');
await phone.click('.pick');
ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '360 px: no horizontal overflow');
await phone.evaluate(() => document.querySelector('#picks .pick').scrollIntoView());
const lb = await phone.$eval('#launch', e => { const r = e.getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.top < innerHeight; });
ok(lb, '360 px: Open game bar stays in view while choosing tools');
if (process.env.SHOTS) { fs.mkdirSync(path.join(ROOT, 'tests/out'), { recursive: true }); await phone.fill('#fq', '7.'); await phone.screenshot({ path: path.join(ROOT, 'tests/out/setup-360.png') }); }

ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await browser.close(); server.close();
console.log(fail ? `${fail} check(s) failed.` : 'Setup checks pass.');
process.exit(fail ? 1 : 0);
