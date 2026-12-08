// VisibleMath Live — host engine for /game (the teacher's board).
// Reads every tool's question bank through VM.register (see CLAUDE.md "game socket"): each chosen tool page
// is opened in a hidden iframe and its gen()/ticket() are used directly. No tool page needs game code.
// Better-than-Kahoot ideas: answers are checked on the server (no peeking), wrong choices are real
// student mistakes so the board shows WHICH mistake the class made + the worked steps, typed answers,
// adaptive Mild/Medium/Spicy, speed points (500–1,000 per correct answer, faster = more; can be switched to accuracy only) + streak bonus, ELL read-aloud + Spanish words,
// and an end-of-class report (student × question) as CSV / print. Nothing is stored after the game.
(() => {
  const ROOT = '../';
  const $ = id => document.getElementById(id);
  const esc = VM.esc;
  const LV = ['', 'Mild', 'Medium', 'Spicy'];
  const LETTERS = 'ABCD';
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const sameNum = (v, a) => Number.isFinite(v) && (Math.abs(v - a) < 1e-9 || Math.round(v * 100) === Math.round(a * 100));
  const clip = s => { s = String(s); return s.length > 14 ? s.slice(0, 13) + '…' : s; };
  // A typed wrong answer that is not one of the tool's 3 known mistakes: name the pattern only when it is clear.
  // Prefixed "Likely" because it is a guess from the number alone; '' = no clear pattern (the card then says "Ask…").
  // Numbers printed in the question ("5/8 cup", "$80", "12 cups"), as [text, value]: a typed answer that IS one of them,
  // or one of them combined with another, is the classic "grab the numbers and do something" mistake.
  // A mixed number "4 1/2" is ONE number (4.5); its parts (4, 1/2) are kept apart as "part" entries, so 0.5 reads as
  // "used only the 1/2 of 4 1/2", never as "copied 1/2" (class test 2: the report blamed a 1/2 the question did not have).
  function qNums(text) {
    const out = [], add = (t, v, of) => { if (Number.isFinite(v) && !out.some(o => sameNum(o.v, v) && !o.of === !of)) out.push({ t, v, of }); };
    const re = /(?<![\w.\/])(\d+(?:\.\d+)?)(?:\s+(\d+)\/(\d+)|\/(\d+))?(?![\w.]*\d)(?![a-z])/gi;   // not "4th" or "40x"
    for (const m of String(text || '').replace(/(\d),(\d{3})/g, '$1$2').matchAll(re)) {
      if (m[2]) { const f = `${m[2]}/${m[3]}`; add(m[0], +m[1] + m[2] / m[3], ''); add(f, m[2] / m[3], m[0]); add(m[1], +m[1], m[0]); }
      else add(m[0], m[4] ? m[1] / m[4] : +m[1], '');
    }
    return out.slice(0, 10);
  }
  // the "grab the numbers" guesses: copy one, or combine two with + − × ÷ (whole numbers first, then mixed-number parts)
  function numGuess(v, u, ns) {
    const full = ns.filter(n => !n.of), parts = ns.filter(n => n.of);
    const own = full.find(n => sameNum(v, n.v));
    if (own) return `Likely copied ${u}${own.t} from the question instead of solving.`;
    const op = list => {
      for (const x of list) for (const y of list) {
        if (x === y || x.v === 1 || y.v === 1 || x.of && x.of === y.of) continue;
        if (sameNum(v, x.v * y.v)) return [x, y, `multiplied ${x.t} × ${y.t}`];
        if (y.v && sameNum(v, x.v / y.v)) return [x, y, `divided ${x.t} ÷ ${y.t}`];
        if (x.v > y.v && sameNum(v, x.v - y.v)) return [x, y, `subtracted ${x.t} − ${y.t}`];
      }
      return null;
    };
    let r = op(full);
    if (r) return `Likely ${r[2]}. Check which operation the story needs, and which numbers go together.`;
    const p = parts.find(n => sameNum(v, n.v));
    if (p) return `Likely used only the ${p.t} of ${p.of}. A mixed number is ONE number: ${p.of} = ${VM.num(full.find(n => n.t === p.of).v)}.`;
    r = op(full.concat(parts));
    if (r) { const m = [r[0], r[1]].find(n => n.of); return `Likely ${r[2]}: that drops part of ${m.of}. Change ${m.of} to one number (${VM.num(full.find(n => n.t === m.of).v)}) first.`; }
    const fr = full.find(n => /^\d+\/\d+$/.test(n.t) && n.t.split('/').some(x => sameNum(v, +x)));   // 8 from "5/8"
    if (fr) return `Likely used one part of the fraction ${fr.t}. Use the whole fraction.`;
    return '';
  }
  function guessWhy(v, a, unit, text) {
    if (!Number.isFinite(v) || !Number.isFinite(a) || a === 0) return '';
    const u = unit === 'dollars' ? '$' : '', d = Math.abs(v - a);
    if (sameNum(v, -a)) return 'Likely a sign slip: the size is right, the sign is not.';
    if ([10, 100, 1000, 0.1, 0.01, 0.001].some(f => sameNum(v, a * f))) return 'Likely a decimal-point slip: the digits are right, the place value is not.';
    const g = numGuess(v, u, qNums(text));
    if (g) return g;
    if (sameNum(v, a * 2) || sameNum(v, a / 2)) return 'Likely doubled or halved by mistake: check if you multiplied or divided by 2.';
    if (sameNum(d, 1) || sameNum(d, 10) || sameNum(d, 100)) return `Likely an adding or carrying slip: off by exactly ${u}${VM.num(d)}.`;
    if (d / Math.abs(a) <= 0.05) return 'Very close: likely a small arithmetic or rounding slip. Redo the last step.';
    const dig = x => String(Math.abs(x)).replace('.', '').split('').sort().join('');
    if (Number.isInteger(v) && Number.isInteger(a) && Math.abs(v) >= 10 && dig(v) === dig(a)) return 'Likely swapped digits: same digits, wrong order.';
    return '';
  }
  // answers students TYPED: same format as the answer key; absurd sizes shown compact (−1T) so they never stretch the report
  const fmtAns = (v, unit) => Math.abs(v) >= 1e6
    ? new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(v).replace(/^-/, '−') + (unit && unit !== 'dollars' ? ' ' + unit : '')
    : fmt(v, unit);
  // 9/8 = 1.125 would show as "1.13": a typed fraction that does not fit in 2 decimals is shown as the student typed it
  const typedLabel = (a, unit) => /^\s*-?\s*\d+(\s+\d+)?\s*\/\s*\d+\s*$/.test(a.raw || '') && Math.abs(a.v * 100 - Math.round(a.v * 100)) > 1e-9
    ? a.raw.trim().replace(/\s+/g, ' ').replace(/^-/, '−') + (unit && unit !== 'dollars' ? ' ' + unit : '')
    : fmtAns(a.v, unit);
  const fmt = (v, unit) => unit === 'dollars' ? (v < 0 ? '−' : '') + VM.money(Math.abs(v)) : VM.num(v).replace(/^-/, '−') + (unit ? ' ' + unit : '');

  const S = {
    catalog: [], chosen: new Set(),
    o: { n: 10, style: 'mix', level: 1, adapt: true, timer: 60, vocab: true, speed: true },
    banks: [], order: [], pin: '', token: '', ws: null, players: [],
    level: 1, qi: 0, cur: null, log: [], asked: [], timer: null, left: 0, ended: false, retry: 0,
    alias: new Map()   // pid → "Student 07" (numbered in join order, so the number says nothing about the score)
  };

  // ---------- names: real or "Student 07" (Hide names = demo / principal mode) ----------
  // Every name on the board is printed as both spans; body.vm-anon shows only the alias (CSS in game.css).
  function alias(p) {
    if (!S.alias.has(p.pid)) S.alias.set(p.pid, 'Student ' + String(S.alias.size + 1).padStart(2, '0'));
    return S.alias.get(p.pid);
  }
  const nameHTML = p => `<span class="nm-r">${esc(p.name)}</span><span class="nm-a">${alias(p)}</span>`;
  // animal avatar given by the server (Southwest animals first); same animal everywhere: lobby, board, podium, report, phone
  const avHTML = (p, size = 28) => window.VMA && p.av ? VMA.svg(p.av, p.avv || 0, { size }) : '';
  const avName = p => window.VMA && p.av ? VMA.name(p.av, p.avv || 0) : '';
  const anon = () => document.body.classList.contains('vm-anon');
  function setAnon(on) {
    document.body.classList.toggle('vm-anon', on);
    document.querySelectorAll('.anonbtn').forEach(b => { b.setAttribute('aria-pressed', on); b.textContent = on ? 'Show names' : 'Hide names'; });
    try { localStorage.setItem('vm-anon', on ? '1' : ''); } catch (e) {}
  }

  // ---------- screens ----------
  const SCREENS = ['setup', 'lobby', 'play', 'reveal', 'end'];
  function show(name) {
    SCREENS.forEach(s => $(s).classList.toggle('hidden', s !== name));
    document.body.classList.toggle('ingame', name !== 'setup');
    scrollTo(0, 0);
  }

  // ---------- setup: tool list comes from the homepage's `grades` array ----------
  // ---------- 1. choose tools: search, grade filter, selection summary, last selection ----------
  // Catalog = the homepage `grades` array (href, title, std, kw, desc). Search matches standard codes (6.RP.A.3, 7.NS,
  // 8.G.B), titles, descriptions, keywords, grade ("grade 7", "g7") and common concept words (CONCEPTS).
  // Hidden tools stay selected: filters never change the selection. Last selection lives in localStorage only.
  // Search + domains are shared with the homepage catalog: VM.search in assets/vm.js (one matcher, no drift).
  const { DOMAINS, domOf, norm } = VM.search;
  const matches = (t, q) => VM.search.match(t, q);
  const STORE = 'vm-game-last';
  const F = { q: '', grade: 0, dom: '' };
  const RECENT = 'vm-game-recent';
  async function loadCatalog() {
    try {
      S.catalog.push(...(await VM.catalog(ROOT)).map(({ ways, ...t }) => t));
    } catch (e) {}
    if (!S.catalog.length) { $('picks').innerHTML = '<p class="err">Could not load the tool list. Refresh the page.</p>'; return; }
    const doms = Object.keys(DOMAINS).filter(d => S.catalog.some(t => t.std.some(c => domOf(c) === d)));
    $('fdom').innerHTML = doms.map(d => `<button type="button" class="lvl" data-v="${d}" aria-pressed="false" title="${DOMAINS[d]}" aria-label="${d}: ${DOMAINS[d]}"><b>${d}</b><span class="dn"> ${DOMAINS[d]}</span></button>`).join('');
    $('picks').innerHTML = [6, 7, 8].map(g => {
      const ts = S.catalog.filter(t => t.grade === g);
      return ts.length ? `<section class="pgrp" data-g="${g}"><h3 style="margin-top:14px">Grade ${g}</h3><div class="pickgrid">${ts.map(t => `<button type="button" class="pick" aria-pressed="false" data-h="${esc(t.href)}" data-g="${g}">${t.std.map(s => `<span class="tag">AZ ${esc(s)}</span>`).join(' ')}<b>${esc(t.title)}</b>${t.desc ? `<span class="pdesc">${esc(t.desc)}</span>` : ''}</button>`).join('')}</div></section>` : '';
    }).join('');
    const want = new URLSearchParams(location.search).get('tool');   // /game/?tool=grade-7/unit-rate/
    if (want) { const b = [...document.querySelectorAll('.pick')].find(b => b.dataset.h.startsWith(want.replace(/index\.html$/, ''))); if (b) togglePick(b); }
    showLast(); showRecent(); filter(); summary();
  }
  function filter() {
    let n = 0;
    document.querySelectorAll('#picks .pick').forEach(b => {
      const t = S.catalog.find(x => x.href === b.dataset.h);
      const show = (!F.grade || t.grade === F.grade) && (!F.dom || t.std.some(c => domOf(c) === F.dom)) && matches(t, F.q);
      b.hidden = !show; if (show) n++;
    });
    document.querySelectorAll('#picks .pgrp').forEach(g => { g.hidden = !g.querySelector('.pick:not([hidden])'); });
    const filtered = !!(F.q.trim() || F.grade || F.dom);
    $('fempty').hidden = n > 0;
    $('fclear').hidden = !F.q;
    $('fcount').textContent = filtered ? `${n} of ${S.catalog.length} tools shown` : `${S.catalog.length} tools`;
    $('fbulk').hidden = !filtered || !n;
    bulkState();
  }
  // one-tap helpers for the tools now shown; tools hidden by the filters keep their selection
  const shownPicks = () => [...document.querySelectorAll('#picks .pick:not([hidden])')];
  function bulkState() {
    const v = shownPicks(), on = v.filter(b => b.getAttribute('aria-pressed') === 'true').length;
    $('fselall').textContent = `Select shown (${v.length})`; $('fselall').disabled = !v.length || on === v.length;
    $('fclrall').textContent = 'Clear shown'; $('fclrall').disabled = !on;
  }
  function bulk(on) {
    const v = shownPicks(); v.forEach(b => setPick(b, on)); summary(); bulkState();
    $('fcount').textContent = `${on ? 'Selected' : 'Cleared'} ${v.length} shown tool${v.length > 1 ? 's' : ''}. ${S.chosen.size} chosen in all.`;
  }
  function setDom(d) {
    F.dom = F.dom === d ? '' : d;   // tap again to turn it off
    $('fdom').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === F.dom));
    filter();
  }
  function setGrade(g) {
    F.grade = g;
    $('fgrade').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.v === g));
    filter();
  }
  function resetFilters() { $('fq').value = ''; F.q = ''; F.dom = ''; $('fdom').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', 'false')); setGrade(0); $('fq').focus(); }
  function setPick(b, on) {
    b.setAttribute('aria-pressed', on);
    on ? S.chosen.add(b.dataset.h) : S.chosen.delete(b.dataset.h);
  }
  function togglePick(b) { setPick(b, b.getAttribute('aria-pressed') !== 'true'); summary(); bulkState(); }
  // live summary: tools, questions per tool, estimated time (answering + the review after each question)
  function estMinutes() {
    const answer = S.o.timer ? S.o.timer * 0.6 : 40, review = 25;      // seconds; most classes answer well before the buzzer
    return Math.max(1, Math.round(S.o.n * (answer + review) / 60));
  }
  function summary() {
    const k = S.chosen.size, n = S.o.n;
    $('open').disabled = !k;
    $('chosenN').textContent = k ? `${k} tool${k > 1 ? 's' : ''} chosen` : 'Choose at least 1 tool.';
    $('chosenEst').textContent = k ? `${n} questions${k > 1 ? ` (≈ ${Math.max(1, Math.round(n / k))} per tool)` : ''} · about ${estMinutes()} min` : '';
    const warn = !k ? '' : k > n ? `More tools than questions: ${k - n} tool${k - n > 1 ? 's' : ''} will get no question. Add questions or choose fewer tools.`
      : estMinutes() > 20 ? 'Long for a quick class activity. Try 5–10 questions or a shorter timer.' : '';
    $('chosenWarn').textContent = warn;
  }
  // last selection (this browser only): saved when a game opens, offered back as one tap
  function readLast() { try { const v = JSON.parse(localStorage.getItem(STORE) || 'null'); return v && Array.isArray(v.tools) ? v : null; } catch (e) { return null; } }
  function saveLast() { try { localStorage.setItem(STORE, JSON.stringify({ tools: [...S.chosen], at: Date.now() })); } catch (e) {} }
  function showLast() {
    const last = readLast(), b = $('flast');
    const tools = last ? last.tools.filter(h => S.catalog.some(t => t.href === h)) : [];
    b.hidden = !tools.length;
    if (!tools.length) return;
    const names = tools.map(h => S.catalog.find(t => t.href === h).title.split(':')[0]);
    b.textContent = `↺ Use last selection (${tools.length}): ${names.slice(0, 2).join(', ')}${names.length > 2 ? '…' : ''}`;
    b.title = 'Last game on this device: ' + names.join(' · ');
    b.dataset.tools = JSON.stringify(tools);
  }
  // recent games (this browser only): class-level % correct per tool, no names. Tools under 60% are offered for re-teach.
  function readRecent() { try { const v = JSON.parse(localStorage.getItem(RECENT) || 'null'); return v && Array.isArray(v.games) ? v : { games: [] }; } catch (e) { return { games: [] }; } }
  function saveRecent() {
    if (S.recentSaved || !S.log || !S.log.length) return;
    S.recentSaved = true;
    const tools = S.banks.map(b => {
      const qs = S.log.filter(q => q.b === b), given = qs.reduce((n, q) => n + q.answers.size, 0);
      return { h: b.href, right: qs.reduce((n, q) => n + [...q.answers.values()].filter(a => a.ok).length, 0), given };
    }).filter(t => t.given);
    if (!tools.length) return;
    const r = readRecent(), cut = Date.now() - 30 * 864e5;
    r.games = [{ at: Date.now(), tools }, ...r.games.filter(g => g.at > cut)].slice(0, 8);
    try { localStorage.setItem(RECENT, JSON.stringify(r)); } catch (e) {}
  }
  function weakTools() {
    const r = readRecent(), cut = Date.now() - 14 * 864e5, m = new Map();
    r.games.filter(g => g.at > cut).forEach(g => g.tools.forEach(x => {
      const t = S.catalog.find(c => c.href === x.h); if (!t) return;
      const a = m.get(t) || { right: 0, given: 0 }; a.right += x.right; a.given += x.given; m.set(t, a);
    }));
    return [...m].map(([t, a]) => ({ t, rate: a.right / a.given, given: a.given })).filter(w => w.given >= 4 && w.rate < 0.6).sort((a, b) => a.rate - b.rate);
  }
  function showRecent() {
    const r = readRecent(), w = weakTools(), box = $('frecent');
    const newest = r.games.reduce((m, g) => Math.max(m, g.at), 0);
    box.hidden = !w.length || (r.dismissed || 0) >= newest;
    if (box.hidden) return;
    const clusters = t => [...new Set(t.std.map(c => c.split('.').slice(0, 2).join('.')))].join(', ');
    $('frecentList').innerHTML = w.slice(0, 4).map(x => `<li><b>${esc(clusters(x.t))}</b> · ${esc(x.t.title.split(':')[0])} · <span class="lwarn">${Math.round(100 * x.rate)}% correct</span></li>`).join('');
    $('frecentGo').textContent = `Add ${Math.min(w.length, 4)} to this game`;
    $('frecentGo').dataset.tools = JSON.stringify(w.slice(0, 4).map(x => x.t.href));
  }
  function useRecent() {
    const tools = JSON.parse($('frecentGo').dataset.tools || '[]');
    document.querySelectorAll('#picks .pick').forEach(b => { if (tools.includes(b.dataset.h)) setPick(b, true); });
    summary(); bulkState();
    $('fcount').textContent = `Added ${tools.length} tool${tools.length > 1 ? 's' : ''} to re-teach. Tip: start level Mild.`;
  }
  function hideRecent() {
    const r = readRecent(); r.dismissed = Date.now();
    try { localStorage.setItem(RECENT, JSON.stringify(r)); } catch (e) {}
    $('frecent').hidden = true;
  }
  function useLast() {
    const tools = JSON.parse($('flast').dataset.tools || '[]');
    document.querySelectorAll('#picks .pick').forEach(b => setPick(b, tools.includes(b.dataset.h)));
    summary(); bulkState();
    $('fcount').textContent = `Last selection loaded: ${tools.length} tool${tools.length > 1 ? 's' : ''}.`;
  }
  function chips(id, key, cast) {
    const el = $(id);
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      S.o[key] = cast(b.dataset.v);
      summary();
    });
  }

  // ---------- question banks: open each tool in a hidden iframe and borrow its gen()/ticket() ----------
  function loadBank(t) {
    return new Promise((res, rej) => {
      const f = document.createElement('iframe');
      f.className = 'bank'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.title = 'question bank';
      const to = setTimeout(() => rej(new Error(t.title)), 20000);
      f.onload = () => {
        const poll = () => {
          let reg; try { reg = f.contentWindow.VM && f.contentWindow.VM.tools[0]; } catch (e) {}
          if (!reg) return setTimeout(poll, 100);
          clearTimeout(to);
          const d = f.contentDocument;
          const vocab = [...d.querySelectorAll('.vocab .v')].map(v => [
            (v.querySelector('h3') || {}).textContent || '',
            ((v.querySelector('.es') || {}).textContent || '').replace(/^\s*Español:\s*/, '').trim(),
            (v.querySelector('p') || {}).textContent || '']).filter(w => w[0]);
          res({ ...t, gen: reg.gen, ticket: reg.ticket, vocab });
        };
        poll();
      };
      f.src = ROOT + t.href + '#student';
      document.body.appendChild(f);
    });
  }

  // ---------- open the room ----------
  async function openGame() {
    saveLast();
    $('open').disabled = true; $('setupErr').textContent = '';
    $('open').textContent = 'Loading questions…';
    try {
      const picked = S.catalog.filter(t => S.chosen.has(t.href));
      S.banks = [];
      for (const t of picked) S.banks.push(await loadBank(t));
    } catch (e) {
      $('setupErr').textContent = 'Could not load questions from: ' + e.message; $('open').disabled = false; $('open').textContent = 'Open game'; return;
    }
    $('open').textContent = 'Opening game…';
    try {
      const r = await fetch('/live/new', { method: 'POST' });
      if (!r.ok) throw new Error(r.status);
      Object.assign(S, await r.json());
    } catch (e) {
      $('setupErr').textContent = 'The live game server is not reachable right now. Check your internet, or try again in a minute.';
      $('open').disabled = false; $('open').textContent = 'Open game'; return;
    }
    S.level = S.o.level; S.recentSaved = false; S.log = []; S.qi = 0; S.ended = false;
    const pinTxt = S.pin.slice(0, 3) + ' ' + S.pin.slice(3);        // "703 361": easier to read from the back row
    $('pin').textContent = pinTxt; $('pin').setAttribute('aria-label', 'Session PIN ' + S.pin.split('').join(' '));
    $('pin2').textContent = pinTxt; $('qrPin').textContent = 'PIN ' + pinTxt;
    const join = location.origin + '/join/?code=' + S.pin;
    S.join = join;
    $('joinurl').textContent = $('joinurlEs').textContent = location.host + '/join';
    $('joinlink').href = join;
    try { const svg = qrSVG(join); $('qrcode').innerHTML = svg; $('qrBig').innerHTML = svg; } catch (e) { $('qr').hidden = true; }
    $('lobbyTools').textContent = S.banks.map(b => b.title).join(' · ');
    connect();
    show('lobby');
  }

  // pretty QR: round dots, rounded red eyes, VM badge in the middle (level H keeps it scannable)
  function qrSVG(text) {
    const qr = qrcode(0, 'H'); qr.addData(text); qr.make();
    const n = qr.getModuleCount(), m = 3, W = n + 2 * m;
    const eye = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
    let L = Math.floor(n * 0.22); if (L % 2 === 0) L++;
    const lo = (n - L) / 2, logo = (r, c) => r >= lo - 0.5 && r < lo + L + 0.5 && c >= lo - 0.5 && c < lo + L + 0.5;
    let dots = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++)
      if (qr.isDark(r, c) && !eye(r, c) && !logo(r, c)) dots += `M${c + m + 0.5} ${r + m + 0.08}a.42 .42 0 1 1 0 .84a.42 .42 0 1 1 0-.84z`;
    const eyes = [[0, 0], [0, n - 7], [n - 7, 0]].map(([r, c]) =>
      `<rect x="${c + m + 0.5}" y="${r + m + 0.5}" width="6" height="6" rx="1.9" fill="none" stroke="var(--mark)" stroke-width="1"/><rect x="${c + m + 2}" y="${r + m + 2}" width="3" height="3" rx="0.9" fill="var(--ink)"/>`).join('');
    const x = lo + m, cx = x + L / 2;
    const badge = `<rect x="${x}" y="${x}" width="${L}" height="${L}" rx="${L * 0.24}" fill="var(--mark)"/><text x="${cx}" y="${cx + L * 0.17}" text-anchor="middle" font-family="Lexend,system-ui,sans-serif" font-weight="800" font-size="${L * 0.48}" fill="#fff">VM</text>`;
    return `<svg viewBox="0 0 ${W} ${W}" role="img" aria-label="QR code to join the session"><rect width="${W}" height="${W}" rx="3" fill="#fff"/><path d="${dots}" fill="var(--ink)"/>${eyes}${badge}</svg>`;
  }

  function connect() {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/live/ws/${S.pin}?role=host&token=${S.token}`);
    S.ws = ws;
    ws.onopen = () => { S.retry = 0; status(''); };
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } onMsg(m); };
    ws.onclose = () => {
      if (S.ws !== ws || S.ended && S.final) return;
      status('Reconnecting…');
      setTimeout(connect, Math.min(1000 * 2 ** S.retry++, 8000));
    };
  }
  const send = o => { try { S.ws.send(JSON.stringify(o)); } catch (e) {} };
  function status(t) { $('status').textContent = t; $('status').hidden = !t; }

  function onMsg(m) {
    if (m.t === 'players') { S.players = m.list; S.players.forEach(alias); renderPlayers(); }
    else if (m.t === 'ans' && S.cur && S.cur.closed) { S.cur.answers.set(m.pid, m); tally(S.cur); }   // late answer: count it in the report
    else if (m.t === 'resume' && S.cur && Array.isArray(m.answers)) {   // host reconnected: answers sent while it was away
      m.answers.forEach(a => S.cur.answers.set(a.pid, a));
      if (S.cur.closed) tally(S.cur); else $('answered').textContent = `${S.cur.answers.size} / ${S.players.length} answered`;
    }
    else if (m.t === 'ans' && S.cur && !S.cur.closed) {
      S.cur.answers.set(m.pid, m);
      $('answered').textContent = `${m.n} / ${m.of} answered`;
      if (m.n >= m.of) setTimeout(() => { if (S.cur && !S.cur.closed) reveal(); }, 700);
    }
    else if (m.t === 'scores') { S.players = m.list; if (m.final) { S.final = m.list; renderEnd(); } else renderBoard(m.list); }
  }

  function renderPlayers() {
    const n = S.players.length;
    $('pcount').textContent = n === 1 ? '1 player' : `${n} players`;
    $('players').innerHTML = S.players.map(p => `<button type="button" class="pl" data-pid="${esc(p.pid)}" title="Remove ${esc(p.name)}">${avHTML(p, 30)}<span>${nameHTML(p)}</span></button>`).join('') || '<span class="small">Waiting for students to join…</span>';
    $('start').disabled = !n;
    if (S.cur && !S.cur.closed) $('answered').textContent = `${S.cur.answers.size} / ${n} answered`;
  }

  // ---------- questions ----------
  function nextBank() {
    if (!S.order.length) S.order = shuffle(S.banks.map((_, i) => i));
    return S.banks[S.order.pop()];
  }
  function goodItem(it) {
    return it && Number.isFinite(it.a) && Array.isArray(it.wrong) && it.wrong.length === 3 && it.wrong.every(Number.isFinite) &&
      new Set([it.a, ...it.wrong].map(v => Math.round(v * 100))).size === 4 &&
      it.wrong.some(w => Number.isInteger(w) === Number.isInteger(it.a));   // never the only whole number / only decimal
  }
  function makeQ(b = nextBank()) {
    const lv = S.level;
    if (b.ticket && S.o.style !== 'type' && Math.random() < 0.25) {
      try {
        let t = VM.pick(b.ticket());
        const idx = shuffle(t.opts.map((_, i) => i));
        // picture answers labelled "Graph A"…: after shuffling, rename so the letter matches the position
        if (t.optFigs && t.opts.every(o => /^\S+(\s\S+)?\s[A-D]$/.test(o))) {
          t = { ...t, opts: t.opts.map((o, i) => o.replace(/[A-D]$/, LETTERS[idx.indexOf(i)])) };
        }
        return { b, lv, kind: 'mc', text: t.q, fig: t.fig || '', unit: '', choices: idx.map(i => t.opts[i]), choiceFigs: t.optFigs ? idx.map(i => t.optFigs[i] || '') : null,
          ans: idx.indexOf(t.ans), show: t.opts[t.ans], showFig: t.optFigs ? t.optFigs[t.ans] || '' : '', hint: t.hint || '', steps: t.steps || [], wrongVals: [], why: [],
          whyC: t.why ? idx.map(i => t.why[i] || '') : null, tips: t.tips || [] };
      } catch (e) {}
    }
    let it;
    for (let i = 0; i < 20 && !goodItem(it); i++) { try { it = b.gen(lv); } catch (e) { it = null; } }
    if (!goodItem(it)) return null;
    const typed = S.o.style === 'type' || (S.o.style === 'mix' && Math.random() < 0.4);
    const unit = it.unit || '';
    const q = { b, lv, text: it.q, fig: it.fig || '', unit, show: fmt(it.a, unit), hint: it.hint || '', steps: it.steps || [], a: it.a, wrongVals: it.wrong, why: it.why || [], tips: it.tips || [] };
    if (typed) return { ...q, kind: 'num' };
    const vals = shuffle([it.a, ...it.wrong]);
    return { ...q, kind: 'mc', vals, choices: vals.map(v => fmt(v, unit)), ans: vals.indexOf(it.a), whyC: vals.map(v => v === it.a ? '' : q.why[it.wrong.indexOf(v)] || '') };
  }

  // ---------- variety rule: no two questions of the same style in one session ----------
  // Same topic is fine, same template is not: "90 of the 360 students ride the bus…" then "63 of the 140 students ride
  // the bus…" (class test 2, Q8 + Q9) is one question asked twice. Style = the words of the question with every number
  // taken out; two questions whose word sets overlap ≥ 70% share a style. Try the same tool for another template first,
  // then other tools. Only if the tools have no new template left, a repeat is allowed, and then it must LOOK different
  // (typed answer vs. multiple choice).
  const styleOf = t => new Set(String(t).toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(w => w.length > 2));
  function sameStyle(a, b) {
    let n = 0; a.forEach(w => { if (b.has(w)) n++; });
    return n / Math.max(1, a.size + b.size - n) >= 0.7;
  }
  function nextQuestion() {
    let first = nextBank(), q = null, alt = null;
    for (let i = 0; i < 24; i++) {
      const c = makeQ(i < 8 ? first : nextBank());
      if (!c) continue;
      c.style = styleOf(c.text);
      const dup = S.asked.filter(p => sameStyle(p.style, c.style));
      if (!dup.length) { q = c; break; }
      if (!alt && dup.every(p => p.kind !== c.kind)) alt = c;   // same template, different look: last resort
    }
    q = q || alt;
    if (q) S.asked.push({ style: q.style, kind: q.kind });
    return q;
  }
  // test hook (tests/check-report.mjs): plan n sessions' questions with the real rule, then restore the state
  window.__vmLive = { sample(n) {
    const keep = { asked: S.asked, order: S.order.slice(), level: S.level }, out = [];
    S.asked = [];
    for (let i = 0; i < n; i++) { const q = nextQuestion(); if (q) out.push({ text: q.text, kind: q.kind, tool: q.b.title }); }
    Object.assign(S, keep);
    return out;
  } };
  function ask() {
    const q = nextQuestion();
    if (!q) { alert('A tool did not give a good question. Try other tools.'); return; }
    S.qi++;
    S.cur = { ...q, n: S.qi, answers: new Map(), closed: false };
    send({
      t: 'q',
      q: { text: q.text, fig: q.fig, choices: q.kind === 'mc' ? q.choices : null, choiceFigs: q.choiceFigs || null, typed: q.kind === 'num', unit: q.unit, level: q.lv, tool: q.b.title, vocab: S.o.vocab ? q.b.vocab : [], total: S.o.n, time: S.o.timer, speed: S.o.speed },
      key: q.kind === 'mc' ? { type: 'mc', ans: q.ans, level: q.lv, show: q.show, showFig: q.showFig || '', hint: q.hint, steps: q.steps, tips: q.tips, whyC: q.whyC || [] } : { type: 'num', a: q.a, level: q.lv, show: q.show, hint: q.hint, steps: q.steps, tips: q.tips, wrong: q.wrongVals, why: q.why }
    });
    renderQ();
    show('play');
  }

  function figHTML(f) { return f ? `<div class="qfig big2">${f}</div>` : ''; }
  function renderQ() {
    const q = S.cur;
    $('qn').textContent = `Question ${q.n} of ${S.o.n}`;
    $('qlv').textContent = LV[q.lv]; $('qlv').className = 'lvlbadge l' + q.lv;
    $('qtool').textContent = q.b.title;
    $('qbody').innerHTML = `<p class="qtext">${esc(q.text)}</p>${figHTML(q.fig)}` + (q.kind === 'mc'
      ? `<div class="ch">${q.choices.map((c, i) => `<div class="c${q.choiceFigs ? ' pic' : ''}"><span class="k">${LETTERS[i]}</span>${q.choiceFigs ? `<span class="cfig">${q.choiceFigs[i]}</span>` : ''}<span class="lab">${esc(c)}</span></div>`).join('')}</div>`
      : `<p class="typed">Type your answer on your device${q.unit ? ` (in ${esc(q.unit)})` : ''}. Fractions like 1/2 are OK.</p>`);
    $('answered').textContent = `0 / ${S.players.length} answered`;
    clearInterval(S.timer);
    if (S.o.timer) {
      S.left = S.o.timer; tick();
      S.timer = setInterval(() => { S.left--; tick(); if (S.left <= 0) reveal(); }, 1000);
    } else $('timer').textContent = '';
  }
  function tick() { $('timer').textContent = S.left > 0 ? S.left : '0'; $('timer').classList.toggle('low', S.left <= 10); }

  // ---------- reveal: what did the class do, and which mistake? ----------
  // Class numbers for one question: % right, answer groups, top mistake + why. Run at reveal, and again when an answer
  // arrives late (sent in the last instant before the buzzer, or replayed after a reconnect): the server scored it,
  // so the report must count it too (else "Correct 5/10" with only 4 ✓ in the row).
  function tally(q) {
    const ans = [...q.answers.values()];
    const right = ans.filter(a => a.ok).length;
    q.rate = ans.length ? right / ans.length : null;
    let groups;
    if (q.kind === 'mc') {
      groups = q.choices.map((c, i) => ({ label: c, i, n: ans.filter(a => a.v === i).length, ok: i === q.ans }));
    } else {
      const m = new Map();
      ans.forEach(a => {
        const k = a.v == null ? 'x:' + a.raw.trim().toLowerCase() : 'n:' + Math.round(a.v * 100);
        if (!m.has(k)) m.set(k, { label: a.v == null ? `"${clip(a.raw)}"` : typedLabel(a, q.unit), v: a.v, n: 0, ok: a.ok });
        m.get(k).n++;
      });
      groups = [...m.values()];
      groups.forEach(g => { g.known = !g.ok && g.v != null && q.wrongVals.some(w => sameNum(g.v, w)); });
      // same count: the tool's known mistakes first, then other numbers, then text that is not a number
      groups.sort((x, y) => y.ok - x.ok || y.n - x.n || y.known - x.known || (x.v == null) - (y.v == null));
    }
    groups.forEach(g => {
      g.why = g.ok ? '' : q.kind === 'mc' ? ((q.whyC || [])[g.i] || '') : g.v != null ? (q.why[q.wrongVals.findIndex(w => sameNum(g.v, w))] || guessWhy(g.v, q.a, q.unit, q.text)) : 'Not a number. Ask what they meant.';
    });
    const wrongs = groups.filter(g => !g.ok && g.n).sort((x, y) => y.n - x.n || (x.v === null) - (y.v === null));
    q.top = wrongs[0] || null;
    q.groups = groups;
    q.topWhy = q.top ? q.top.why : '';
  }
  function reveal() {
    const q = S.cur; if (!q || q.closed) return;
    q.closed = true; clearInterval(S.timer);
    send({ t: 'reveal' });
    tally(q);
    const ans = [...q.answers.values()], right = ans.filter(a => a.ok).length, groups = q.groups;
    S.log.push(q);

    // board: choices with bars, or typed-answer groups
    const tot = Math.max(1, ans.length);
    let body = `<p class="qtext">${esc(q.text)}</p>${figHTML(q.fig)}`;
    if (q.kind === 'mc') {
      body += `<div class="ch">${groups.map(g => `<div class="c${q.choiceFigs ? ' pic' : ''}${g.ok ? ' right' : ''}${q.top && q.top.i === g.i ? ' top-wrong' : ''}"><span class="cbar" style="width:${Math.round(100 * g.n / tot)}%"></span><span class="k">${g.ok ? '✓' : LETTERS[g.i]}</span>${q.choiceFigs ? `<span class="cfig">${q.choiceFigs[g.i]}</span>` : ''}<span class="lab">${esc(g.label)}</span><span class="n">${g.n}</span></div>`).join('')}</div>`;
    } else {
      body += `<p class="note">Correct answer: <b>${esc(q.show)}</b></p><div class="groups">${groups.slice(0, 8).map(g => `<div class="grp${g.ok ? ' ok' : ''}${g.known ? ' known' : ''}"><b>${esc(g.label)}</b><div class="gbar" style="width:${Math.max(4, Math.round(100 * g.n / tot))}%"></div><span>${g.n} ${g.ok ? '✓' : g.known ? 'common mistake' : ''}</span></div>`).join('')}</div>`;
    }
    $('rbody').innerHTML = body;
    $('rrate').textContent = ans.length ? `${right} of ${ans.length} correct (${Math.round(100 * q.rate)}%)` : 'No answers.';

    // mistake + re-teach box
    let miss = '';
    if (q.top) {
      const pct = Math.round(100 * q.top.n / tot);
      const why = q.top.why;
      q.topWhy = why;
      miss = `<h3>Most common mistake: ${esc(q.top.label)}</h3><p style="margin:0">${q.top.n} student${q.top.n > 1 ? 's' : ''} (${pct}%) ${q.kind === 'mc' ? 'chose' : 'typed'} this.${why ? ' ' + esc(why) : ' Ask: “How did you get this?”'}</p>`;
    } else if (ans.length) miss = '<h3 style="color:var(--line)">No mistakes! Everyone who answered got it right.</h3>';
    else miss = '<h3>No answers this time.</h3>';
    const sol = VMFB.solution(q);   // same steps (or "Key step") as the class report and downloads
    const steps = sol ? `<details${q.rate !== null && q.rate < 0.6 ? ' open' : ''}><summary><b>Re-teach: ${sol.key ? 'key step' : 'worked steps'}</b></summary><ol class="steps">${sol.list.map(s => `<li>${esc(s)}</li>`).join('')}</ol></details>` : '';
    const tips = q.tips && q.tips.length ? `<details><summary><b>💡 Smart ways</b></summary><ul class="steps">${q.tips.map(s => `<li>${esc(s)}</li>`).join('')}</ul></details>` : '';
    $('rmiss').innerHTML = miss + steps + tips;

    // adaptive level
    let note = '';
    if (S.o.adapt && ans.length >= 1) {
      if (q.rate >= 0.8 && S.level < 3) { S.level++; note = `Great work! Next question: ${LV[S.level]} level.`; }
      else if (q.rate < 0.4 && S.level > 1) { S.level--; note = `Next question goes back to ${LV[S.level]} level.`; }
    }
    $('rnote').textContent = note; $('rnote').classList.toggle('hidden', !note);
    $('next').textContent = S.qi >= S.o.n ? 'See final results' : 'Next question';
    $('lb').innerHTML = '<li>Scoring…</li>';
    show('reveal');
  }

  function renderBoard(list) {
    $('lb').innerHTML = list.slice(0, 5).map((p, i) => `<li><span class="lbn">${i + 1}</span>${avHTML(p, 34)}<span class="lbname">${nameHTML(p)}</span>${p.streak >= 3 ? ` <span title="streak">🔥${p.streak}</span>` : ''}<span class="s">${p.score.toLocaleString()}</span></li>`).join('') || '<li>No players.</li>';
  }

  // ---------- end + class report ----------
  function finish() {
    S.ended = true; send({ t: 'end' });
    $('podium').innerHTML = '<p class="pod-wait">Scoring…</p>';
    show('end');
  }
  // student table cell: typed answers shown in the answer key's format ("13,25" → $13.25, "4" → 4 ft); raw typing kept as a tooltip
  function cell(p, q) {
    const a = q.answers.get(p.pid);
    if (!a) return { t: '–', c: '' };
    if (a.ok) return { t: '✓', c: 'y' };
    if (q.kind === 'mc') { const t = q.choices[a.v] || '?'; return { t, c: 'x', tip: t.length > 14 ? t : '' }; }   // long choice text: full text in the tooltip
    const t = Number.isFinite(a.v) && a.v != null ? typedLabel(a, q.unit) : `"${clip(a.raw || '?')}"`;
    return { t, c: 'x', raw: a.raw && a.raw !== t ? a.raw : '', tip: a.raw && a.raw !== t ? 'Typed: ' + a.raw : '' };
  }
  const pct = x => x == null || !isFinite(x) ? '—' : Math.round(100 * x) + '%';
  function distOf(q) {   // correct answer first, then wrong answers by count (top 5 + "other")
    const g = (q.groups || []).filter(x => x.n || x.ok).sort((a, b) => b.ok - a.ok || b.n - a.n);
    const keep = g.slice(0, 6), rest = g.slice(6).reduce((t, x) => t + x.n, 0);
    const out = keep.map(x => ({ label: x.label, n: x.n, ok: !!x.ok, why: x.why || '' }));
    if (rest) out.push({ label: 'Other answers', n: rest, ok: false, why: '' });
    return out;
  }
  const scoreRule = () => S.o.speed
    ? 'correct answers earn 500–1,000 points (faster = more) × level, + streak bonus (+100 per answer in a row, max +500), + 200 for a typed answer; wrong or no answer = 0'
    : 'every correct answer earns 1,000 points × level (no speed points), + streak bonus (+100 per answer in a row, max +500), + 200 for a typed answer; wrong or no answer = 0';
  // Final results podium: 2nd · 1st · 3rd, each with the student's animal, rank medal, name (or "Student 07"), score + accuracy
  function podium(top, nq) {
    const MED = ['1st', '2nd', '3rd'];
    const slot = (p, r) => p ? `<figure class="pod pod${r}" style="--d:${[1, 0, 2][r - 1] * 0.25}s">
        <div class="pod-av">${avHTML(p, r === 1 ? 128 : 96)}<span class="medal m${r}" aria-hidden="true">${r}</span></div>
        <figcaption><b class="pod-name">${nameHTML(p)}</b><span class="pod-animal">${esc(avName(p))}</span>
          <span class="pod-score">${p.score.toLocaleString('en-US')} pts</span><span class="pod-acc">${p.right}/${nq} correct</span></figcaption>
        <div class="pod-step" aria-hidden="true">${MED[r - 1]}</div><span class="sr">${MED[r - 1]} place</span></figure>` : `<figure class="pod pod${r} empty"><div class="pod-step" aria-hidden="true">${MED[r - 1]}</div></figure>`;
    return `<div class="pods">${slot(top[1], 2)}${slot(top[0], 1)}${slot(top[2], 3)}</div>`;
  }
  function renderEnd() {
    const L = S.final, t = L.slice(0, 3), qs = S.log;
    saveRecent();
    $('podium').innerHTML = podium(t, qs.length);
    // headline numbers
    const given = qs.reduce((n, q) => n + q.answers.size, 0), right = qs.reduce((n, q) => n + [...q.answers.values()].filter(a => a.ok).length, 0);
    const kpi = (v, l) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`;
    const idle = L.filter(p => !qs.some(q => q.answers.has(p.pid))).length;   // joined but never answered (left, or a second login)
    $('kpis').innerHTML = kpi(L.length, (L.length === 1 ? 'student' : 'students') + (idle ? ` (${idle} never answered)` : '')) + kpi(qs.length, qs.length === 1 ? 'question' : 'questions')
      + kpi(pct(given ? right / given : null), 'of answers correct') + kpi(pct(L.length && qs.length ? given / (L.length * qs.length) : null), 'of questions answered');
    // a % from a few answers misleads ("0% correct" when 2 of 54 answered): say how many answered when under half did
    const few = q => q.answers.size < L.length / 2 ? `Only ${q.answers.size} of ${L.length} answered.` : '';
    $('repq').innerHTML = qs.map(q => `<div class="rq${q.rate !== null && q.rate < 0.6 ? ' low' : ''}"><b><a href="#fbq${q.n}">Q${q.n}</a></b><span>${esc(q.text)} <span class="small">(${LV[q.lv]} · ${esc(q.b.title)})</span></span><b>${pct(q.rate)}</b><span class="small">${few(q) ? few(q) + ' ' : ''}${q.rate === null ? 'No answers' : q.top ? 'Top mistake: ' + esc(q.top.label) : 'No mistakes'}</span></div>`).join('');
    // Re-teach first: every question under 60%, weakest first, with its top mistake and why
    const weak = qs.filter(q => q.rate !== null && q.rate < 0.6).sort((a, b) => a.rate - b.rate);
    $('reteach').innerHTML = weak.length
      ? `<h3>Re-teach first</h3><ol>${weak.map(q => `<li><a href="#fbq${q.n}"><b>Q${q.n}</b></a> · <b>${pct(q.rate)} correct</b> · ${esc(q.b.title)}${few(q) ? ` · <b>${few(q)}</b>` : ''}${q.top ? `<br><span class="rt-m">Top mistake: <b>${esc(q.top.label)}</b> (${q.top.n} student${q.top.n > 1 ? 's' : ''})${q.top.why ? ' — ' + esc(q.top.why) : ''}</span>` : ''}</li>`).join('')}</ol><p class="small">Under 60% correct. Use the worked steps below, then ask a new question of the same kind.</p>`
      : '<h3>No re-teach needed</h3><p class="small" style="margin:0">Every question was 60% correct or better.</p>';
    $('reteach').classList.toggle('ok', !weak.length);
    $('repmeta').textContent = `${new Date().toLocaleDateString('en-US', { dateStyle: 'long' })} · ${S.banks.map(b => `${b.title} (Grade ${b.grade}${b.std && b.std.length ? ', AZ ' + b.std.join(', ') : ''})`).join(' · ')}`;
    $('fbcards').innerHTML = qs.map(q => VMFB.card({ n: q.n, text: q.text, fig: q.fig, level: LV[q.lv], tool: q.b.title, right: q.show, rightFig: q.showFig || '',
      hint: q.hint, steps: q.steps, tips: q.tips, cls: { rate: q.rate, answered: q.answers.size, of: L.length, top: q.top ? q.top.label : '', topN: q.top ? q.top.n : 0, topWhy: q.topWhy || '', dist: distOf(q) } })).join('');
    $('reptab').innerHTML = `<thead><tr><th>Student</th>${qs.map(q => `<th>Q${q.n}</th>`).join('')}<th>Correct</th><th>Score</th></tr></thead><tbody>${L.map(p => `<tr><td><span class="av-cell">${avHTML(p, 24)}<span>${nameHTML(p)}</span></span></td>${qs.map(q => { const c = cell(p, q); return `<td class="${c.c}"${c.tip ? ` title="${esc(c.tip)}"` : ''}>${esc(c.t)}</td>`; }).join('')}<td>${p.right}/${qs.length}</td><td>${p.score.toLocaleString('en-US')}</td></tr>`).join('')}</tbody>`;
  }

  // ---------- downloaded class report: one self-contained, printable file (also readable by Claude: JSON inside) ----------
  function reportData(hide) {
    const qs = S.log, L = S.final || [];
    return {
      app: 'VisibleMath Live', kind: 'class-report', version: 2, date: new Date().toISOString().slice(0, 10), namesHidden: hide,
      tools: S.banks.map(b => ({ title: b.title, grade: b.grade, std: b.std || [] })),
      summary: { students: L.length, questions: qs.length, scoring: S.o.speed ? 'speed: 500–1,000 per correct answer, faster = more' : 'accuracy only: 1,000 per correct answer', reteach: qs.filter(q => q.rate !== null && q.rate < 0.6).map(q => 'Q' + q.n) },
      questions: qs.map(q => ({ n: q.n, level: LV[q.lv], tool: q.b.title, type: q.kind === 'mc' ? 'multiple choice' : 'typed', text: q.text,
        choices: q.kind === 'mc' ? q.choices : null, correct: q.show, answered: q.answers.size, pctCorrect: q.rate === null ? null : Math.round(100 * q.rate),
        answers: distOf(q).map(d => ({ answer: d.label, n: d.n, correct: d.ok, why: d.why })), solution: (VMFB.solution(q) || { list: [] }).list, tips: q.tips || [] })),
      students: L.map(p => ({ name: hide ? alias(p) : p.name, avatar: p.av ? { id: p.av, animal: avName(p), variant: (p.avv || 0) + 1 } : null, score: p.score, correct: p.right, answers: qs.map(q => { const c = cell(p, q); return c.c === 'y' ? 'correct' : c.c === 'x' ? (c.raw ? { answer: c.t, typed: c.raw } : c.t) : null; }) }))
    };
  }
  function downloadReport(forceHide) {
    const hide = forceHide === true || anon();
    const t = document.createElement('template');
    t.innerHTML = `<header class="rp-head"><div><p class="rp-brand">Visible<span>Math</span> Live</p><h1>Class report</h1><p class="small">${esc($('repmeta').textContent)}</p></div>`
      + `<div class="row noprint">${hide ? '' : '<button type="button" class="btn anonbtn" aria-pressed="false">Hide names</button>'}<button type="button" class="btn" data-print>Print / Save as PDF</button></div></header>`
      + $('kpis').outerHTML + $('reteach').outerHTML
      + `<h2>Questions</h2>${$('repq').outerHTML}<h2>Feedback: every question, step by step</h2><p class="small">Correct answer, how the class answered, the most common mistake and why it happens, worked steps and smart ways.</p>${$('fbcards').innerHTML}`
      + `<h2 class="rp-students">Students</h2><p class="small">✓ correct · answer shown = the wrong answer chosen · – no answer. Score = ${scoreRule()}.${hide ? ' Names hidden: students are numbered in the order they joined.' : ''}</p><div class="rep">${$('reptab').outerHTML}</div>`;
    if (hide) t.content.querySelectorAll('.nm-r').forEach(x => x.remove());   // real names never leave the tab
    VMFB.download(`VisibleMath-class-report-${new Date().toISOString().slice(0, 10)}`, 'VisibleMath class report', t.innerHTML, ROOT, {
      theme: 'light', bodyClass: 'rp-doc' + (hide ? ' vm-anon' : ''), data: reportData(hide),
      foot: 'Made with VisibleMath Live · visiblemath.org · No accounts: students join with a nickname, and nothing is stored after the session.',
      script: "document.querySelectorAll('[data-print]').forEach(b=>b.onclick=()=>print());document.querySelectorAll('.anonbtn').forEach(b=>b.onclick=()=>{const on=document.body.classList.toggle('vm-anon');b.setAttribute('aria-pressed',on);b.textContent=on?'Show names':'Hide names'})"
    });
  }
  function csv() {
    const qs = S.log, L = S.final || S.players;
    // a nickname like =HYPERLINK(…) or +1+1 would run as a formula in Excel / Sheets: prefix ' so it stays text
    const e = v => { v = String(v); if (/^[=+@\t\r]|^-(?![\d.])/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
    const rows = [['Student', 'Animal', 'Score', 'Correct', ...qs.map(q => 'Q' + q.n)]];
    L.forEach(p => rows.push([anon() ? alias(p) : p.name, avName(p), p.score, `${p.right}/${qs.length}`, ...qs.map(q => { const c = cell(p, q); return c.c === 'y' ? 'correct' : c.c === 'x' ? 'wrong: ' + c.t : 'no answer'; })]));
    rows.push([], ['Question', 'Level', 'Tool', '% correct', 'Correct answer', 'Most common mistake', 'Text']);
    qs.forEach(q => rows.push(['Q' + q.n, LV[q.lv], q.b.title, q.rate === null ? 'no answers' : Math.round(100 * q.rate) + '%', q.show, q.top ? `${q.top.label} (${q.top.n})` : '', q.text]));
    const blob = new Blob(['﻿' + rows.map(r => r.map(e).join(',')).join('\r\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `VisibleMath-game-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  // ---------- wire up ----------
  function init() {
    loadCatalog();
    $('picks').addEventListener('click', e => { const b = e.target.closest('.pick'); if (b) togglePick(b); });
    $('fq').addEventListener('input', e => { F.q = e.target.value; filter(); });
    $('fq').addEventListener('keydown', e => { if (e.key === 'Escape' && e.target.value) { e.preventDefault(); e.target.value = ''; F.q = ''; filter(); } });
    $('fclear').addEventListener('click', () => { $('fq').value = ''; F.q = ''; filter(); $('fq').focus(); });
    $('fgrade').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setGrade(+b.dataset.v); });
    $('freset').addEventListener('click', resetFilters);
    $('freset2').addEventListener('click', resetFilters);
    $('fdom').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setDom(b.dataset.v); });
    $('fselall').addEventListener('click', () => bulk(true));
    $('fclrall').addEventListener('click', () => bulk(false));
    $('frecentGo').addEventListener('click', useRecent);
    $('frecentX').addEventListener('click', hideRecent);
    $('flast').addEventListener('click', useLast);
    document.addEventListener('keydown', e => { if (e.key === '/' && !$('setup').classList.contains('hidden') && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); $('fq').focus(); } });
    chips('oN', 'n', Number); chips('oStyle', 'style', String); chips('oLevel', 'level', Number); chips('oTimer', 'timer', Number); chips('oSpeed', 'speed', v => v === '1');
    $('oAdapt').addEventListener('change', e => { S.o.adapt = e.target.checked; });
    $('oVocab').addEventListener('change', e => { S.o.vocab = e.target.checked; });
    $('open').addEventListener('click', openGame);
    $('players').addEventListener('click', e => { const b = e.target.closest('.pl'); if (b) send({ t: 'kick', pid: b.dataset.pid }); });
    $('start').addEventListener('click', ask);
    // lobby helpers: copy join link, zoom QR, full screen
    $('copyJoin').addEventListener('click', async e => {
      const btn = e.currentTarget, link = S.join || '';
      try { await navigator.clipboard.writeText(link); btn.textContent = 'Copied!'; }
      catch (x) { prompt('Copy this join link:', link); }
      setTimeout(() => { btn.textContent = 'Copy join link'; }, 2000);
    });
    const zoom = on => { $('qrZoom').hidden = !on; if (on) $('qrZoom').focus(); else $('qrBtn').focus(); };
    $('qrBtn').addEventListener('click', () => zoom(true));
    $('qrZoom').tabIndex = -1;
    $('qrZoom').addEventListener('click', () => zoom(false));
    addEventListener('keydown', e => { if (e.key === 'Escape' && !$('qrZoom').hidden) zoom(false); });
    const big = on => {
      document.body.classList.toggle('bigscreen', on);
      $('fsBtn').setAttribute('aria-pressed', on); $('fsBtn').textContent = on ? 'Exit full screen' : 'Full screen';
    };
    $('fsBtn').addEventListener('click', async () => {
      const on = !document.body.classList.contains('bigscreen');
      big(on);
      try { if (on && !document.fullscreenElement) await document.documentElement.requestFullscreen(); else if (!on && document.fullscreenElement) await document.exitFullscreen(); } catch (x) {}
    });
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) big(false); });
    $('revealNow').addEventListener('click', reveal);
    $('readQ').addEventListener('click', () => S.cur && VM.say(S.cur.text + (S.cur.kind === 'mc' ? '. ' + S.cur.choices.map((c, i) => LETTERS[i] + ': ' + c).join('. ') : '')));
    $('next').addEventListener('click', () => S.qi >= S.o.n ? finish() : ask());
    // End now during an open question: the server already scored its answers, so close it first (reveal → log),
    // else the report misses that question while "Correct" and the score count it
    $('endNow').addEventListener('click', () => {
      const open = S.cur && !S.cur.closed;
      if ((S.log.length || open) && confirm('End the session now and show results?')) { if (open) reveal(); finish(); }
    });
    $('csv').addEventListener('click', csv);
    $('print').addEventListener('click', () => print());
    $('fbDown').addEventListener('click', () => downloadReport());
    $('fbShare').addEventListener('click', () => downloadReport(true));
    document.querySelectorAll('.anonbtn').forEach(b => b.addEventListener('click', () => setAnon(!anon())));
    let saved = false; try { saved = localStorage.getItem('vm-anon') === '1'; } catch (e) {}
    setAnon(saved);
    $('again').addEventListener('click', () => { send({ t: 'close' }); S.ended = true; S.final = []; location.reload(); });
    addEventListener('beforeunload', e => { if (S.pin && !S.ended) { e.preventDefault(); e.returnValue = ''; } });
  }
  init();
})();
