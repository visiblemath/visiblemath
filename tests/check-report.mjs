// Plays one VisibleMath Live game end-to-end against a MOCK server (no Cloudflare needed), then checks the
// class report and the downloaded report file. Usage:  npm i playwright   then   node tests/check-report.mjs
// Optional: CHROME_PATH=/path/to/chrome · SHOTS=1 saves screenshots to tests/out/
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'tests/out'); fs.mkdirSync(OUT, { recursive: true });
const { chromium } = await import('playwright');
const { pickAvatar, sessionOrder } = await import(path.join(ROOT, 'live/src/avatar-ids.js'));
const ORDER = sessionOrder();
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  // Simulate a stale browser/CDN cache: CSS asked for WITHOUT ?v= gets an old copy (the export must not use it)
  if (/assets\/(base|game)\.css$/.test(req.url)) { res.writeHead(200, { 'content-type': 'text/css' }); return res.end('/* STALE CSS */'); }
  let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0].split('#')[0]));
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(d); });
}).listen(0);
const base = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
const errs = []; page.on('pageerror', e => errs.push(e.message));
let fail = 0; const ok = (c, msg) => { console.log((c ? '✓ ' : '✗ ') + msg); if (!c) fail++; };

// ---- mock server: 12 players; each answers right ~60% of the time, else the first wrong choice / first common mistake
const NAMES = ['Qkhanh dốt', 'Labubu', 'Ana', 'Beto', 'Chè thái', 'Diego', 'Elena', 'Fer', 'Gabi', 'Hù', 'Iván', '=Juli'];   // '=Juli': a nickname Excel would run as a formula
const P = []; NAMES.forEach((name, i) => P.push({ pid: 'p' + i, name, ...pickAvatar(P, ORDER), score: 0, streak: 0, right: 0, done: 0 }));   // server rule: Southwest animals first
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
await page.route('**/live/new', r => r.fulfill({ json: { pin: '123456', token: 't' } }));
await page.routeWebSocket(/\/live\/ws\//, ws => {
  const send = o => ws.send(JSON.stringify(o));
  const list = () => P.slice().sort((a, b) => b.score - a.score).map(p => ({ ...p }));
  setTimeout(() => send({ t: 'players', list: list() }), 100);
  let qn = 0, late = null;   // Q1: player 10's answer reaches the server just before the buzzer, so the host gets it AFTER its reveal
  ws.onMessage(raw => {
    const m = JSON.parse(raw);
    if (m.t === 'q') {
      const k = m.key; let n = 0; qn++;
      P.forEach((p, i) => {
        if (i === 11) return;                      // one student never answers
        const good = qn === 1 && i === 10 ? true : k.type !== 'mc' && (i === 7 || i === 9) ? false : rnd() < 0.6;   // players 7 + 9 always miss typed questions
        let v, raw2;
        if (k.type === 'mc') { v = good ? k.ans : (k.ans + 1 + (i % 2)) % m.q.choices.length; raw2 = String(v); }
        else {
          v = good ? k.a : k.wrong[i % 3]; raw2 = String(v);
          if (!good && i === 3) raw2 = String(v).replace('.', ',');            // Vietnamese/Spanish decimal comma
          if (!good && i === 5) { v = -1e12; raw2 = '-1000000000000'; }       // keyboard mash
          if (!good && i === 7) { v = [1, 100, -1].map(d => k.a + d).find(x => !k.wrong.some(w => Math.abs(w - x) < 0.005)); raw2 = String(v); }   // off by 1 (or 100): not a known mistake
          if (!good && i === 9) { const t = Math.round(k.a * 300) + 100; v = t / 300; raw2 = `${t}/300`; }   // a + 1/3: a fraction that 2 decimals would round
        }
        p.streak = good ? p.streak + 1 : 0; const pts = good ? 1000 + 100 * Math.min(p.streak, 5) : 0;
        p.score += pts; p.done++; if (good) p.right++;
        const msg = { t: 'ans', pid: p.pid, name: p.name, raw: raw2, v, ok: good, pts, of: P.length };
        if (qn === 1 && i === 10) { late = msg; return; }
        setTimeout(() => send({ ...msg, n: ++n }), 20 + i * 5);
      });
    } else if (m.t === 'reveal') { if (late) { send({ ...late, n: 11 }); late = null; } send({ t: 'scores', list: list() }); }
    else if (m.t === 'end') send({ t: 'scores', list: list(), final: true });
  });
});

