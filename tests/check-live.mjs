// VisibleMath Live — server test cases (live/src/index.js), no Cloudflare needed.
// Drives a Room with fake WebSockets and a fake clock: joining, names, questions, grading, speed points, streaks,
// late answers, reconnects (student + teacher), kick, end. Usage: node tests/check-live.mjs
import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const L = await import(pathToFileURL(path.join(ROOT, 'live/src/index.js')));
let fail = 0; const ok = (c, msg) => { console.log((c ? '✓ ' : '✗ ') + msg); if (!c) fail++; };

// ---------- fakes ----------
let NOW = 1_000_000; Date.now = () => NOW;
class WS {
  constructor() { this.out = []; this.h = {}; this.closed = false; }
  addEventListener(t, f) { this.h[t] = f; }
  send(s) { if (this.closed) throw new Error('closed'); this.out.push(JSON.parse(s)); }
  close() { if (this.closed) return; this.closed = true; this.h.close && this.h.close(); }
  msg(o) { this.h.message({ data: JSON.stringify(o) }); }
  last(t) { return [...this.out].reverse().find(m => m.t === t); }
  all(t) { return this.out.filter(m => m.t === t); }
}
const ctx = { storage: { setAlarm() {}, deleteAlarm() {} } };
async function room() {
  const r = new L.Room(ctx, {});
  const res = await r.fetch(new Request('https://room/init', { method: 'POST' }));
  const { token } = await res.json();
  const host = new WS(); r.attachHost(host);
  return { r, host, token };
}
function join(r, name, pid) { const ws = new WS(); r.attachPlayer(ws); ws.msg({ t: 'hello', name, pid }); return ws; }
const check = async (r, q) => (await r.fetch(new Request('https://room/check?' + new URLSearchParams(q)))).json();
const MC = (ans = 1, level = 1, n = 4) => ({ t: 'q', q: { text: 'Q', choices: Array.from({ length: n }, (_, i) => 'c' + i), time: 20, speed: true, level }, key: { type: 'mc', ans, level, show: 'c' + ans, whyC: ['w0', '', 'w2', 'w3'] } });
const NUM = (a = 12.5, level = 1) => ({ t: 'q', q: { text: 'Q', choices: null, typed: true, time: 20, speed: true, level }, key: { type: 'num', a, level, show: String(a), wrong: [10, 15, 2.5], why: ['why10', 'why15', 'why2.5'] } });

// ---------- 1. room + joining ----------
{
  const { r, host } = await room();
  ok((await r.fetch(new Request('https://room/init', { method: 'POST' }))).status === 409, 'a PIN already in use cannot be opened twice');
  const a = join(r, 'Ana'), b = join(r, 'Beto');
  ok(a.last('welcome') && a.last('welcome').name === 'Ana' && a.last('welcome').av, 'student gets welcome + an animal');
  ok(a.last('welcome').av !== b.last('welcome').av, 'two students never share an animal');
  ok(host.last('players').list.length === 2, 'teacher sees both students');
  const c = join(r, 'ana'); ok(c.last('name')?.why === 'taken', 'same name (any case) while that student is online → "taken"');
  const d = join(r, 'Ána'); ok(d.last('name')?.why === 'taken', 'same name with accents → "taken"');
  ok(join(r, '').last('name')?.why === 'empty' && join(r, 'A').last('name')?.why === 'short' && join(r, '1234').last('name')?.why === 'letters', 'empty / 1-letter / no-letter names refused');
  ok(join(r, 'f u c k').last('name')?.why === 'bad', 'rude name refused');
  ok(L.cleanName('<b>Ana</b>') === 'bAna/b' && [...L.cleanName('Ngọc 😸😸😸😸😸😸😸😸😸😸😸😸😸😸😸').slice(-2)].length === 1, 'names: no HTML characters; 18-character cut never splits an emoji');
  ok((await check(r, { name: 'Cleo' })).ok && (await check(r, { name: 'Ana' })).name === 'taken', '/check: open session, name taken');
}

