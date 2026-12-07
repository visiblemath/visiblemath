var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/index.js
var MAX_PLAYERS = 120;
var ROOM_HOURS = 4;
var src_default = {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname.replace(/^\/live/, "");
    if (path === "/new" && req.method === "POST") {
      for (let i = 0; i < 8; i++) {
        const pin = String(1e5 + Math.floor(Math.random() * 9e5));
        const stub = env.ROOM.get(env.ROOM.idFromName(pin));
        const r = await stub.fetch("https://room/init", { method: "POST" });
        if (r.ok) {
          const { token } = await r.json();
          return json({ pin, token });
        }
      }
      return json({ error: "busy" }, 503);
    }
    const c = path.match(/^\/check\/(\d{6})$/);
    if (c) return env.ROOM.get(env.ROOM.idFromName(c[1])).fetch("https://room/check" + url.search);
    const m = path.match(/^\/ws\/(\d{6})$/);
    if (m) {
      if (req.headers.get("Upgrade") !== "websocket") return new Response("Expected WebSocket", { status: 426 });
      return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(req);
    }
    if (path === "/ping") return json({ ok: true });
    return new Response("Not found", { status: 404 });
  }
};
var json = /* @__PURE__ */ __name((o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } }), "json");
var BAD_PART = [
  "fuck",
  "fuk",
  "shit",
  "bitch",
  "cunt",
  "pussy",
  "asshole",
  "ashole",
  "whore",
  "slut",
  "nigg",
  "niga",
  "fagot",
  "faggot",
  "retard",
  "porn",
  "penis",
  "vagina",
  "dildo",
  "boob",
  "horny",
  "motherf",
  "puta",
  "puto",
  "mierda",
  "pendej",
  "verga",
  "chinga",
  "cabron",
  "maricon",
  "culero",
  "pinche",
  "zorra",
  "vergas",
  "gilipoll",
  "cojon"
];
var BAD_WORD = /* @__PURE__ */ new Set([
  "ass",
  "arse",
  "dick",
  "dik",
  "cock",
  "tit",
  "tits",
  "sex",
  "sexy",
  "fag",
  "hoe",
  "cum",
  "nazi",
  "hitler",
  "rape",
  "rapist",
  "piss",
  "crap",
  "damn",
  "hell",
  "kkk",
  "wtf",
  "stfu",
  "fu",
  "pp",
  "poop",
  "butt",
  "nude",
  "naked",
  "killer",
  "culo",
  "cono",
  "joto",
  "pito",
  "mamon",
  "perra",
  "idiota",
  "estupido",
  "tonto",
  "dit",
  "deo",
  "lon",
  "cac",
  "buoi",
  "dm",
  "dmm",
  "dcm",
  "vl",
  "vcl",
  "cl",
  "clgt",
  "cc",
  "dkm",
  "dmcs",
  "ngu"
]);
function norm(s) {
  return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[0@4]/g, (m) => ({ "0": "o", "@": "a", "4": "a" })[m]).replace(/[1!|]/g, "i").replace(/3/g, "e").replace(/[5$]/g, "s").replace(/7/g, "t");
}
__name(norm, "norm");
function nameProblem(name, taken) {
  if (!name) return "empty";
  if (name.length < 2) return "short";
  if (!/\p{L}/u.test(name)) return "letters";
  const n = norm(name), squash = /* @__PURE__ */ __name((s) => s.replace(/(.)\1+/g, "$1"), "squash");
  const joined = n.replace(/[^a-z]/g, ""), words = n.split(/[^a-z]+/).filter(Boolean);
  if (BAD_PART.some((b) => joined.includes(b) || squash(joined).includes(squash(b)))) return "bad";
  if (words.some((w) => BAD_WORD.has(w) || BAD_WORD.has(squash(w))) || BAD_WORD.has(joined)) return "bad";
  const key = joined || n;
  if ([...taken].some((t) => (norm(t).replace(/[^a-z]/g, "") || norm(t)) === key)) return "taken";
  return "";
}
__name(nameProblem, "nameProblem");
var cleanName = /* @__PURE__ */ __name((s) => String(s || "").replace(/[<>&"'`]/g, "").replace(/\s+/g, " ").trim().slice(0, 18), "cleanName");
function parseNum(s) {
  s = String(s ?? "").toLowerCase().replace(/[−–—]/g, "-").replace(/[$%]/g, "").trim();
  s = s.replace(/(\d),(\d{3})(?!\d)/g, "$1$2");
  s = s.replace(/(\d),(\d)/g, "$1.$2");
  s = s.replace(/[a-z]+\.?/g, " ").replace(/\s*\/\s*/g, "/").replace(/\s*-\s*/g, " -").replace(/\s+/g, " ").trim();
  const n = "(\\d+\\.?\\d*|\\.\\d+)";
  let m;
  if (m = s.match(new RegExp(`^(-?)\\s*(\\d+) (\\d+)/(\\d+)$`))) {
    const v = +m[2] + m[3] / m[4];
    return +m[4] ? m[1] ? -v : v : NaN;
  }
  if (m = s.match(new RegExp(`^(-?)\\s*${n}/${n}$`))) {
    const v = m[2] / m[3];
    return +m[3] ? m[1] ? -v : v : NaN;
  }
  if (m = s.match(new RegExp(`^(-?)\\s*${n}$`))) return m[1] ? -m[2] : +m[2];
  return NaN;
}
__name(parseNum, "parseNum");
var sameNum = /* @__PURE__ */ __name((v, a) => Number.isFinite(v) && (Math.abs(v - a) < 1e-9 || Math.round(v * 100) === Math.round(a * 100)), "sameNum");
function points(ok, streak, level, typed) {
  if (!ok) return 0;
  const mult = [1, 1, 1.25, 1.5][level] || 1;
  return Math.round(1e3 * mult) + Math.min(streak - 1, 5) * 100 + (typed ? 200 : 0);
}
__name(points, "points");
var Room = class {
  static {
    __name(this, "Room");
  }
  constructor(ctx, env) {
    this.ctx = ctx;
    this.reset();
  }
  reset() {
    this.token = null;
    this.host = null;
    this.players = /* @__PURE__ */ new Map();
    this.cur = null;
    this.qn = 0;
    this.over = false;
  }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/init") {
      if (this.token) return new Response("taken", { status: 409 });
      this.reset();
      this.token = crypto.randomUUID();
      await this.ctx.storage.setAlarm(Date.now() + ROOM_HOURS * 36e5);
      return json({ token: this.token });
    }
    if (url.pathname === "/check") {
      const ok = !!this.token && !this.over;
      const name = url.searchParams.get("name");
      return json({ ok, name: ok && name != null ? nameProblem(cleanName(name), [...this.players.values()].map((p) => p.name)) : "" });
    }
    if (!this.token) return new Response("No game with that PIN", { status: 404 });
    const role = url.searchParams.get("role");
    if (role === "host" && url.searchParams.get("token") !== this.token) return new Response("Bad host token", { status: 403 });
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    if (role === "host") this.attachHost(server);
    else this.attachPlayer(server);
    return new Response(null, { status: 101, webSocket: client });
  }
  async alarm() {
    this.close("time");
  }
  close(why) {
    for (const p of this.players.values()) {
      try {
        send(p.ws, { t: "bye", why });
        p.ws?.close(1e3, why);
      } catch (e) {
      }
    }
    try {
      this.host?.close(1e3, why);
    } catch (e) {
    }
    this.reset();
  }
  // ---------- host ----------
  attachHost(ws) {
    try {
      this.host?.close(1e3, "replaced");
    } catch (e) {
    }
    this.host = ws;
    this.sendPlayers();
    if (this.cur) send(ws, { t: "resume", qn: this.qn, answers: [...this.cur.answers.values()] });
    ws.addEventListener("message", (e) => {
      let m;
      try {
        m = JSON.parse(e.data);
      } catch (x) {
        return;
      }
      this.onHost(m);
    });
    ws.addEventListener("close", () => {
      if (this.host === ws) this.host = null;
    });
  }
  onHost(m) {
    if (m.t === "q" && m.q && m.key) {
      this.qn++;
      this.cur = { key: m.key, answers: /* @__PURE__ */ new Map(), open: true, typed: m.key.type === "num" };
      const q = { ...m.q, n: this.qn };
      this.cur.q = q;
      for (const p of this.players.values()) send(p.ws, { t: "q", q });
    } else if (m.t === "reveal" && this.cur?.open) {
      this.cur.open = false;
      const list = this.ranked();
      const rank = new Map(list.map((p, i) => [p.pid, i + 1]));
      const k = this.cur.key;
      const top = list.slice(0, 5).map((p) => ({ name: p.name, score: p.score }));
      for (const [pid, p] of this.players) {
        const a = this.cur.answers.get(pid);
        send(p.ws, {
          t: "result",
          answered: !!a,
          ok: !!a?.ok,
          pts: a?.pts || 0,
          streak: p.streak,
          score: p.score,
          rank: rank.get(pid),
          of: list.length,
          right: k.show,
          rightFig: k.showFig || "",
          hint: k.hint || "",
          steps: k.steps || [],
          top
        });
      }
      send(this.host, { t: "scores", list });
    } else if (m.t === "end") {
      const list = this.ranked();
      list.forEach((p, i) => send(this.players.get(p.pid)?.ws, { t: "end", rank: i + 1, of: list.length, score: p.score, top: list.slice(0, 5).map((x) => ({ name: x.name, score: x.score })) }));
      send(this.host, { t: "scores", list, final: true });
      this.over = true;
      this.cur = null;
    } else if (m.t === "kick" && this.players.has(m.pid)) {
      const p = this.players.get(m.pid);
      send(p.ws, { t: "bye", why: "removed" });
      try {
        p.ws?.close(1e3, "removed");
      } catch (e) {
      }
      this.players.delete(m.pid);
      this.sendPlayers();
    } else if (m.t === "close") {
      this.close("ended");
      this.ctx.storage.deleteAlarm();
    }
  }
  ranked() {
    return [...this.players.entries()].map(([pid, p]) => ({ pid, name: p.name, score: p.score, streak: p.streak, right: p.right, done: p.done })).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  }
  sendPlayers() {
    send(this.host, { t: "players", list: this.ranked() });
  }
  // ---------- players ----------
  attachPlayer(ws) {
    let pid = null;
    ws.addEventListener("message", (e) => {
      let m;
      try {
        m = JSON.parse(e.data);
      } catch (x) {
        return;
      }
      if (m.t === "hello") {
        if (m.pid && this.players.has(m.pid)) {
          pid = m.pid;
          const p = this.players.get(pid);
          try {
            if (p.ws !== ws) p.ws?.close(1e3, "replaced");
          } catch (x) {
          }
          p.ws = ws;
          send(ws, { t: "welcome", pid, name: p.name, score: p.score });
          if (this.cur?.open && !this.cur.answers.has(pid)) send(ws, { t: "q", q: this.cur.q });
          else if (this.cur?.open) send(ws, { t: "got" });
          this.sendPlayers();
          return;
        }
        if (this.over) return send(ws, { t: "bye", why: "over" });
        if (this.players.size >= MAX_PLAYERS) return send(ws, { t: "bye", why: "full" });
        const name = cleanName(m.name);
        const bad = nameProblem(name, [...this.players.values()].map((p) => p.name));
        if (bad) return send(ws, { t: "name", why: bad });
        pid = crypto.randomUUID().slice(0, 8);
        this.players.set(pid, { name, ws, score: 0, streak: 0, right: 0, done: 0 });
        send(ws, { t: "welcome", pid, name, score: 0 });
        if (this.cur?.open) send(ws, { t: "q", q: this.cur.q });
        this.sendPlayers();
      } else if (m.t === "answer" && pid && this.cur?.open && !this.cur.answers.has(pid)) {
        const p = this.players.get(pid);
        if (!p) return;
        const k = this.cur.key;
        let v, ok;
        if (k.type === "num") {
          v = parseNum(m.v);
          ok = sameNum(v, k.a);
        } else {
          v = Number.isInteger(m.v) ? m.v : -1;
          ok = v === k.ans;
        }
        p.streak = ok ? p.streak + 1 : 0;
        const pts = points(ok, p.streak, k.level, k.type === "num");
        p.score += pts;
        p.done++;
        if (ok) p.right++;
        const raw = String(m.v ?? "").slice(0, 24);
        const rec = { pid, name: p.name, raw, v: Number.isFinite(v) ? v : null, ok, pts };
        this.cur.answers.set(pid, rec);
        send(ws, { t: "got" });
        send(this.host, { t: "ans", ...rec, n: this.cur.answers.size, of: this.players.size });
      }
    });
    ws.addEventListener("close", () => {
      const p = pid && this.players.get(pid);
      if (p && p.ws === ws) p.ws = null;
    });
  }
};
function send(ws, o) {
  if (!ws) return;
  try {
    ws.send(JSON.stringify(o));
  } catch (e) {
  }
}
__name(send, "send");

// ../../devtools/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../devtools/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-oEEWuJ/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = src_default;

// ../../devtools/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-oEEWuJ/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  Room,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  cleanName,
  middleware_loader_entry_default as default,
  nameProblem,
  parseNum,
  points,
  sameNum
};
//# sourceMappingURL=index.js.map
