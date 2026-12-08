// VisibleMath Live — tiny game server (Cloudflare Worker + one Durable Object per game).
// Privacy: nicknames and answers live only in memory while the game runs. Nothing is written
// to disk, nothing is logged, and the room is wiped 4 hours after it opens (or when the host ends it).
//
// Routes (the Pages site forwards /live/* here):
//   POST /live/new          -> {pin, token}       host opens a room
//   GET  /live/check/<pin>?name=…  -> {ok, name}   game open? name problem: ''|empty|short|letters|bad|taken
//   GET  /live/ws/<pin>     -> WebSocket           ?role=host&token=…  or  ?role=player
//
// Messages (JSON):
//   host -> server   {t:'q', q:{…shown to players…}, key:{type:'mc'|'num', ans|a, level}}
//                    {t:'reveal'}  {t:'end'}  {t:'kick', pid}
//   player -> server {t:'hello', name, pid?}   {t:'answer', v}
//   server -> host   {t:'players', list}  {t:'ans', pid, name, raw, v, ok, n, of}  {t:'scores', list}
//   server -> player {t:'welcome', pid, name}  {t:'name', why}  {t:'q', q}  {t:'got'}  {t:'result', …}  {t:'end', …}  {t:'bye', why}

import { BAD, NAMES } from './names-data.js';
import { pickAvatar, sessionOrder } from './avatar-ids.js';

const MAX_PLAYERS = 120;
const ROOM_HOURS = 4;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname.replace(/^\/live/, '');
    if (path === '/new' && req.method === 'POST') {
      for (let i = 0; i < 8; i++) {
        const pin = String(100000 + Math.floor(Math.random() * 900000));
        const stub = env.ROOM.get(env.ROOM.idFromName(pin));
        const r = await stub.fetch('https://room/init', { method: 'POST' });
        if (r.ok) { const { token } = await r.json(); return json({ pin, token }); }
      }
      return json({ error: 'busy' }, 503);
    }
    const c = path.match(/^\/check\/(\d{6})$/);
    if (c) return env.ROOM.get(env.ROOM.idFromName(c[1])).fetch('https://room/check' + url.search);
    const m = path.match(/^\/ws\/(\d{6})$/);
    if (m) {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected WebSocket', { status: 426 });
      return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(req);
    }
    if (path === '/ping') return json({ ok: true });
    return new Response('Not found', { status: 404 });
  }
};

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

