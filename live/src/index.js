// VisibleMath Live — tiny game server (Cloudflare Worker + one Durable Object per game).
// Privacy: nicknames and answers live only in memory while the game runs. Nothing is written
// to disk, nothing is logged, and the room is wiped 4 hours after it opens (or when the host ends it).
//
// Routes (the Pages site forwards /live/* here):
//   POST /live/new          -> {pin, token}       host opens a room
//   GET  /live/check/<pin>  -> {ok}               does this game exist and accept players?
//   GET  /live/ws/<pin>     -> WebSocket           ?role=host&token=…  or  ?role=player
//
// Messages (JSON):
//   host -> server   {t:'q', q:{…shown to players…}, key:{type:'mc'|'num', ans|a, level}}
//                    {t:'reveal'}  {t:'end'}  {t:'kick', pid}
//   player -> server {t:'hello', name, pid?}   {t:'answer', v}
//   server -> host   {t:'players', list}  {t:'ans', pid, name, raw, v, ok, n, of}  {t:'scores', list}
//   server -> player {t:'welcome', pid, name}  {t:'q', q}  {t:'got'}  {t:'result', …}  {t:'end', …}  {t:'bye', why}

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
    if (c) return env.ROOM.get(env.ROOM.idFromName(c[1])).fetch('https://room/check');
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

// ---------- answer checking ----------
// Accepts 12.5, 12.50, $12.50, 12,5 (decimal comma), 1,200, 25/2, 12 1/2, -3, −3, "12.5 cups".
export function parseNum(s) {
  s = String(s ?? '').toLowerCase().replace(/[−–—]/g, '-').replace(/[$%]/g, '').trim();
  s = s.replace(/(\d),(\d{3})(?!\d)/g, '$1$2');            // 1,200 -> 1200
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

// accuracy + streak scoring (no speed points)
export function points(ok, streak, level, typed) {
  if (!ok) return 0;
  const mult = [1, 1, 1.25, 1.5][level] || 1;
  return Math.round(1000 * mult) + Math.min(streak - 1, 5) * 100 + (typed ? 200 : 0);
}

export class Room {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.reset();
  }
  reset() {
    this.token = null; this.host = null; this.players = new Map(); this.cur = null; this.qn = 0; this.over = false;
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
    if (url.pathname === '/check') return json({ ok: !!this.token && !this.over });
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
      this.cur = { key: m.key, answers: new Map(), open: true, typed: m.key.type === 'num' };
      const q = { ...m.q, n: this.qn };
      this.cur.q = q;
      for (const p of this.players.values()) send(p.ws, { t: 'q', q });
    } else if (m.t === 'reveal' && this.cur?.open) {
      this.cur.open = false;
      const list = this.ranked();
      const rank = new Map(list.map((p, i) => [p.pid, i + 1]));
      const k = this.cur.key;
      const top = list.slice(0, 5).map(p => ({ name: p.name, score: p.score }));
      for (const [pid, p] of this.players) {
        const a = this.cur.answers.get(pid);
        send(p.ws, { t: 'result', answered: !!a, ok: !!a?.ok, pts: a?.pts || 0, streak: p.streak, score: p.score, rank: rank.get(pid), of: list.length,
          right: k.show, hint: k.hint || '', steps: k.steps || [], top });
      }
      send(this.host, { t: 'scores', list });
    } else if (m.t === 'end') {
      const list = this.ranked();
      list.forEach((p, i) => send(this.players.get(p.pid)?.ws, { t: 'end', rank: i + 1, of: list.length, score: p.score, top: list.slice(0, 5).map(x => ({ name: x.name, score: x.score })) }));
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
    return [...this.players.entries()].map(([pid, p]) => ({ pid, name: p.name, score: p.score, streak: p.streak, right: p.right, done: p.done }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  }
  sendPlayers() { send(this.host, { t: 'players', list: this.ranked() }); }

  // ---------- players ----------
  attachPlayer(ws) {
    let pid = null;
    ws.addEventListener('message', e => {
      let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.t === 'hello') {
        if (m.pid && this.players.has(m.pid)) {               // reconnect (phone slept, page reloaded)
          pid = m.pid; const p = this.players.get(pid);
          try { if (p.ws !== ws) p.ws?.close(1000, 'replaced'); } catch (x) {}
          p.ws = ws; send(ws, { t: 'welcome', pid, name: p.name, score: p.score });
          if (this.cur?.open && !this.cur.answers.has(pid)) send(ws, { t: 'q', q: this.cur.q });
          else if (this.cur?.open) send(ws, { t: 'got' });
          this.sendPlayers(); return;
        }
        if (this.over) return send(ws, { t: 'bye', why: 'over' });
        if (this.players.size >= MAX_PLAYERS) return send(ws, { t: 'bye', why: 'full' });
        let name = String(m.name || '').replace(/[<>&"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 18);
        if (!name) return send(ws, { t: 'bye', why: 'name' });
        const taken = new Set([...this.players.values()].map(p => p.name.toLowerCase()));
        if (taken.has(name.toLowerCase())) { let i = 2; while (taken.has(`${name} ${i}`.toLowerCase())) i++; name = `${name} ${i}`; }
        pid = crypto.randomUUID().slice(0, 8);
        this.players.set(pid, { name, ws, score: 0, streak: 0, right: 0, done: 0 });
        send(ws, { t: 'welcome', pid, name, score: 0 });
        if (this.cur?.open) send(ws, { t: 'q', q: this.cur.q });
        this.sendPlayers();
      } else if (m.t === 'answer' && pid && this.cur?.open && !this.cur.answers.has(pid)) {
        const p = this.players.get(pid); if (!p) return;
        const k = this.cur.key;
        let v, ok;
        if (k.type === 'num') { v = parseNum(m.v); ok = sameNum(v, k.a); }
        else { v = Number.isInteger(m.v) ? m.v : -1; ok = v === k.ans; }
        p.streak = ok ? p.streak + 1 : 0;
        const pts = points(ok, p.streak, k.level, k.type === 'num');
        p.score += pts; p.done++; if (ok) p.right++;
        const raw = String(m.v ?? '').slice(0, 24);
        const rec = { pid, name: p.name, raw, v: Number.isFinite(v) ? v : null, ok, pts };
        this.cur.answers.set(pid, rec);
        send(ws, { t: 'got' });
        send(this.host, { t: 'ans', ...rec, n: this.cur.answers.size, of: this.players.size });
      }
    });
    ws.addEventListener('close', () => { const p = pid && this.players.get(pid); if (p && p.ws === ws) p.ws = null; });
  }
}

function send(ws, o) { if (!ws) return; try { ws.send(JSON.stringify(o)); } catch (e) {} }