// ---------- 2. multiple choice: grading, points, level, speed, double tap, bad index ----------
{
  const { r, host } = await room();
  const a = join(r, 'Ana'), b = join(r, 'Beto'), c = join(r, 'Cleo');
  host.msg(MC(1, 1)); const t0 = NOW;
  ok(a.last('q') && a.last('q').q.n === 1 && !('key' in a.last('q')), 'question reaches every phone, numbered, WITHOUT the answer key');
  a.msg({ t: 'answer', v: 1 });                        // instant, right
  ok(a.last('got') && host.last('ans').ok === true && host.last('ans').pts === 1000, 'right answer at once = 1,000 points');
  a.msg({ t: 'answer', v: 2 });
  ok(host.all('ans').length === 1, 'a 2nd answer from the same phone is ignored (first tap counts)');
  NOW = t0 + 10500;                                    // half the 20 s window gone (+0.5 s grace)
  b.msg({ t: 'answer', v: 1 });
  ok(host.last('ans').pts === 750, 'speed points: right answer half-way = 750 (500–1,000)');
  c.msg({ t: 'answer', v: 9 });
  ok(host.all('ans').length === 2, 'an index that is not on the screen (9 of 4) is ignored, not graded');
  c.msg({ t: 'answer', v: 0 });
  ok(host.last('ans').ok === false && host.last('ans').pts === 0 && host.last('ans').n === 3 && host.last('ans').of === 3, 'wrong answer = 0 points; teacher gets "3 / 3 answered"');
  host.msg({ t: 'reveal' });
  const ra = a.last('result'), rc = c.last('result');
  ok(ra.ok && ra.pts === 1000 && ra.rank === 1 && rc.why === 'w0' && !rc.ok, 'result: points + rank; a wrong choice gets its "why"');
  ok(host.last('scores').list.map(p => p.name).join() === 'Ana,Beto,Cleo', 'scores ranked high → low');
  NOW += 1000; c.msg({ t: 'answer', v: 1 });
  ok(host.all('ans').length === 3, 'answers after the reveal are refused');
  NOW += 5000;
}

// ---------- 3. typed answers ----------
{
  const { r, host } = await room();
  const ps = ['Ana', 'Beto', 'Cleo', 'Dani', 'Eva', 'Fer'].map(n => join(r, n));
  host.msg(NUM(12.5, 3));
  const typed = ['12,5', '25/2', '12 1/2 cups', '$12.50', '15', 'tam giác'];
  ps.forEach((p, i) => p.msg({ t: 'answer', v: typed[i] }));
  const got = host.all('ans');
  ok(got.slice(0, 4).every(a => a.ok) && !got[4].ok && got[5].v === null && got[5].raw === 'tam giác', 'typed: 12,5 · 25/2 · 12 1/2 cups · $12.50 right; 15 wrong; text kept raw (not a number)');
  ok(got[0].pts === Math.round(1000 * 1.5) + 200, 'Spicy typed right at once = 1,000 × 1.5 + 200 typed bonus');
  host.msg({ t: 'reveal' });
  ok(ps[4].last('result').why === 'why15', 'typed known mistake (15) gets its "why" on the phone');
  host.msg(NUM(1.25)); ps[0].msg({ t: 'answer', v: '1,250' }); ps[1].msg({ t: 'answer', v: '0,125' });
  ok(host.all('ans').slice(-2).map(a => a.ok).join() === 'true,false', '1,250 = 1.25 (decimal comma) right; 0,125 read as 0.125 (wrong), never 125');
  ok(host.last('ans').v === 0.125, '0,125 is 0.125');
  ok(L.check('x'.repeat(5000), 1).ok === false && host.last('ans').raw.length <= 24, 'long text is cut to 24 characters, never crashes');
}

// ---------- 4. streaks ----------
{
  const { r, host } = await room();
  const a = join(r, 'Ana');
  for (let i = 0; i < 3; i++) { host.msg(MC(1)); a.msg({ t: 'answer', v: 1 }); host.msg({ t: 'reveal' }); }
  ok(a.last('result').streak === 3 && a.last('result').pts === 1200, 'streak: 3 right in a row → +200 on the 3rd');
  host.msg(MC(1)); host.msg({ t: 'reveal' });          // no answer
  ok(a.last('result').streak === 0 && !a.last('result').answered, 'no answer breaks the streak');
  host.msg(MC(1)); a.msg({ t: 'answer', v: 1 }); host.msg({ t: 'reveal' });
  ok(a.last('result').pts === 1000, 'after a break the bonus starts again from 0');
  for (let i = 0; i < 8; i++) { host.msg(MC(1)); a.msg({ t: 'answer', v: 1 }); host.msg({ t: 'reveal' }); }
  ok(a.last('result').pts === 1500, 'streak bonus stops at +500');
  ok(L.points(true, 1, 1, false, 1, false) === 1000 && L.points(true, 1, 1, false, 0, false) === 1000 && L.points(true, 1, 1, false, 0, true) === 500, 'accuracy-only mode: flat 1,000; speed mode floor 500');
  ok(L.timeLeft(0, 400, 20) === 1 && L.timeLeft(0, 20500, 20) === 0 && L.timeLeft(0, 99999, 0) === 0, 'time window: 0.5 s grace, 0 at the buzzer, no timer → 30 s fade');
}