// ---------- names: no duplicates, no rude words (names show on the board) ----------
// Word list: live/src/names-data.js (built by live/tools/build-names.mjs from public lists + our own).
const LEET = { '0': 'o', '1': 'i', '!': 'i', '|': 'i', '3': 'e', '4': 'a', '@': 'a', '5': 's', '$': 's', '7': 't', '8': 'b', '9': 'g', '+': 't' };
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
const squash = s => s.replace(/(.)\1+/g, '$1');
const S_WORDS = [], T_WORDS = [], E_WORDS = new Set();
BAD.forEach(x => x[0] === 'S' ? S_WORDS.push(x.slice(1)) : x[0] === 'T' ? T_WORDS.push(x.slice(1)) : E_WORDS.add(x.slice(1)));
const plain = w => squash(w) === w;               // only words without double letters are matched after squashing (fuuuck → fuck)
const ALL_EXACT = new Set([...S_WORDS, ...T_WORDS, ...E_WORDS]);
export function isRude(name) {
  const n = norm(name).replace(/[0-9!|@$+]/g, c => LEET[c]);
  const toks = n.split(/[^a-z]+/).filter(Boolean);
  const parts = new Set(toks), exact = new Set();
  for (let i = 0, run = ''; i <= toks.length; i++) {             // "f u c k", "sh it" → one word
    if (i < toks.length && toks[i].length <= 2) run += toks[i];
    else { if (run.length > 2) parts.add(run); run = ''; }
  }
  for (let i = 0; i < toks.length - 1; i++) {                    // "damn it", "đụ má" (not "Ana L": both parts need 2+ letters)
    if (toks[i].length > 1 && toks[i + 1].length > 1) exact.add(toks[i] + toks[i + 1]);
    if (toks[i + 2] && toks[i + 2].length > 1) exact.add(toks[i] + toks[i + 1] + toks[i + 2]);
  }
  for (const c of parts) {
    if (E_WORDS.has(c)) return true;
    if (NAMES.has(c)) continue;                                   // real first names are fine (Cassandra, Dickson…)
    const q = squash(c);
    if (S_WORDS.some(w => c.includes(w) || (plain(w) && q.includes(w)))) return true;
    if (T_WORDS.some(w => c === w || c.startsWith(w) || (plain(w) && q === w))) return true;
  }
  for (const c of exact) if (!NAMES.has(c) && (ALL_EXACT.has(c) || ALL_EXACT.has(squash(c)))) return true;
  return false;
}
export function nameProblem(name, taken) {
  if (!name) return 'empty';
  if (name.length < 2) return 'short';
  if (!/\p{L}/u.test(name)) return 'letters';
  if (isRude(name)) return 'bad';
  if ([...taken].some(t => nameKey(t) === nameKey(name))) return 'taken';
  return '';
}
// 18 characters, counted as characters (an emoji is 1, never cut in half)
export const cleanName = s => [...String(s || '').replace(/[<>&"'`]/g, '').replace(/\s+/g, ' ').trim()].slice(0, 18).join('').trim();
const nameKey = s => norm(s).replace(/[^a-z0-9]/g, '');

// ---------- answer checking ----------
// Accepts 12.5, 12.50, $12.50, 12,5 (decimal comma), 1,200, 25/2, 12 1/2, -3, −3, "12.5 cups".
// comma = 'dec' reads EVERY comma as a decimal comma (1,250 → 1.25): the grader tries both readings (see check()).
export function parseNum(s, comma) {
  s = String(s ?? '').toLowerCase().replace(/[−–—]/g, '-').replace(/[$%]/g, '').trim();
  // Vietnamese keyboards (Telex/VNI) turn a 0 typed next to letters into o/ô/ơ: "ô,5" → "0,5"
  s = s.replace(/(^|[\s-])[oóòỏõọôốồổỗộơớờởỡợ](?=[.,]\d)/g, '$10');
  s = s.replace(/(^|[^\d.])0,(\d)/g, '$10.$2');           // 0,125 -> 0.125 (never a thousands comma)
  if (comma !== 'dec') s = s.replace(/(\d),(\d{3})(?!\d)/g, '$1$2');   // 1,200 -> 1200
  s = s.replace(/(\d),(\d)/g, '$1.$2');                    // 12,5  -> 12.5 (Spanish / Vietnamese style)
  s = s.replace(/[a-z]+\.?/g, ' ').replace(/\s*\/\s*/g, '/').replace(/\s*-\s*/g, ' -').replace(/\s+/g, ' ').trim();
  const n = '(\\d+\\.?\\d*|\\.\\d+)';
  let m;
  if ((m = s.match(new RegExp(`^(-?)\\s*(\\d+) (\\d+)/(\\d+)$`)))) { const v = +m[2] + m[3] / m[4]; return +m[4] ? (m[1] ? -v : v) : NaN; }
  if ((m = s.match(new RegExp(`^(-?)\\s*${n}/${n}$`)))) { const v = m[2] / m[3]; return +m[3] ? (m[1] ? -v : v) : NaN; }
  if ((m = s.match(new RegExp(`^(-?)\\s*${n}$`)))) return m[1] ? -m[2] : +m[2];
  return NaN;
}
export const sameNum = (v, a) => Number.isFinite(v) && (Math.abs(v - a) < 1e-9 || Math.round(v * 100) === Math.round(a * 100));
// Grade a typed answer. "1,250" is 1250 in the US but 1.25 in Vietnam and Spain: either reading may be the right one.
export function check(raw, a) {
  const v = parseNum(raw);
  if (sameNum(v, a)) return { v, ok: true };
  const d = parseNum(raw, 'dec');
  return sameNum(d, a) ? { v: d, ok: true } : { v, ok: false };
}

// Scoring. Correct answer: 500–1,000 points, more the faster it comes (speed on), or a flat 1,000 (speed off);
// × level (Mild/Medium 1, Spicy… see mult); + streak bonus (+100 per answer in a row, max +500); + 200 for a typed answer.
// Wrong or no answer = 0. frac = share of the answer window still left (1 = instant, 0 = at the buzzer).
export function points(ok, streak, level, typed, frac = 1, speed = true) {
  if (!ok) return 0;
  const mult = [1, 1, 1.25, 1.5][level] || 1;
  const base = speed ? 500 + 500 * Math.min(1, Math.max(0, frac)) : 1000;
  return Math.round(base * mult) + Math.min(streak - 1, 5) * 100 + (typed ? 200 : 0);
}
// Share of the window left when the server gets the answer. Server time only (phones cannot fake it); 0.5 s grace
// for the network. No timer → the bonus fades over 30 s and then stays at the 500 floor.
export function timeLeft(t0, now, limitSec) {
  const win = (limitSec > 0 ? limitSec : 30) * 1000;
  return Math.min(1, Math.max(0, 1 - Math.max(0, now - t0 - 500) / win));
}

export class Room {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.reset();
  }
  reset() {
    this.token = null; this.host = null; this.players = new Map(); this.cur = null; this.qn = 0; this.over = false;
    this.avOrder = sessionOrder(() => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296);   // new random animal order per game
  }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/init') {
      if (this.token) return new Response('taken', { status: 409 });
      this.reset();
      this.token = crypto.randomUUID();
      await this.ctx.storage.setAlarm(Date.now() + ROOM_HOURS * 3600e3);
      return json({ token: this.token });
    }
    if (url.pathname === '/check') {
      const ok = !!this.token && !this.over;
      const name = url.searchParams.get('name');
      // coming back (page reloaded, phone slept, new tab): same name is fine, the student gets their seat back
      const back = ok && name != null && this.seatFor(url.searchParams.get('pid'), cleanName(name));
      return json({ ok, name: ok && name != null && !back ? nameProblem(cleanName(name), this.liveNames()) : '' });
    }
    if (!this.token) return new Response('No game with that PIN', { status: 404 });
    const role = url.searchParams.get('role');
    if (role === 'host' && url.searchParams.get('token') !== this.token) return new Response('Bad host token', { status: 403 });
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    if (role === 'host') this.attachHost(server); else this.attachPlayer(server);
    return new Response(null, { status: 101, webSocket: client });
  }
  async alarm() { this.close('time'); }
  close(why) {
    for (const p of this.players.values()) { try { send(p.ws, { t: 'bye', why }); p.ws?.close(1000, why); } catch (e) {} }
    try { this.host?.close(1000, why); } catch (e) {}
    this.reset();
  }

  // ---------- host ----------
  attachHost(ws) {
    try { this.host?.close(1000, 'replaced'); } catch (e) {}
    this.host = ws;
    this.sendPlayers();
    if (this.cur) send(ws, { t: 'resume', qn: this.qn, answers: [...this.cur.answers.values()] });
    ws.addEventListener('message', e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } this.onHost(m); });
    ws.addEventListener('close', () => { if (this.host === ws) this.host = null; });
  }
  onHost(m) {
    if (m.t === 'q' && m.q && m.key) {
      this.qn++;
      this.cur = { key: m.key, answers: new Map(), open: true, typed: m.key.type === 'num', t0: Date.now(), limit: +(m.q && m.q.time) || 0, speed: !(m.q && m.q.speed === false) };
      const q = { ...m.q, n: this.qn };
      this.cur.q = q;
      for (const p of this.players.values()) send(p.ws, { t: 'q', q });
    } else if (m.t === 'reveal' && this.cur?.open) {
      this.cur.open = false;
      for (const [pid, p] of this.players) if (!this.cur.answers.has(pid)) p.streak = 0;   // no answer breaks the streak ("in a row")
      const list = this.ranked();
      const rank = new Map(list.map((p, i) => [p.pid, i + 1]));
      const k = this.cur.key;
      const top = list.slice(0, 5).map(p => ({ name: p.name, score: p.score, av: p.av, avv: p.avv }));
      for (const [pid, p] of this.players) {
        const a = this.cur.answers.get(pid);
        let why = '';
        if (a && !a.ok) why = k.type === 'mc' ? (k.whyC || [])[a.v] || '' : (k.why || [])[(k.wrong || []).findIndex(w => sameNum(a.v, w))] || '';
        send(p.ws, { t: 'result', why, tips: k.tips || [], answered: !!a, ok: !!a?.ok, pts: a?.pts || 0, streak: p.streak, score: p.score, rank: rank.get(pid), of: list.length,
          right: k.show, rightFig: k.showFig || '', hint: k.hint || '', steps: k.steps || [], top });
      }
      send(this.host, { t: 'scores', list });
    } else if (m.t === 'end') {
      const list = this.ranked();
      list.forEach((p, i) => send(this.players.get(p.pid)?.ws, { t: 'end', rank: i + 1, of: list.length, score: p.score, top: list.slice(0, 5).map(x => ({ name: x.name, score: x.score, av: x.av, avv: x.avv })) }));
      send(this.host, { t: 'scores', list, final: true });
      this.over = true; this.cur = null;
    } else if (m.t === 'kick' && this.players.has(m.pid)) {
      const p = this.players.get(m.pid);
      send(p.ws, { t: 'bye', why: 'removed' }); try { p.ws?.close(1000, 'removed'); } catch (e) {}
      this.players.delete(m.pid); this.sendPlayers();
    } else if (m.t === 'close') {
      this.close('ended'); this.ctx.storage.deleteAlarm();
    }
  }
  ranked() {
    return [...this.players.entries()].map(([pid, p]) => ({ pid, name: p.name, av: p.av, avv: p.avv, score: p.score, streak: p.streak, right: p.right, done: p.done }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  }
  sendPlayers() { send(this.host, { t: 'players', list: this.ranked() }); }
  // A returning student's seat: their own pid, or a seat with the same name whose phone is offline. Before, a reloaded
  // phone got "name taken" (by itself) and rejoined as "Aurora T" next to a ghost "Aurora Tran" with 0 points.
  seatFor(pid, name) {
    if (pid && this.players.has(pid)) return pid;
    if (!name) return null;
    for (const [id, p] of this.players) if (!p.ws && nameKey(p.name) === nameKey(name)) return id;
    return null;
  }
  liveNames() { return [...this.players.values()].filter(p => p.ws).map(p => p.name); }   // offline seats can be taken back

  // ---------- players ----------
  attachPlayer(ws) {
    let pid = null;
    ws.addEventListener('message', e => {
      let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.t === 'hello') {
        const back = this.seatFor(m.pid, cleanName(m.name));
        if (back) {                                            // reconnect (phone slept, page reloaded, new tab)
          pid = back; const p = this.players.get(pid);
          try { if (p.ws !== ws) p.ws?.close(1000, 'replaced'); } catch (x) {}
          p.ws = ws; send(ws, { t: 'welcome', pid, name: p.name, av: p.av, avv: p.avv, score: p.score });
          if (this.cur?.open && !this.cur.answers.has(pid)) send(ws, { t: 'q', q: this.cur.q });
          else if (this.cur?.open) send(ws, { t: 'got' });
          this.sendPlayers(); return;
        }
        if (this.over) return send(ws, { t: 'bye', why: 'over' });
        if (this.players.size >= MAX_PLAYERS) return send(ws, { t: 'bye', why: 'full' });
        const name = cleanName(m.name);
        const bad = nameProblem(name, this.liveNames());
        if (bad) return send(ws, { t: 'name', why: bad });
        pid = crypto.randomUUID().slice(0, 8);
        const { av, avv } = pickAvatar([...this.players.values()], this.avOrder);   // Southwest animals first, no repeats until all 100 are used
        this.players.set(pid, { name, av, avv, ws, score: 0, streak: 0, right: 0, done: 0 });
        send(ws, { t: 'welcome', pid, name, av, avv, score: 0 });
        if (this.cur?.open) send(ws, { t: 'q', q: this.cur.q });
        this.sendPlayers();
      } else if (m.t === 'answer' && pid && this.cur?.open && !this.cur.answers.has(pid)) {
        const p = this.players.get(pid); if (!p) return;
        const k = this.cur.key;
        let v, ok;
        if (k.type === 'num') ({ v, ok } = check(m.v, k.a));
        else {
          const nc = (this.cur.q.choices || []).length;
          if (!Number.isInteger(m.v) || m.v < 0 || (nc && m.v >= nc)) return;   // not a choice on the screen: ignore, not "wrong"
          v = m.v; ok = v === k.ans;
        }
        p.streak = ok ? p.streak + 1 : 0;
        const secs = Math.round((Date.now() - this.cur.t0) / 100) / 10;
        const pts = points(ok, p.streak, k.level, k.type === 'num', timeLeft(this.cur.t0, Date.now(), this.cur.limit), this.cur.speed);
        p.score += pts; p.done++; if (ok) p.right++;
        const raw = String(m.v ?? '').slice(0, 24);
        const rec = { pid, name: p.name, raw, v: Number.isFinite(v) ? v : null, ok, pts, secs };
        this.cur.answers.set(pid, rec);
        send(ws, { t: 'got' });
        send(this.host, { t: 'ans', ...rec, n: this.cur.answers.size, of: this.players.size });
      }
    });
    ws.addEventListener('close', () => { const p = pid && this.players.get(pid); if (p && p.ws === ws) p.ws = null; });
  }
}

function send(ws, o) { if (!ws) return; try { ws.send(JSON.stringify(o)); } catch (e) {} }