await page.goto(base + 'host/?tool=grade-6/ratios/');
await page.waitForSelector('.pick', { timeout: 15000 });
const TOOLS = process.env.TOOLS ? process.env.TOOLS.split(',') : ['grade-6/ratios/', 'grade-7/unit-rate/', 'grade-8/pythagorean/'];
for (const href of TOOLS) {
  const b = page.locator(`.pick[data-h^="${href}"]`);
  if (await b.count() && (await b.first().getAttribute('aria-pressed')) !== 'true') await b.first().click();
}
await page.locator('#oN button[data-v="5"]').click().catch(() => {});
await page.click('#open');
await page.waitForSelector('#lobby:not(.hidden)', { timeout: 60000 });
await page.waitForFunction(() => !document.getElementById('start').disabled);
await page.click('#start');
for (let i = 0; i < 12; i++) {
  await page.waitForSelector('#play:not(.hidden)');
  await page.waitForFunction(() => /^11 \//.test(document.getElementById('answered').textContent), null, { timeout: 5000 }).catch(() => {});
  await page.click('#revealNow');
  await page.waitForSelector('#reveal:not(.hidden)');
  if (i === 0 && process.env.SHOTS) await page.screenshot({ path: path.join(OUT, 'report-reveal.png'), fullPage: true });
  const label = await page.textContent('#next');
  await page.click('#next');
  if (/final/i.test(label)) break;
}
await page.waitForSelector('#reptab tbody tr', { timeout: 15000 });
ok(await page.locator('.kpi').count() === 4, 'class report: 4 headline numbers');
const rec = await page.evaluate(() => JSON.parse(localStorage.getItem('vm-game-recent') || 'null'));
ok(rec && rec.games.length === 1 && rec.games[0].tools.every(t => /^grade-\d\//.test(t.h) && t.given >= t.right && t.given > 0) && !/Ana|Beto|Labubu|123456/.test(JSON.stringify(rec)),
  'game end saves class % correct per tool for the re-teach prompt (no names, no PIN): ' + JSON.stringify(rec && rec.games[0].tools));
ok((await page.textContent('#reteach')).length > 10, 'class report: Re-teach box filled — ' + (await page.textContent('#reteach h3')));
ok(await page.locator('#fbcards .fb-dist .fd').count() > 0, 'class report: "How the class answered" bars');
ok(await page.locator('#fbcards .fb-card').count() === await page.locator('#repq .rq').count(), 'class report: one feedback card per question');
const noSol = await page.$$eval('#fbcards .fb-card', cs => cs.filter(c => ![...c.querySelectorAll('h4')].some(h => /Step by step|Key step/.test(h.textContent))).length);
ok(noSol === 0, 'every question card has worked steps or a key step');
const cents = await page.$$eval('#fbcards, #repq', els => els.map(e => e.textContent).join(' ').match(/\$\d[\d,]*\.\d(?!\d)/g) || []);
ok(!cents.length, 'money always shows cents' + (cents.length ? ': ' + cents.join(', ') : ''));
const tapes = await page.$$eval('#end .ftape div', ds => ds.filter(d => { const n = d.children.length, cols = getComputedStyle(d).gridTemplateColumns.split(' ').length; return cols !== n; }).map(d => d.outerHTML.slice(0, 160) + ' cols=' + getComputedStyle(d).gridTemplateColumns).join(' // '));
ok(!tapes, 'tape diagrams: no empty grid slots' + (tapes ? ': ' + tapes : ''));
if (process.env.SHOTS) await page.screenshot({ path: path.join(OUT, 'report-screen.png'), fullPage: true });

// podium + avatars everywhere
const pod = await page.$$eval('#podium .pod:not(.empty)', f => f.map(x => ({ av: x.querySelector('svg.av')?.getAttribute('aria-label'), name: x.querySelector('.pod-name')?.innerText, w: x.querySelector('.pod-name').scrollWidth <= x.querySelector('.pod-name').clientWidth + 1 })));
ok(pod.length === 3 && pod.every(p => p.av && p.name && p.w), 'podium: 3 places, each with a labelled animal, a name that fits');
const lead = await page.$$eval('#podium .pod1 figcaption', e => e[0]?.innerText.replace(/\n/g, ' · ') || '');
ok(/pts · \d+\/\d+ correct/.test(lead), 'podium: score + accuracy under each name — ' + lead);
ok(await page.$$eval('#reptab tbody tr', r => r.every(x => x.querySelector('svg.av'))), 'report table: every student has their animal');
ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'end screen: no horizontal overflow');
if (process.env.SHOTS) for (const [w, cs] of [[1280, 'light'], [390, 'light'], [1280, 'dark']]) { await page.emulateMedia({ colorScheme: cs }); await page.setViewportSize({ width: w, height: 900 }); await page.waitForTimeout(1200); await (await page.$('#podium')).screenshot({ path: path.join(OUT, `podium-${w}-${cs}.png`) }); }
await page.emulateMedia({ colorScheme: 'light' });
await page.setViewportSize({ width: 1280, height: 900 });
// Hide names: board + downloaded file
await page.locator('#end .anonbtn').click();
const visible = await page.$$eval('#reptab tbody td:first-child, #podium', els => els.map(e => e.innerText).join(' '));
if (process.env.SHOTS) await (await page.$('#podium')).screenshot({ path: path.join(OUT, 'podium-hidden.png') });
ok(!NAMES.some(n => visible.includes(n)) && /Student \d\d/.test(visible), 'Hide names: no real names on screen');
const hidden = await download(); fs.writeFileSync(path.join(OUT, 'report-hidden.html'), hidden);
{ const leak = NAMES.filter(n => new RegExp('[>"]' + n + '[<"]').test(hidden)); ok(!leak.length, 'Hide names: no real names anywhere in the downloaded file (incl. JSON)' + (leak.length ? ': ' + leak.join(', ') : '')); }
await page.locator('#end .anonbtn').click();
const shown = await download(true);
ok(NAMES.some(n => shown.includes(n)) && /class="btn anonbtn"/.test(shown), 'names shown: file has names + its own Hide names button');
{ // CSV: one row per student + the questions; a nickname starting with = + - @ stays text
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#csv')]);
  const csv = fs.readFileSync(await dl.path(), 'utf8');
  ok(/"'=Juli"/.test(csv) && !/(^|,)"[=+@]/m.test(csv), 'CSV: =Juli saved as text (no formula injection)');
  ok(csv.split('\r\n').filter(l => /^"(?!Student|Question|Q\d)/.test(l)).length === NAMES.length && /"Q1","(Mild|Medium|Spicy)"/.test(csv), 'CSV: every student + a row per question');
}
const data = JSON.parse(shown.match(/<script type="application\/json" id="vm-report-data">([\s\S]*?)<\/script>/)[1]);
ok(data.kind === 'class-report' && data.questions.length && data.students.length === NAMES.length, 'downloaded file: machine-readable JSON copy');
ok(data.students.every(s => s.avatar && s.avatar.id && s.avatar.animal), 'downloaded file: every student has avatar {id, animal, variant} in the JSON');
ok((shown.match(/<svg class="av"/g) || []).length >= NAMES.length, 'downloaded file: avatars drawn in the report');
ok(/data:font\/woff2;base64/.test(shown) && /data-theme="light"/.test(shown), 'downloaded file: fonts embedded, light paper theme');
ok(/class="reteach/.test(shown) && /class="kpis"/.test(shown), 'downloaded file: Re-teach box + headline numbers');

ok(/\.nm-a\{display:none\}/.test(shown) && /\.kpi\{/.test(shown) && !/STALE CSS/.test(shown), 'downloaded file: current report CSS inlined (not a stale cached copy)');
const tableTxt = await page.$$eval('#reptab td:not(:first-child)', t => t.map(x => x.textContent));
{ const bad = tableTxt.filter(t => /\d,\d{1,2}$/.test(t) || /\d{10}/.test(t)); ok(!bad.length, 'student table: typed answers normalized (no 13,25, no 13-digit numbers)' + (bad.length ? ': ' + bad.join(' | ') : '')); }
const share = await download(false, '#fbShare');
const sd = JSON.parse(share.match(/id="vm-report-data">([\s\S]*?)<\/script>/)[1]);
ok(!NAMES.some(n => new RegExp('[>"]' + n + '[<"]').test(share)) && sd.namesHidden === true && /class="[^"]*vm-anon/.test(share), '"Download for sharing": no names anywhere, namesHidden: true');
const likely = await page.$$eval('#fbcards .fd small', s => s.filter(x => /^Likely/.test(x.textContent)).length);
const typedQs = (await page.$$eval('#fbcards .fb-card', cs => cs.length)) - await page.$$eval('#fbcards .fb-card', cs => cs.filter(c => /multiple choice/.test(c.textContent)).length);
// judge from the JSON (MC questions with number choices look like typed ones on screen; a top mistake shows its reason above the bars)
const typedJ = sd.questions.filter(q => q.type === 'typed'), likelyJ = typedJ.reduce((n, q) => n + q.answers.filter(a => /^Likely/.test(a.why)).length, 0);
if (typedJ.length) ok(likelyJ > 0, `typed answers outside the 3 known mistakes get a "Likely …" reason (${likelyJ} found, ${likely} under the bars)`);
// class test 2026-12-08: 9/8 showed as "1.13"; 7 of 54 never answered; Q10 + Score were cut off on paper
const eighths = sd.questions.filter(q => q.type === 'typed').flatMap(q => q.answers).filter(a => /\/300\b/.test(a.answer)).length
  + sd.students.flatMap(s => s.answers).filter(a => a && /\/300\b/.test(a.answer || '')).length;
if (typedJ.length) ok(eighths > 0, `typed fractions that 2 decimals would round are shown as typed (${eighths} × "…/300")`);
ok(/1 never answered/.test(await page.textContent('#kpis')), 'headline: students who never answered are counted');
// 5 questions here at 420 px ≈ 10 questions on A4 portrait (the class test)
await page.emulateMedia({ media: 'print' }); await page.setViewportSize({ width: 420, height: 900 });
const cut = await page.$eval('#reptab', t => { const r = t.getBoundingClientRect(), c = t.closest('.card').getBoundingClientRect(); return Math.round(r.right - c.right); });
ok(cut <= 1, `print: the student table fits the page, last column not cut off (${cut}px over)`);
await page.emulateMedia({ media: 'screen' }); await page.setViewportSize({ width: 1280, height: 900 });
// a late answer (scored by the server after the host closed the question) is counted: every row's ✓ = its Correct column
const rows = await page.$$eval('#reptab tbody tr', trs => trs.map(tr => { const td = [...tr.children]; return { y: tr.querySelectorAll('td.y').length, c: +td[td.length - 2].textContent.split('/')[0] }; }));
ok(rows.length && rows.every(r => r.y === r.c), `student table: ✓ in each row = its Correct count, late answers included (${rows.filter(r => r.y !== r.c).length} rows off)`);
// variety rule (class test 2: Q8 + Q9 were the same "X of N students ride the bus" template): plan 20 sessions of 10
// with the real picker; no two questions in a session may share a style AND look the same (both typed or both choices)
{
  const words = t => new Set(t.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(w => w.length > 2));
  const same = (a, b) => { let n = 0; a.forEach(w => { if (b.has(w)) n++; }); return n / Math.max(1, a.size + b.size - n) >= 0.7; };
  let bad = [], styled = 0, total = 0;
  for (let g = 0; g < 20; g++) {
    const qs = await page.evaluate(() => window.__vmLive.sample(10));
    total += qs.length;
    qs.forEach((a, i) => qs.slice(i + 1).forEach(b => { if (same(words(a.text), words(b.text))) { styled++; if (a.kind === b.kind) bad.push(a.text + '  ⟷  ' + b.text); } }));
  }
  ok(total === 200 && !bad.length, `variety: 20 sessions × 10 questions, no repeated style that looks the same (${styled} same-style pairs, all typed vs. choices)` + (bad.length ? '\n   ' + bad.slice(0, 3).join('\n   ') : ''));
}
// open the file and print it: must not be blank
const f = path.join(OUT, 'report-download.html'); fs.writeFileSync(f, shown);
const p2 = await browser.newPage({ viewport: { width: 900, height: 1000 } });
await p2.goto('file://' + f);
await p2.emulateMedia({ media: 'print' });
const vis = await p2.$$eval('.fb-card, .reteach, #reptab', els => els.filter(e => getComputedStyle(e).visibility === 'visible').length);
ok(vis >= 3, 'downloaded file prints (not blank)');
if (process.env.SHOTS) { await p2.pdf({ path: path.join(OUT, 'report-print.pdf'), format: 'Letter', printBackground: true }); await p2.emulateMedia({ media: 'screen' }); await p2.screenshot({ path: path.join(OUT, 'report-file.png'), fullPage: true }); }
ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));

async function download(keep, sel = '#fbDown') {
  const [d] = await Promise.all([page.waitForEvent('download'), page.click(sel)]);
  return fs.readFileSync(await d.path(), 'utf8');
}
await browser.close(); server.close();
console.log(fail ? `${fail} check(s) failed.` : 'Report checks pass.');
process.exit(fail ? 1 : 0);
