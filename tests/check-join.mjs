// VisibleMath Live — student phone test cases (join/index.html) against a MOCK server, at 360 px.
// Join by link/QR, name errors, waiting room, multiple choice + typed answers, double taps, unsafe text and
// pictures, result + why, reload/reconnect keeps the seat, removed by the teacher, final feedback.
// Usage: npm i playwright   then   node tests/check-join.mjs
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = await import('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0].split('#')[0]));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(d); });
}).listen(0);
const base = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
const errs = []; page.on('pageerror', e => errs.push(e.message));
let fail = 0; const ok = (c, msg) => { console.log((c ? '✓ ' : '✗ ') + msg); if (!c) fail++; };
const vis = id => page.$eval('#' + id, e => !e.hidden && !!e.offsetParent).catch(() => false);

// ---- mock server ----
const checks = []; let sock = null; const got = []; let taken = new Set(['Taken']);
await page.route('**/live/check/**', r => {
  const u = new URL(r.request().url()); checks.push(u.search);
  const pin = u.pathname.split('/').pop();
  r.fulfill({ json: { ok: pin === '123456', name: taken.has(u.searchParams.get('name')) && !u.searchParams.get('pid') ? 'taken' : '' } });
});
await page.routeWebSocket(/\/live\/ws\//, ws => {
  sock = ws;
  ws.onMessage(raw => {
    const m = JSON.parse(raw); got.push(m);
    if (m.t === 'hello') taken.add(m.name);   // like the server: a joined name is taken, except for its own seat (pid)
    if (m.t === 'hello') ws.send(JSON.stringify({ t: 'welcome', pid: m.pid || 'p1', name: m.name, av: 'gila-monster', avv: 0, score: m.pid ? 1500 : 0 }));
    if (m.t === 'answer') ws.send(JSON.stringify({ t: 'got' }));
  });
});
const push = o => sock.send(JSON.stringify(o));

// 1. join link (?code=) locks the PIN
await page.goto(base + 'join/?code=123456');
ok(await vis('pinset') && (await page.textContent('#pinShow')) === '123 456' && !(await vis('pinField')), 'join link: PIN filled in and shown as "123 456", no PIN box');
await page.click('#pinEdit');
ok(await vis('pinField'), '"Change" opens the PIN box again');
await page.fill('#pinIn', '12345'); await page.fill('#nameIn', 'Ana'); await page.click('#jbtn');
ok(/6 numbers/.test(await page.textContent('#jerr')), 'short PIN: "The PIN has 6 numbers."');
await page.fill('#pinIn', '999999'); await page.click('#jbtn');
await page.waitForFunction(() => /No session/.test(document.getElementById('jerr').textContent));
ok(true, 'unknown PIN: "No session with that PIN"');
await page.fill('#pinIn', '123 456'); await page.fill('#nameIn', 'Taken'); await page.click('#jbtn');
await page.waitForFunction(() => /already has that name/.test(document.getElementById('jerr').textContent));
ok(true, 'name taken: asked to add a last initial');

// 2. join → waiting room
await page.fill('#nameIn', 'Ana'); await page.click('#jbtn');
await page.waitForSelector('#wait:not([hidden])');
ok((await page.textContent('#me')) === 'Ana' && /Gila Monster/.test(await page.textContent('#myanimal')) && await page.$('#myav svg'), 'waiting room: my name + my animal');
ok(got[0] && got[0].t === 'hello' && got[0].name === 'Ana' && !got[0].pid, 'first join: hello without a seat id');

// 3. multiple choice with unsafe text + picture; double tap
push({ t: 'q', q: { n: 1, text: 'Pick <img src=x onerror=alert(1)> the ratio', fig: '<svg width="10" height="10" onload="alert(1)"><script>alert(2)</script><a href="javascript:alert(3)"><rect width="5" height="5"/></a><circle r="2"/></svg>', choices: ['<b>2:3</b>', '3:2', '4:6', '1:1'], level: 2, tool: 'Agua fresca', vocab: [['ratio', 'razón', 'a comparison of two amounts']] } });
await page.waitForSelector('#ask:not([hidden])');
const html = await page.$eval('#ask', e => e.innerHTML);
const unsafe = await page.$$eval('#ask img, #ask script, #ask a, #ask [onload], #ask [onerror], #ask b', e => e.length);
ok(!unsafe && /&lt;b&gt;2:3/.test(html) && /&lt;img/.test(html) && await page.$('#qfig circle'), 'question: text and choices shown as text; picture keeps shapes, loses scripts/links/handlers');
ok(await page.$('#qtext .tw'), 'vocabulary word in the question is tappable');
await page.click('#qtext .tw');
ok(/razón/.test(await page.textContent('#wordpop')), 'tap a word → Spanish + meaning');
const nAns = () => got.filter(m => m.t === 'answer').length;
await page.locator('#answer .c').nth(1).dblclick();
await page.waitForSelector('#sent:not([hidden])');
ok(nAns() === 1 && got.find(m => m.t === 'answer').v === 1, 'double tap: only ONE answer is sent');
ok(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)), '360 px: no sideways scrolling');