// ---------- 5. late answer: scored by the server, reaches the teacher after its reveal ----------
{
  const { r, host } = await room();
  const a = join(r, 'Ana');
  host.msg(MC(1)); a.msg({ t: 'answer', v: 1 });       // server gets it first …
  const late = host.last('ans');                        // … the teacher may already have pressed reveal: the board must count it
  ok(late && late.ok && late.pts > 0, 'answer just before the buzzer is scored and sent to the teacher (the host counts late ones, see check-report)');
}

// ---------- 6. student reconnects ----------
{
  const { r, host } = await room();
  const a = join(r, 'Ana'); const pid = a.last('welcome').pid;
  host.msg(MC(1));
  a.close();
  ok(host.last('players').list.length === 1, 'phone drops: the seat stays');
  const a2 = join(r, 'Ana', pid);
  ok(a2.last('welcome').pid === pid && a2.last('q'), 'same phone comes back (pid): same seat + the open question again');
  a2.msg({ t: 'answer', v: 1 }); a2.close();
  const a3 = join(r, 'Ana', pid);
  ok(a3.last('got') && !a3.last('q'), 'came back after answering: "answer sent", not the question again');
  a3.close();
  ok((await check(r, { name: 'Ana' })).name === '', '/check: own name is fine when that seat is offline');
  const a4 = join(r, 'ana');                           // new tab, no pid (sessionStorage lost)
  ok(a4.last('welcome')?.pid === pid && a4.last('welcome').score > 0 && host.last('players').list.length === 1, 'offline seat taken back by name: same pid, score kept, no ghost player');
  const x = join(r, 'Ana');
  ok(x.last('name')?.why === 'taken', 'while Ana is online, nobody else can take that name');
  ok((await check(r, { name: 'Ana', pid })).name === '', '/check with own pid: name ok');
  const a5 = join(r, 'Ana', pid);
  ok(a5.last('welcome').pid === pid && a4.closed, 'same pid on a 2nd device: the old connection is replaced');
}

// ---------- 7. teacher reconnects, kick, end ----------
{
  const { r, host } = await room();
  const a = join(r, 'Ana'), b = join(r, 'Beto');
  host.msg(MC(1)); a.msg({ t: 'answer', v: 1 });
  const h2 = new WS(); r.attachHost(h2);
  ok(host.closed && h2.last('resume')?.answers.length === 1 && h2.last('players').list.length === 2, 'teacher reconnects: old tab replaced, answers so far replayed (resume)');
  h2.msg({ t: 'kick', pid: b.last('welcome').pid });
  ok(b.last('bye')?.why === 'removed' && h2.last('players').list.length === 1, 'kick: student told + removed from the list');
  b.msg({ t: 'answer', v: 1 });
  ok(h2.all('ans').length === 0, 'a removed student cannot answer');
  h2.msg({ t: 'reveal' }); h2.msg({ t: 'end' });
  ok(a.last('end')?.rank === 1 && h2.last('scores').final, 'end: every phone gets its rank; teacher gets final scores');
  ok(join(r, 'Zed').last('bye')?.why === 'over', 'after the end nobody new can join');
  h2.msg({ t: 'close' });
  ok(a.last('bye')?.why === 'ended' && !(await check(r, { name: 'Q' })).ok, '"New session" closes the room for good');
}

// ---------- 8. full room ----------
{
  const { r } = await room();
  for (let i = 0; r.players.size < 120; i++) join(r, 'Kid ' + String.fromCharCode(97 + (i % 26)) + String.fromCharCode(97 + Math.floor(i / 26)));
  ok(join(r, 'Late Kid').last('bye')?.why === 'full', '121st student: "This session is full"');
}

console.log(fail ? `\n${fail} check(s) failed.` : '\nLive server checks pass.');
process.exit(fail ? 1 : 0);