// 4. result: wrong, why, steps, score
push({ t: 'result', answered: true, ok: false, pts: 0, why: 'You flipped the ratio.', streak: 0, score: 0, rank: 2, of: 2, right: '2:3', steps: ['Write melon : water.', 'Simplify.'], tips: ['Check the order.'], hint: 'order matters', top: [{ name: '<i>Beto</i>', score: 1000 }, { name: 'Ana', score: 0 }] });
await page.waitForSelector('#result:not([hidden])');
ok(/Not this time/.test(await page.textContent('#rHead')) && /flipped/.test(await page.textContent('#rHow')) && (await page.$$('#rHow ol li')).length === 2, 'wrong: "Not this time", why it went wrong, worked steps');
ok((await page.$eval('#rTop', e => e.innerHTML)).includes('&lt;i&gt;Beto') && await page.$('#rTop li.me'), 'leaderboard: names shown as text; my row marked');

// 5. typed: decimal comma, Enter twice
push({ t: 'q', q: { n: 2, text: 'How many cups?', fig: '', choices: null, typed: true, unit: 'cups', level: 1, tool: 'Agua fresca' } });
await page.waitForSelector('#tin');
await page.fill('#tin', '12,5'); await page.press('#tin', 'Enter'); await page.press('#tin', 'Enter').catch(() => {});
await page.waitForSelector('#sent:not([hidden])');
ok(nAns() === 2 && got.filter(m => m.t === 'answer')[1].v === '12,5', 'typed: sends exactly what was typed (12,5), once');
push({ t: 'result', answered: true, ok: true, pts: 1200, why: '', streak: 1, score: 1200, rank: 1, of: 2, right: '12.5 cups', steps: [], tips: [], top: [] });
await page.waitForSelector('#result:not([hidden])');
ok(/\+1,200/.test(await page.textContent('#rPts')) && (await page.textContent('#rScore')) === '1,200', 'right: points + new score');

// 6. reload: same seat, name filled in, pid sent to /check and hello
const seat = await page.evaluate(() => sessionStorage.getItem('vm-live-123456'));
await page.reload(); await page.waitForSelector('#nameIn');
ok(seat && (await page.inputValue('#nameIn')) === 'Ana', 'reload: my name is filled in again');
got.length = 0; await page.click('#jbtn'); await page.waitForSelector('#wait:not([hidden])');
ok(/pid=p1/.test(checks[checks.length - 1]) && got[0].pid === 'p1', 'reload: /check and hello carry my seat id, so my own name is not "taken"');
ok((await page.textContent('#rScore')) === '1,500', 'reload: my score comes back');
push({ t: 'q', q: { n: 3, text: 'Q3', fig: '', choices: ['a', 'b'], level: 1, tool: 'T' } });
await page.waitForSelector('#ask:not([hidden])');
await page.locator('#answer .c').first().click();
push({ t: 'result', answered: true, ok: true, pts: 1000, why: '', streak: 1, score: 2500, rank: 1, of: 2, right: 'a', steps: ['s'], tips: [], top: [] });
await page.waitForSelector('#result:not([hidden])');

// 7. end: my feedback
push({ t: 'end', rank: 1, of: 2, score: 2500, top: [{ name: 'Ana', score: 2500 }] });
await page.waitForSelector('#over:not([hidden])');
ok(/#1/.test(await page.textContent('#oHead')) && /1 of 1 correct/.test(await page.textContent('#fbSum')) && (await page.$$('#fbList .fb-card')).length === 1, 'end: rank + "My feedback" (questions seen since the reload)');
ok(/Your answer/.test(await page.textContent('#fbList')), 'feedback card shows "Your answer"');

// 8. removed by the teacher
await page.goto(base + 'join/?code=123456'); await page.fill('#nameIn', 'Cleo'); await page.click('#jbtn');
await page.waitForSelector('#wait:not([hidden])');
push({ t: 'bye', why: 'removed' });
await page.waitForSelector('#over:not([hidden])');
ok(/removed you/.test(await page.textContent('#oText')) && !(await page.evaluate(() => sessionStorage.getItem('vm-live-123456'))), 'removed: told so; seat forgotten on this phone');

ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await browser.close(); server.close();
console.log(fail ? `\n${fail} check(s) failed.` : '\nStudent phone checks pass.');
process.exit(fail ? 1 : 0);
