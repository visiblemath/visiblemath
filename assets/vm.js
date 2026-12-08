// VisibleMath shared helpers: site bar with modes, footer, ELL vocabulary with speech,
// exit ticket, random practice, printable worksheet.
window.VM = (() => {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const MODES = ['teacher', 'student', 'present'];
  const SPK = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  // ---------- modes: #teacher (default), #student, #present (shown as "Projector") ----------
  // The Projector button toggles: a second press (or Esc) goes back to the mode used before.
  // A page that adds class "vm-proj" to <body> gets the full Projector Mode layout (docs/LESSON_GUIDELINES.md):
  // bigger base font, .proj-hide elements hidden, .proj-max elements enlarged.
  let prevMode = 'teacher';
  function setMode(m) {
    if (m === 'projector') m = 'present';
    if (!MODES.includes(m)) m = 'teacher';
    const was = document.body.dataset.mode;
    if (was && was !== 'present') prevMode = was;
    document.body.dataset.mode = m;
    document.querySelectorAll('.modes button[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m));
    if (m === 'present' && was && was !== 'present') tip('Projector Mode is on. Press Esc to exit.');
    if (location.hash.slice(1) !== m && (m !== 'teacher' || location.hash)) {
      try { history.replaceState(null, '', m === 'teacher' ? location.pathname : '#' + m); } catch (e) { location.hash = m; }
    }
  }

  // root = relative path to site root, e.g. "../../"; tool = true on tool pages (shows mode switch)
  function chrome(root, tool) {
    const bar = document.createElement('header');
    bar.className = 'bar';
    bar.innerHTML = `<a class="brand" href="${root}index.html">Visible<span>Math</span></a>
      <nav aria-label="Grades"><a href="${root}index.html#grade-6">Grade 6</a><a href="${root}index.html#grade-7">Grade 7</a><a href="${root}index.html#grade-8">Grade 8</a><a href="${root}word-problem-lab/">Word Problem Lab</a><a href="${root}lesson-plan/" class="teacher">Lesson plan</a><a href="${root}about.html">About</a></nav>
      ${tool ? `<div class="bartools"><button type="button" class="tb teacher" id="vm-copy">Copy student link</button><a class="tb teacher" id="vm-gc" target="_blank" rel="noopener">Share to Classroom</a><div class="modes" role="group" aria-label="View mode"><button type="button" data-m="teacher">Teacher</button><button type="button" data-m="student">Student</button><button type="button" data-m="present" title="Projector Mode: big text for the back of the room. Esc exits.">Projector</button></div></div>` : ''}`;
    document.body.prepend(bar);
    const f = document.createElement('footer');
    f.className = 'band foot';
    f.innerHTML = `<div class="wrap footgrid"><p>VisibleMath — free interactive math tools covering the major work of Grades 6–8, aligned to the Arizona Mathematics Standards. No login. No student data collected.</p><p>Created by <a href="${root}about.html">Trung Nghia (Nathan) Nguyen</a>, math &amp; ELL teacher · <a href="${root}privacy.html">Privacy</a></p></div>`;
    const s = document.querySelector('body > script');
    document.body.insertBefore(f, s || null);
    if (tool) {
      bar.querySelector('.modes').addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        setMode(b.dataset.m === 'present' && document.body.dataset.mode === 'present' ? prevMode : b.dataset.m);
      });
      addEventListener('hashchange', () => setMode(location.hash.slice(1)));
      addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && document.body.dataset.mode === 'present') setMode(prevMode); });
      setMode(location.hash.slice(1));
      // student link = this page + its query (the Lesson Plan keeps its topic there) + #student; read at tap time
      const stuLink = () => location.origin + location.pathname + location.search + '#student';
      const gc = document.getElementById('vm-gc'), gcSet = () => { gc.href = 'https://classroom.google.com/share?url=' + encodeURIComponent(stuLink()) + '&title=' + encodeURIComponent(document.title + ' · VisibleMath'); };
      gcSet(); gc.addEventListener('pointerdown', gcSet); gc.addEventListener('focus', gcSet);
      document.getElementById('vm-copy').addEventListener('click', async e => {
        const b = e.currentTarget, link = stuLink();
        try { await navigator.clipboard.writeText(link); b.textContent = 'Copied!'; tip('Student link copied. Paste it into Classroom, Canvas or an email.'); }
        catch (err) { tip('Copy this student link: ' + link); }
        setTimeout(() => { b.textContent = 'Copy student link'; }, 2000);
      });
      setTimeout(() => mini(), 0);
      setTimeout(() => predict(), 0);
      setTimeout(() => flow(), 0);
      // Teacher notes → "Open in Lesson Plan" (same topic, any length, class chips): /lesson-plan/?tool=grade-N/slug/
      const slug = (location.pathname.match(/(grade-\d\/[^/]+\/)/) || [])[1], fb = document.querySelector('.flowbar');
      if (slug && fb && !document.getElementById('vm-lp')) fb.insertAdjacentHTML('beforeend', `<a class="btn" id="vm-lp" href="${root}lesson-plan/?tool=${slug}">Open in Lesson Plan</a>`);
    }
  }

  // ---------- tool catalog: the homepage `grades` array (one source for /host, /lesson-plan) ----------
  // → [{href:'grade-6/ratios/', grade, title, std:[…], kw, desc, ways}] (ways = plain text "Ratio table · …")
  async function catalog(root) {
    const html = await (await fetch(root + 'index.html', { cache: 'no-store' })).text();
    const re = /\{href:'(grade-(\d)\/[^']+?)(?:index\.html)?',title:'((?:[^'\\]|\\.)*)',std:\[([^\]]*)\](?:,kw:'((?:[^'\\]|\\.)*)')?(?:,desc:'((?:[^'\\]|\\.)*)')?(?:,ways:'((?:[^'\\]|\\.)*)')?/g;
    const un = s => (s || '').replace(/\\(.)/g, '$1');
    const out = []; let m;
    while ((m = re.exec(html))) out.push({ href: m[1], grade: +m[2], title: un(m[3]), std: m[4].match(/\d[^']*/g) || [], kw: un(m[5]), desc: un(m[6]), ways: un(m[7]).replace(/<[^>]+>/g, '') });
    return out;
  }

  // ---------- quick controls: a fixed bar that slides down when the controls card scrolls off screen ----------
  // Built automatically on tool pages from the first card in <main> that has a slider: it copies every
  // range slider and checkbox in that card (and the card's .big result) and keeps both sides in sync.
  // Fixed position, so it never changes the page height (a sticky card that shrinks makes scrolling jump).
  // Teacher notes v2: lesson-flow checkboxes (#flow) + "Reset checks" (#flowReset), saved on this device only
  function flow() {
    const ol = document.getElementById('flow'); if (!ol || ol.dataset.on) return; ol.dataset.on = 1;
    const KEY = 'vm-flow:' + location.pathname, boxes = [...ol.querySelectorAll('input[type=checkbox]')];
    const cnt = document.getElementById('flowCount'), rs = document.getElementById('flowReset');
    let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
    const paint = () => { const n = boxes.filter(b => b.checked).length; boxes.forEach(b => b.closest('li').classList.toggle('done', b.checked));
      if (cnt) cnt.textContent = `${n} of ${boxes.length} steps done`; if (rs) rs.disabled = !n; };
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(boxes.map((b, i) => [b.dataset.step || i, b.checked])))); } catch (e) {} };
    boxes.forEach((b, i) => { b.checked = !!saved[b.dataset.step || i]; b.addEventListener('change', () => { paint(); save(); }); });
    if (rs) rs.addEventListener('click', () => { boxes.forEach(b => b.checked = false); paint(); save(); if (boxes[0]) boxes[0].focus(); });
    paint();
  }

  function mini(card) {
    card = card || [...document.querySelectorAll('main .card')].find(c => c.querySelector('input[type=range]'));
    if (!card || document.getElementById('vmmini')) return;
    const main = card.closest('main') || document.body, big = card.querySelector('.big');
    const bar = document.createElement('div');
    bar.id = 'vmmini'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Quick controls'); bar.inert = true;
    bar.innerHTML = '<div class="in"></div>';
    const inn = bar.firstChild;
    const labelOf = o => o.type === 'checkbox' ? o.closest('label') : (o.id && document.querySelector(`label[for="${o.id}"]`));
    const pairs = [...card.querySelectorAll('input[type=range],input[type=checkbox]')].map(o => {
      const w = document.createElement('div'), cb = o.type === 'checkbox';
      w.className = 'mi' + (cb ? ' mcb' : '');
      w.innerHTML = cb ? '<label><input type="checkbox"> <span></span></label>' : '<label><span></span><input type="range"></label>';
      const c = w.querySelector('input');
      if (!cb) { c.min = o.min; c.max = o.max; c.step = o.step; }
      c.addEventListener(cb ? 'change' : 'input', () => {
        if (cb) o.checked = c.checked; else o.value = c.value;
        o.dispatchEvent(new Event('input', { bubbles: true })); o.dispatchEvent(new Event('change', { bubbles: true }));
      });
      inn.append(w);
      return { o, w, c, t: w.querySelector('span'), cb };
    });
    let mb = null;
    if (big) { mb = document.createElement('div'); mb.className = 'big'; mb.setAttribute('aria-hidden', 'true'); inn.append(mb); }
    let queued = false;
    function refresh() {
      queued = false;
      pairs.forEach(p => {
        if (p.cb) p.c.checked = p.o.checked; else if (p.c.value !== p.o.value) p.c.value = p.o.value;
        const l = labelOf(p.o); p.t.textContent = l ? l.textContent.replace(/\s+/g, ' ').trim() : '';
        p.w.hidden = !!p.o.closest('[hidden]') || p.o.disabled;
      });
      if (mb) { mb.className = big.className; mb.innerHTML = big.innerHTML; mb.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); }
    }
    const later = () => { if (!queued) { queued = true; requestAnimationFrame(refresh); } };
    new MutationObserver(later).observe(card, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'disabled'] });
    card.addEventListener('input', later); card.addEventListener('change', later); card.addEventListener('click', later);
    document.body.append(bar); refresh();
    let out = false, inMain = false;
    const show = () => { const on = out && inMain; bar.classList.toggle('show', on); bar.inert = !on; };
    new IntersectionObserver(([e]) => { out = !e.isIntersecting && e.boundingClientRect.top < 0; show(); }).observe(card);
    new IntersectionObserver(([e]) => { inMain = e.isIntersecting; show(); }, { rootMargin: '0px 0px -60% 0px' }).observe(main);
  }

  // ---------- Predict first: "Surprise me" + "Hide answers" (docs/LESSON_GUIDELINES.md §3) ----------
  // Built on every tool page, in the controls card (the first card in <main> with a slider).
  // Surprise me: every visible slider in that card jumps to a new random step, then the answers hide.
  // Hide answers blurs, in this order: the card's .ans parts (the live answer; mark them in each tool),
  // each .way card (its h2 stays), and the "Talk about it" frames (its question stays).
  // Show next reveals one part at a time (step by step, no timers); tapping a blurred part shows it too.
  // Projector keys: R = Surprise me, N = Show next, H = hide / show all. A slider with data-keep is never moved.
  let chLink = () => location.href;
  function predict(card) {
    card = card || [...document.querySelectorAll('main .card')].find(c => c.querySelector('input[type=range]'));
    if (!card || document.getElementById('vm-pred')) return;
    const DIE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8" cy="8" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="16" cy="16" r="1.6" fill="currentColor"/></svg>';
    const bar = document.createElement('div');
    bar.className = 'predbar'; bar.id = 'vm-pred'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Predict first');
    bar.innerHTML = `<button type="button" class="tb" id="vm-sur" title="New random numbers, answers hidden (key R in Projector Mode)">${DIE}<span>Surprise me</span></button>`
      + `<button type="button" class="tb ansbtn" id="vm-hide" aria-pressed="false" title="Hide the answers so the class predicts first (key H)">Hide answers</button>`
      + `<button type="button" class="tb" id="vm-next" hidden title="Show the next part (key N)">Show next</button>`
      + `<span class="small predtip" id="vm-ptip" aria-live="polite"></span>`
      + `<button type="button" class="tb teacher" id="vm-shch" aria-expanded="false" aria-controls="vm-share">Share challenge</button>`
      + `<div class="chshare teacher" id="vm-share" hidden><label for="vm-chq">Your question (optional)</label>`
      + `<input id="vm-chq" type="text" maxlength="140" placeholder="Example: Predict the answer before you look.">`
      + `<div class="btns"><button type="button" class="btn" id="vm-chcopy">Copy challenge link</button><a class="btn" id="vm-chgc" target="_blank" rel="noopener">Share to Classroom</a></div>`
      + `<p class="small">The link keeps these numbers and your question. Students open it with the answers hidden. Nothing is saved.</p></div>`;
    card.prepend(bar);
    const sur = bar.querySelector('#vm-sur'), hb = bar.querySelector('#vm-hide'), nb = bar.querySelector('#vm-next'), ptip = bar.querySelector('#vm-ptip');
    // the parts, in reveal order
    const parts = [];
    if (card.querySelector('.ans')) parts.push({ el: card, name: 'the answer', ctl: true });
    document.querySelectorAll('main .way').forEach((w, i) => { const h = w.querySelector('h2'); parts.push({ el: w, name: h ? h.textContent.replace(/\s+/g, ' ').replace(/^\d+/, '').replace(/(Traditional|Creative|WOW!?)$/, '').trim() : 'way ' + (i + 1) }); });
    const talk = document.querySelector('main .talk'); if (talk) parts.push({ el: talk, name: 'Talk about it' });
    let hidden = new Set();
    const lives = [...card.querySelectorAll('[aria-live]')];
    function paint() {
      parts.forEach(p => {
        const on = hidden.has(p);
        p.el.classList.toggle('vm-masked', on);
        if (p.ctl) { document.body.classList.toggle('vm-ctlmask', on); lives.forEach(l => l.setAttribute('aria-live', on ? 'off' : 'polite')); }
        else {
          [...p.el.children].forEach(c => { if (c.tagName !== 'H2') c.inert = on; });
          if (on) { p.el.tabIndex = 0; p.el.setAttribute('role', 'button'); p.el.setAttribute('aria-label', 'Show ' + p.name); }
          else { p.el.removeAttribute('tabindex'); p.el.removeAttribute('role'); p.el.removeAttribute('aria-label'); }
        }
      });
      const n = hidden.size, on = n > 0;
      hb.setAttribute('aria-pressed', on); hb.textContent = on ? 'Show all' : 'Hide answers';
      nb.hidden = !on;
      const nx = parts.find(p => hidden.has(p));
      nb.textContent = nx ? `Show next: ${nx.name}` : 'Show next';
      ptip.textContent = on ? 'Predict first, then show one part at a time.' : '';
    }
    function hideAll() { hidden = new Set(parts); paint(); }
    function show(p, scroll) {
      if (!p || !hidden.has(p)) return; hidden.delete(p); paint();
      if (scroll && !p.ctl) p.el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
    }
    const next = () => show(parts.find(p => hidden.has(p)), true);
    function surprise() {
      const sl = [...card.querySelectorAll('input[type=range]')].filter(o => !o.closest('[hidden]') && !o.disabled && !o.closest('[data-keep]') && !o.hasAttribute('data-keep'));
      sl.forEach(o => {
        const mn = +o.min || 0, mx = o.max === '' ? 100 : +o.max, st = +o.step || 1, k = Math.round((mx - mn) / st);
        if (k < 1) return;
        let v; do { v = mn + st * Math.floor(Math.random() * (k + 1)); } while (k > 0 && String(+v.toFixed(6)) === o.value);
        o.value = +v.toFixed(6);
        o.dispatchEvent(new Event('input', { bubbles: true })); o.dispatchEvent(new Event('change', { bubbles: true }));
      });
      hideAll();
    }
    sur.addEventListener('click', surprise);
    hb.addEventListener('click', () => { if (hidden.size) { hidden.clear(); paint(); } else hideAll(); });
    nb.addEventListener('click', next);
    // tap / Enter on a blurred part shows just that part
    parts.forEach(p => {
      p.el.addEventListener('click', e => {
        if (!hidden.has(p)) return;
        if (p.ctl) { if (!e.target.closest('.ans')) return; }
        else if (e.target.closest('h2')) return;
        e.preventDefault(); e.stopPropagation(); show(p);
      }, true);
      if (!p.ctl) p.el.addEventListener('keydown', e => { if (hidden.has(p) && e.target === p.el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); show(p); } });
    });
    addEventListener('keydown', e => {
      if (document.body.dataset.mode !== 'present' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      if (e.target.closest && e.target.closest('input:not([type=range]):not([type=checkbox]), textarea, select, [contenteditable]')) return;
      const k = e.key.toLowerCase();
      if (k === 'r') surprise(); else if (k === 'n') next(); else if (k === 'h') hb.click(); else return;
      e.preventDefault();
    });
    // ---------- Share challenge: the numbers live in the link (?ch=…&cq=…). Nothing is stored. ----------
    // ch = "id.value~id.value~_p.0-3": every range slider / checkbox with an id in the controls card, plus the
    // indexes of the card's pressed buttons (aria-pressed=true). cq = the teacher's question (≤ 140 chars, shown as text).
    const ctls = () => [...card.querySelectorAll('input[type=range][id],input[type=checkbox][id]')].filter(o => !bar.contains(o));
    const prs = () => [...card.querySelectorAll('button[aria-pressed]')].filter(b => !bar.contains(b));
    function stateStr() {
      const out = ctls().map(o => o.id + '.' + (o.type === 'checkbox' ? (o.checked ? 1 : 0) : o.value));
      const on = prs().map((b, i) => b.getAttribute('aria-pressed') === 'true' ? i : -1).filter(i => i >= 0);
      if (on.length) out.unshift('_p.' + on.join('-'));
      return out.join('~');
    }
    chLink = q => {
      const u = new URL(location.href); u.hash = 'student';
      u.searchParams.set('ch', stateStr()); q = String(q || '').trim().slice(0, 140);
      if (q) u.searchParams.set('cq', q); else u.searchParams.delete('cq');
      return u.toString();
    };
    const fire = o => { o.dispatchEvent(new Event('input', { bubbles: true })); o.dispatchEvent(new Event('change', { bubbles: true })); };
    function applyState(str) {
      const kv = String(str).split('~').map(x => { const i = x.indexOf('.'); return i > 0 ? [x.slice(0, i), x.slice(i + 1)] : null; }).filter(Boolean);
      const pr = kv.find(([k]) => k === '_p');
      if (pr) { const bs = prs(); pr[1].split('-').map(Number).forEach(i => { const b = bs[i]; if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); }); }
      kv.forEach(([k, v]) => {
        const o = k !== '_p' && document.getElementById(k);
        if (!o || o.tagName !== 'INPUT' || !card.contains(o) || bar.contains(o)) return;
        if (o.type === 'checkbox') { if (o.checked !== (v === '1')) { o.checked = v === '1'; fire(o); } }
        else if (o.type === 'range' && v !== '' && isFinite(+v)) { o.value = +v; fire(o); }   // the browser keeps it inside min / max / step
      });
    }
    const shb = bar.querySelector('#vm-shch'), shp = bar.querySelector('#vm-share'), chq = bar.querySelector('#vm-chq'), chgc = bar.querySelector('#vm-chgc');
    shb.addEventListener('click', () => { shp.hidden = !shp.hidden; shb.setAttribute('aria-expanded', !shp.hidden); if (!shp.hidden) chq.focus(); });
    const gcSet = () => { chgc.href = 'https://classroom.google.com/share?url=' + encodeURIComponent(chLink(chq.value)) + '&title=' + encodeURIComponent('Challenge: ' + document.title + ' · VisibleMath'); };
    gcSet(); chgc.addEventListener('pointerdown', gcSet); chgc.addEventListener('focus', gcSet);
    bar.querySelector('#vm-chcopy').addEventListener('click', async e => {
      const b = e.currentTarget, link = chLink(chq.value);
      try { await navigator.clipboard.writeText(link); b.textContent = 'Copied!'; tip('Challenge link copied. Paste it into Classroom, Canvas or an email.'); }
      catch (err) { tip('Copy this challenge link: ' + link); }
      setTimeout(() => { b.textContent = 'Copy challenge link'; }, 2000);
    });
    // opened from a challenge link: set the numbers, hide the answers, show the question
    const qs = new URLSearchParams(location.search);
    if (qs.has('ch')) {
      applyState(qs.get('ch')); hideAll();
      const bn = document.createElement('div');
      bn.className = 'card chbanner'; bn.id = 'vm-chban'; bn.setAttribute('role', 'note');
      bn.innerHTML = '<h2>Challenge</h2><p class="chbq"></p><p class="small">Predict first. Then tap <b>Show next</b> to check, one part at a time.</p>';
      const cq = (qs.get('cq') || '').trim().slice(0, 140), qp = bn.querySelector('.chbq');
      if (cq) qp.textContent = cq; else qp.remove();
      card.before(bn);
    }
    paint();
  }

  // ---------- speech ----------
  // small message bar for speech problems (phones: silent mode, in-app browsers without speech)
  function tip(msg) {
    let t = document.getElementById('vm-tip');
    if (!t) { t = document.createElement('div'); t.id = 'vm-tip'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = msg; t.classList.add('on');
    clearTimeout(tip.h); tip.h = setTimeout(() => t.classList.remove('on'), 6000);
  }
  const NO_SPEECH = "Can't play sound here. Turn off silent mode and turn up the volume. If it still doesn't work, open visiblemath.org in Safari or Chrome.";
  try { window.speechSynthesis && speechSynthesis.getVoices(); } catch (e) {} // warms up the voice list on iOS
  // ---------- voices: pick the most natural voice the device has ----------
  // Higher score = more natural. Neural/online/premium voices sound far better than the default robotic ones.
  const GOOD = [[/natural|neural/i, 60], [/online/i, 40], [/premium/i, 50], [/enhanced/i, 40], [/siri/i, 35],
    [/google (us|uk) english|google español/i, 30], [/\b(ava|samantha|allison|evan|zoe|nathan|aria|jenny|guy|michelle|paulina|mónica|monica|jorge)\b/i, 20]];
  const BAD = /compact|eloquence|albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|superstar|grandma|grandpa|rocko|shelley|flo|reed|sandy/i;
  function score(v, lang) {
    const l = v.lang.replace('_', '-').toLowerCase(), want = lang.toLowerCase();
    if (!l.startsWith(want.slice(0, 2))) return -1;
    let sc = l === want ? 20 : 5;
    if (BAD.test(v.name)) sc -= 100;
    GOOD.forEach(([re, pts]) => { if (re.test(v.name)) sc += pts; });
    if (v.localService === false) sc += 5;
    return sc;
  }
  function voicesFor(lang) {
    let vs = [];
    try { vs = speechSynthesis.getVoices(); } catch (e) {}
    return vs.map(v => [v, score(v, lang)]).filter(x => x[1] >= 0).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  }
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  function pickVoice(lang) {
    const list = voicesFor(lang);
    if (lang.startsWith('en')) { const chosen = store.get('vm-voice-en'); const c = list.find(v => v.name === chosen); if (c) return c; }
    return list[0] || null;
  }
  function rate() { return parseFloat(store.get('vm-rate')) || 0.9; }
  // voice picker: lets a teacher choose among the English voices on this device, best first
  function voicePicker(el) {
    el.innerHTML = `<label class="small" for="vm-voice">Voice</label><select id="vm-voice"></select>
      <label class="small" for="vm-rate">Speed</label><select id="vm-rate"><option value="0.75">Slow</option><option value="0.9">Normal</option><option value="1.05">Fast</option></select>
      <button type="button" class="btn" id="vm-try">Try it</button>`;
    const sel = el.querySelector('#vm-voice'), rs = el.querySelector('#vm-rate');
    rs.value = String(rate()); if (!rs.value) rs.value = '0.9';
    function fill() {
      const list = voicesFor('en-US');
      if (!list.length) { sel.innerHTML = '<option>Device default</option>'; return; }
      const cur = (pickVoice('en-US') || {}).name;
      sel.innerHTML = list.slice(0, 12).map((v, i) => `<option value="${esc(v.name)}" ${v.name === cur ? 'selected' : ''}>${esc(v.name.replace(/\s*\(.*\)$/, ''))}${i === 0 ? ' (best)' : ''}</option>`).join('');
    }
    fill();
    try { speechSynthesis.addEventListener('voiceschanged', fill); } catch (e) {}
    sel.addEventListener('change', () => store.set('vm-voice-en', sel.value));
    rs.addEventListener('change', () => store.set('vm-rate', rs.value));
    el.querySelector('#vm-try').addEventListener('click', () => say('Hi! For every 3 cups of watermelon, there are 2 cups of water.', 'en-US'));
  }

  // turn math notation into words a voice can read: 4² -> "4 squared", √25 -> "the square root of 25"
  function speakable(t) {
    return String(t)
      .replace(/\|\s*([−-]?\s*[\d.]+)\s*\|/g, ' the absolute value of $1 ')
      .replace(/√\s*\(([^)]+)\)/g, ' the square root of $1 ')
      .replace(/√\s*([\d.]+)/g, ' the square root of $1 ')
      .replace(/([\w)])²/g, '$1 squared').replace(/([\w)])³/g, '$1 cubed')
      .replace(/([\w)$])\s[−-]\s/g, '$1 minus ')
      .replace(/(^|[\s(=,:])[−-](?=\s*\$?\d)/g, '$1negative ')
      .replace(/\s\+\s/g, ' plus ')
      .replace(/°/g, ' degrees')
      .replace(/×/g, ' times ').replace(/÷/g, ' divided by ')
      .replace(/≈/g, ' is about ').replace(/≠/g, ' is not equal to ')
      .replace(/≤/g, ' is less than or equal to ').replace(/≥/g, ' is greater than or equal to ')
      .replace(/\s<\s/g, ' is less than ').replace(/\s>\s/g, ' is greater than ')
      .replace(/(\d)\s*:\s*(\d)/g, '$1 to $2')
      .replace(/\s=\s/g, ' equals ')
      .replace(/\b([kmab])x\b/g, '$1 x').replace(/(\d)x\b/g, '$1 x')
      .replace(/\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\)/g, ' $1 comma $2 ')
      .replace(/\s+/g, ' ').trim();
  }
  // the same for Spanish voices: 3 : 2 -> "3 a 2", √25 -> "la raíz cuadrada de 25"
  function speakableEs(t) {
    return String(t)
      .replace(/\|\s*([−-]?\s*[\d.]+)\s*\|/g, ' el valor absoluto de $1 ')
      .replace(/(\d)\s*:\s*(\d)/g, '$1 a $2')
      .replace(/√\s*([\d.]+)/g, ' la raíz cuadrada de $1 ')
      .replace(/([\w)])²/g, '$1 al cuadrado')
      .replace(/(^|[\s(=,:])[−-](?=\s*\$?\d)/g, '$1menos ')
      .replace(/\s\+\s/g, ' más ').replace(/×/g, ' por ').replace(/÷/g, ' entre ')
      .replace(/\s<\s/g, ' es menor que ').replace(/\s>\s/g, ' es mayor que ')
      .replace(/\s=\s/g, ' es igual a ').replace(/°/g, ' grados')
      .replace(/\s+/g, ' ').trim();
  }
  function say(text, lang) {
    let s;
    try { s = window.speechSynthesis; } catch (e) {}
    if (!s || typeof SpeechSynthesisUtterance === 'undefined') { tip(NO_SPEECH); return false; }
    try {
      // iOS Safari drops an utterance spoken right after cancel(), so only cancel when something is playing
      if (s.speaking || s.pending) s.cancel();
      if (s.paused) s.resume();
      const u = new SpeechSynthesisUtterance((lang || 'en-US').startsWith('en') ? speakable(text) : text);
      u.lang = lang || 'en-US'; u.rate = rate(); u.volume = 1;
      const v = pickVoice(u.lang);
      if (v) { try { u.voice = v; } catch (e) {} }
      let started = false;
      u.onstart = () => { started = true; };
      u.onerror = e => { if (e.error !== 'interrupted' && e.error !== 'canceled') tip(NO_SPEECH); };
      s.speak(u);
      setTimeout(() => { if (!started && !s.speaking) tip(NO_SPEECH); }, 2500);
      return true;
    } catch (e) { tip(NO_SPEECH); return false; }
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-say]'); if (!b) return;
    say(b.dataset.say, b.dataset.lang);
  });
  const spk = (text, lang, label) => `<button type="button" class="spk" data-say="${esc(text)}" data-lang="${lang}" aria-label="${esc(label || 'Listen')}">${SPK}</button>`;

  // words: [[english, spanish, simple definition], ...]
  function vocab(el, words) {
    el.innerHTML = words.map(w => `<div class="v"><div class="vh"><h3>${esc(w[0])}</h3>${spk(w[0] + '. ' + w[2], 'en-US', 'Listen in English: ' + w[0])}</div><div class="es">Español: ${esc(w[1])} ${spk(w[1], 'es-US', 'Escuchar en español: ' + w[1])}</div><p>${esc(w[2]).replace(/(\d) : (\d)/g, '$1\u00a0:\u00a0$2').replace(/(\S) ([=+×÷−]) (?=\S)/g, '$1\u00a0$2\u00a0')}</p></div>`).join('');
  }
  // adds a listen button to each sentence frame inside el.
  // A frame with data-ex="For every {a} cups..." is read as a complete model sentence,
  // with {tokens} filled from vals() at the moment of the click (matches the tool's current state).
  // A frame without data-ex reads its words with a short pause at each blank.
  // Blanks with data-k="a" are filled live with vals().a; cls = {a:'m', b:'w'} colours them.
  // Returns refresh(), to call whenever the tool changes. A "Hide numbers" button lets students try first.
  // Spanish (docs/GUIDELINES.md §6): put a Spanish twin <li lang="es"> right after each English <li>, with the same
  // blanks (Spanish words in their own keys, e.g. data-k="whyEs"; a dropdown keeps its data-sel and lists the same
  // options in Spanish, in the same order). An EN | ES toggle then shows one language at a time.
  function frames(el, vals, cls) {
    cls = cls || {};
    el.classList.add('vmfr');
    const live = el.querySelectorAll('.blank[data-k]');
    const hasEs = !!el.querySelector('li[lang="es"]');
    if (live.length || hasEs) {
      el.insertAdjacentHTML('beforebegin', `<div class="frtools">${hasEs ? '<span class="modes frlang" role="group" aria-label="Sentence language"><button type="button" data-l="en" aria-pressed="true" aria-label="English">EN</button><button type="button" data-l="es" aria-pressed="false" aria-label="Español">ES</button></span>' : ''}${live.length ? '<button type="button" class="btn frhide" aria-pressed="false">Hide numbers</button><span class="small">Numbers match the tool above. Hide them to let students try first.</span>' : ''}</div>`);
      const bar = el.previousElementSibling, hb = bar.querySelector('.frhide');
      if (hb) hb.addEventListener('click', e => {
        const h = el.classList.toggle('hidenums');
        e.currentTarget.textContent = h ? 'Show numbers' : 'Hide numbers';
        e.currentTarget.setAttribute('aria-pressed', h);
      });
      bar.querySelectorAll('.frlang button').forEach(b => b.addEventListener('click', () => {
        const es = b.dataset.l === 'es';
        el.classList.toggle('fr-es', es);
        bar.querySelectorAll('.frlang button').forEach(x => x.setAttribute('aria-pressed', x === b));
      }));
    }
    // <span class="blank" data-sel="way" data-opts="a|b|c"> becomes a dropdown students choose from
    el.querySelectorAll('.blank[data-opts]').forEach(bl => {
      const sel = document.createElement('select');
      sel.className = 'frsel'; sel.dataset.sel = bl.dataset.sel;
      sel.setAttribute('aria-label', 'Choose one');
      sel.innerHTML = bl.dataset.opts.split('|').map(o => `<option>${esc(o)}</option>`).join('');
      // A <select> never wraps its text, so a long choice was cut off on phones ("the same and the starts are the sa").
      // The chosen text is shown in a span that wraps; the real select lies invisible on top of it, so a tap still opens it.
      const pick = document.createElement('span'); pick.className = 'frpick';
      const txt = document.createElement('span'); txt.className = 'frtxt'; txt.setAttribute('aria-hidden', 'true');
      pick.append(txt, sel); bl.replaceWith(pick);
      txt.textContent = sel.value;
      sel.addEventListener('change', () => {
        // English and Spanish dropdowns with the same data-sel stay on the same choice
        el.querySelectorAll(`select.frsel[data-sel="${sel.dataset.sel}"]`).forEach(x => { x.selectedIndex = sel.selectedIndex; x.previousElementSibling.textContent = x.value; });
        refresh();
      });
    });
    // the English dropdown's value is the key (tools look up their reasons by the English option)
    const choices = () => { const o = {}; el.querySelectorAll('li:not([lang="es"]) select.frsel').forEach(x => o[x.dataset.sel] = x.value); return o; };
    function refresh() {
      const v = vals ? vals(choices()) : {};
      live.forEach(s => { const k = s.dataset.k; s.textContent = k in v ? v[k] : ''; s.className = 'blank fill ' + (cls[k] || '') + (s.hasAttribute('data-long') ? ' long' : ''); });
    }
    // keep a blank together with the punctuation right after it, so "2." never splits across lines
    el.querySelectorAll('.blank, .frpick').forEach(bl => {
      const t = bl.nextSibling;
      if (!bl.hasAttribute('data-long') && t && t.nodeType === 3 && /^[.,:;!?]/.test(t.textContent)) {
        const w = document.createElement('span'); w.className = 'nw';
        bl.replaceWith(w); w.append(bl, t.textContent[0]); t.textContent = t.textContent.slice(1);
      }
    });
    el.querySelectorAll('li').forEach(li => {
      // speaker first, sentence beside it: the button never ends up alone on a new line
      const ft = document.createElement('span'); ft.className = 'ft';
      while (li.firstChild) ft.append(li.firstChild);
      li.append(ft);
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'spk'; b.innerHTML = SPK;
      const es = li.lang === 'es';
      b.setAttribute('aria-label', es ? 'Escuchar esta oración' : li.dataset.ex ? 'Listen to an example sentence' : 'Listen to this sentence');
      b.addEventListener('click', () => {
        refresh(); // read exactly what is on screen right now
        const hidden = el.classList.contains('hidenums');
        const c = ft.cloneNode(true);
        c.querySelectorAll('.blank').forEach(x => {
          const v = x.dataset.k ? (hidden ? ', ... ' : x.textContent) : (x.dataset.eg || ', ... ');
          x.replaceWith(v);
        });
        c.querySelectorAll('.frtxt').forEach(x => x.remove());
        c.querySelectorAll('select').forEach(x => x.replaceWith(ft.querySelector(`select[data-sel="${x.dataset.sel}"]`).value));
        let t = c.textContent.replace(/\s+/g, ' ').trim();
        if (es) say(speakableEs(t), 'es-US');
        else say(t.replace(/(\d)\s*:\s*(\d)/g, '$1 to $2'), 'en-US');
      });
      li.prepend(b);
    });
    refresh();
    return refresh;
  }

  // ---------- exit ticket: [[question, [options], correctIndex, hint], ...] ----------
  // qs: array of [question, [options], correctIndex, hint]  (fixed ticket)
  //  or a function returning [{q, fig, opts:[...], ans: index, hint, optFigs?:[fig per option]}]  (new random ticket each time)
  //  optFigs = picture answers (e.g. "Which graph is proportional?"): opts stay short labels ('Graph A'…), optFigs[i] is VM.fig.* for opts[i]
  // "Show answer(s)" toggle that sits inside its own section (practice / exit ticket), teacher + present only
  function ansBtn(box, label) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn nostudent ansbtn'; b.setAttribute('aria-pressed', 'false'); b.textContent = 'Show ' + label;
    b.addEventListener('click', () => { const on = box.classList.toggle('show-ans'); b.setAttribute('aria-pressed', on); b.textContent = (on ? 'Hide ' : 'Show ') + label; });
    return b;
  }

  // opt (optional) = {code: 'AF', title, std}: adds a Form Code (e.g. AF-104) to each new ticket and a
  // "Print (4-per-page)" button: page 1 = 4 copies of this exact ticket, page 2 = teacher answer key, same code.
  function quiz(el, scoreEl, qs, opt) {
    const right = new Set(); let cur = [], form = '';
    const norm = q => Array.isArray(q) ? { q: q[0], opts: q[1], ans: q[2], hint: q[3] } : q;
    function shuffle(q) {
      const idx = q.opts.map((_, i) => i);
      for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }   // fair shuffle: each position equally likely
      const lab = q.optFigs && q.opts.every(o => /^\S+(\s\S+)?\s[A-D]$/.test(o));   // "Graph A"… keeps its letter in order
      return { ...q, opts: idx.map((i, j) => lab ? q.opts[i].replace(/[A-D]$/, 'ABCD'[j]) : q.opts[i]), optFigs: q.optFigs ? idx.map(i => q.optFigs[i]) : null, ans: idx.indexOf(q.ans) };
    }
    function build() {
      cur = (typeof qs === 'function' ? qs().map(norm).map(shuffle) : qs.map(norm));
      right.clear(); scoreEl.textContent = '';
      if (opt && opt.code) { form = opt.code + '-' + rnd(100, 999); const fc = el.parentNode.querySelector('.formcode'); if (fc) fc.innerHTML = `<small>Form</small> ${esc(form)}`; }
      el.innerHTML = cur.map((q, i) => `<div class="q"><p>${i + 1}. ${esc(q.q)}</p>${q.fig ? `<div class="qfig">${q.fig}</div>` : ''}<div class="opts${q.optFigs ? ' figopts' : ''}">${q.opts.map((o, j) => `<button type="button" data-q="${i}" data-o="${j}"${j === q.ans ? ' data-c' : ''}>${q.optFigs ? `<span class="qfig">${q.optFigs[j] || ''}</span>` : ''}${esc(o)}</button>`).join('')}</div><div class="fb" aria-live="polite"></div></div>`).join('');
    }
    if (typeof qs === 'function') {
      el.insertAdjacentHTML('beforebegin', `<div class="btns" style="margin:4px 0 6px"><button type="button" class="btn">New exit ticket</button></div>`);
      el.previousElementSibling.querySelector('button').addEventListener('click', build);
      el.previousElementSibling.append(ansBtn(el, 'answers'));
      if (opt && opt.code) {
        const pb = document.createElement('button');
        pb.type = 'button'; pb.className = 'btn teacher'; pb.textContent = 'Print (4-per-page)';
        pb.title = 'Page 1: 4 copies of this ticket to cut apart. Page 2: answer key with the same Form Code.';
        pb.addEventListener('click', () => printTickets(cur, form, opt));
        // Form Code = tool code (2 letters, unique per tool, list in docs/LESSON_GUIDELINES.md §4) + a number for this
        // ticket. Kept beside the Print button in one unbreakable group, so the two never split on a phone.
        const fc = document.createElement('span'); fc.className = 'formcode';
        fc.title = `Form Code: printed on each ticket and on its answer key. ${opt.code} = ${opt.title}; the number changes with every new ticket.`;
        const grp = document.createElement('span'); grp.className = 'printgrp teacher'; grp.append(pb, fc);
        pb.className = 'btn';
        el.previousElementSibling.append(grp);
      }
    } else el.insertAdjacentElement('beforebegin', ansBtn(el, 'answers'));
    el.addEventListener('click', e => {
      const b = e.target.closest('button[data-q]'); if (!b) return;
      const i = +b.dataset.q, ok = +b.dataset.o === cur[i].ans;
      b.parentNode.querySelectorAll('button').forEach(x => x.classList.remove('ok', 'bad'));
      b.classList.add(ok ? 'ok' : 'bad');
      b.parentNode.nextElementSibling.textContent = ok ? 'Correct!' : 'Try again. Hint: ' + cur[i].hint;
      ok ? right.add(i) : right.delete(i);
      scoreEl.textContent = `Score: ${right.size} / ${cur.length}`;
    });
    build();
  }


  // ---------- printable exit tickets: 4 per page + answer key (same Form Code) ----------
  // Built on demand in #vmtix, laid out in inches so it can be measured on screen and shrunk to fit a quarter page.
  function printTickets(items, form, opt) {
    let box = document.getElementById('vmtix');
    if (!box) { box = document.createElement('div'); box.id = 'vmtix'; box.setAttribute('aria-hidden', 'true'); document.body.append(box); }
    const L = 'ABCD', title = opt.title || document.title, std = opt.std || '';
    const one = `<div class="tix"><div class="tix-in"><div class="tix-head"><b>Exit ticket · ${esc(title)}</b><span class="tix-code">Form ${esc(form)}</span></div>
      <div class="tix-name">Name: ______________________ Date: ________</div>
      <ol class="tix-qs">${items.map(q => `<li><p>${esc(q.q)}</p>${q.fig ? `<div class="qfig">${q.fig}</div>` : ''}<ol class="tix-opts${q.optFigs ? ' figs' : ''}">${q.opts.map((o, j) => `<li><b>${L[j]}.</b> ${q.optFigs ? `<span class="qfig">${q.optFigs[j] || ''}</span>` : esc(o)}</li>`).join('')}</ol></li>`).join('')}</ol>
      <div class="tix-foot">visiblemath.org</div></div></div>`;
    box.innerHTML = `<div class="tix-page"><div class="tix-grid">${one.repeat(4)}</div></div>
      <div class="tix-key"><div class="tix-head"><b>Teacher answer key · ${esc(title)}</b><span class="tix-code">Form ${esc(form)}</span></div>
      <p class="small">${esc(std)} · Match the Form Code on each ticket before grading.</p>
      <p class="key-quick">${items.map((q, i) => `<span>${i + 1}. <b>${L[q.ans]}</b></span>`).join('')}</p>
      <ol>${items.map(q => `<li><p>${esc(q.q)}</p><p><b>Answer: ${L[q.ans]}. ${esc(q.opts[q.ans])}</b></p>${(q.tips || []).length ? `<p>Solution: ${esc(q.tips[0])}</p>` : ''}${(q.why || []).some(Boolean) ? `<ul>${q.opts.map((o, j) => j !== q.ans && q.why && q.why[j] ? `<li>${L[j]}. ${esc(o)}: ${esc(q.why[j])}</li>` : '').join('')}</ul>` : ''}</li>`).join('')}</ol></div>`;
    document.body.classList.add('print-tix');
    // shrink the tickets (all 4 are the same) so one fits its quarter page; measured in screen pixels
    const t = box.querySelector('.tix'), ins = box.querySelectorAll('.tix-in');
    ins.forEach(x => { x.style.zoom = ''; });
    const cs = getComputedStyle(t), avail = t.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const need = t.querySelector('.tix-in').getBoundingClientRect().height;
    if (need > avail) { const z = Math.max(0.55, Math.floor(avail / need * 50) / 50); ins.forEach(x => { x.style.zoom = z; }); }
    printNow('tix');
  }

  // ---------- print from a tap (worksheet, exit tickets) ----------
  // Call it straight from the click handler, never after a timeout or await: Safari counts a late print() as
  // "automatic printing" and blocks it. A second tap while the dialog opens is ignored (a double print is blocked too).
  // Print CSS hides most of the page, so the browser scrolls to the top; afterwards we go back to the same spot.
  // iPhone/iPad Safari allows ONE print() per tab without asking; every later print shows its own
  // "blocked from automatically printing" alert (Allow prints). No page code can avoid it, so we say so beside the button.
  let printing = false, printed = 0, tapped = null;
  const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  addEventListener('click', e => { tapped = e.target.closest && e.target.closest('button'); }, true);
  function iosNote(btn) {
    if (!IOS || !btn || document.getElementById('vmprnote')) return;
    const n = document.createElement('p'); n.id = 'vmprnote'; n.className = 'small prnote'; n.setAttribute('role', 'status');
    n.textContent = 'iPhone/iPad: to print again, Safari asks first. Tap Allow. (A new tab prints without asking.)';
    (btn.closest('.btns, .printgrp') || btn).insertAdjacentElement('afterend', n);
  }
  // Which page part prints is set by body.print-tix (exit tickets) or not (worksheet). On iPhone, print() returns at once
  // and the sheet can open much later (after "Allow"), so print-tix must NOT be removed on a timer: it stays until
  // afterprint (not iOS, where it may come early), the next tap on the page, or the next print of the other kind.
  const tixOff = () => document.body.classList.remove('print-tix');
  function printNow(mode) {
    if (printing) return;
    if (mode !== 'tix') tixOff();
    printing = true;
    const btn = tapped;
    const x = scrollX, y = scrollY, mq = matchMedia('print');
    let fin = false;
    const back = () => { if (!mq.matches) scrollTo(x, y); };
    const end = () => {
      if (fin) return; fin = true; printing = false;
      removeEventListener('afterprint', end); mq.removeEventListener && mq.removeEventListener('change', onMq);
      if (mode === 'tix' && !IOS) tixOff();
      back(); requestAnimationFrame(back); setTimeout(back, 300);
    };
    const onMq = e => { if (!e.matches) end(); };
    addEventListener('afterprint', end);
    if (mq.addEventListener) mq.addEventListener('change', onMq);
    try { window.print(); } catch (e) {}
    if (++printed === 1) iosNote(btn);
    if (mode === 'tix') addEventListener('pointerdown', tixOff, { capture: true, once: true });
    // browsers that return from print() without an afterprint event: still unlock and restore
    setTimeout(() => { if (!mq.matches && !fin) { printing = false; back(); } }, 1500);
  }

  // ---------- differentiation: "Need a hint?" (one step at a time) + "Challenge", with EN | ES ----------
  // el = <div class="vmlang diff"> holding: .diffbar with buttons [data-panel="<id>"], and panels <section id> hidden.
  // Any element with lang="en" / lang="es" inside el shows one language at a time (toggle added to .diffbar).
  // A hint panel has <ol class="hsteps"> (one <li> per step) and buttons .hnext / .hreset: steps show one at a time.
  // <b data-k="a"> spans fill from vals() (live numbers, same as VM.frames). Returns refresh().
  function supports(el, vals) {
    const bar = el.querySelector('.diffbar');
    bar.insertAdjacentHTML('beforeend', '<span class="modes frlang" role="group" aria-label="Language / Idioma"><button type="button" data-l="en" aria-pressed="true" aria-label="English">EN</button><button type="button" data-l="es" aria-pressed="false" aria-label="Español">ES</button></span>');
    bar.querySelectorAll('.frlang button').forEach(b => b.addEventListener('click', () => {
      el.classList.toggle('l-es', b.dataset.l === 'es');
      bar.querySelectorAll('.frlang button').forEach(x => x.setAttribute('aria-pressed', x === b));
    }));
    const btns = [...bar.querySelectorAll('button[data-panel]')];
    btns.forEach(b => {
      const p = document.getElementById(b.dataset.panel);
      b.setAttribute('aria-controls', p.id); b.setAttribute('aria-expanded', 'false');
      b.addEventListener('click', () => {
        const open = p.hidden;
        btns.forEach(x => { if (x !== b) { x.setAttribute('aria-expanded', 'false'); document.getElementById(x.dataset.panel).hidden = true; } });
        p.hidden = !open; b.setAttribute('aria-expanded', open);
      });
    });
    el.querySelectorAll('.hsteps').forEach(ol => {
      const p = ol.closest('section'), steps = [...ol.children], nx = p.querySelector('.hnext'), rs = p.querySelector('.hreset'), ct = p.querySelector('.hcount');
      let shown = 1;
      const show = () => {
        steps.forEach((s, i) => { s.hidden = i >= shown; });
        nx.hidden = shown >= steps.length; rs.hidden = shown < 2;
        if (ct) ct.innerHTML = `<span lang="en">Step ${shown} of ${steps.length}</span><span lang="es">Paso ${shown} de ${steps.length}</span>`;
      };
      nx.addEventListener('click', () => { shown++; show(); if (nx.hidden) rs.focus(); });
      rs.addEventListener('click', () => { shown = 1; show(); nx.focus(); });
      show();
    });
    function refresh() {
      const v = vals ? vals() : {};
      el.querySelectorAll('[data-k]').forEach(s => { if (s.dataset.k in v) s.textContent = v[s.dataset.k]; });
    }
    refresh();
    return refresh;
  }

  // ---------- small pictures for questions (HTML/SVG strings, work on screen and in print) ----------
  // colours: 'm' = red accent, 'w' = blue line colour
  let figN = 0;   // unique ids for clipPaths inside figures
  const fig = {
    // tape([['Melon', 3, 'm'], ['Water', 2, 'w']], '?') -> rows of equal boxes, each labelled.
    // Every box is the same size in every row (one "part"); a shorter row is just shorter — no empty grid slots.
    // Width = n/m of the longest row, corrected for the 3px gaps so the boxes line up exactly.
    tape(rows, label) {
      const m = Math.max(...rows.map(r => r[1]));
      return `<div class="ftape">${rows.map(r => `<span>${esc(r[0])}</span><div style="grid-template-columns:repeat(${r[1]},minmax(0,1fr));width:${r[1] === m ? '100%' : `calc((100% + 3px) * ${r[1]} / ${m} - 3px)`}">${Array.from({ length: r[1] }, () => `<i class="${r[2]}">${esc(label == null ? '' : label)}</i>`).join('')}</div>`).join('')}</div>`;
    },
    // dnl('Melon (c)', [0,3,6,9], 'Water (c)', [0,2,4,'?'])
    dnl(t1, top, t2, bot) {
      const n = top.length, W = 320, L = 70, R = 14, X = i => L + i * (W - L - R) / (n - 1);
      let s = `<svg viewBox="0 0 ${W} 96" class="fdnl" role="img" aria-label="Double number line"><text x="2" y="34" class="fm">${esc(t1)}</text><text x="2" y="72" class="fw">${esc(t2)}</text><line x1="${L}" y1="30" x2="${W - R}" y2="30"/><line x1="${L}" y1="68" x2="${W - R}" y2="68"/>`;
      top.forEach((v, i) => { const x = X(i), q1 = v === '?', q2 = bot[i] === '?';
        s += `<line x1="${x}" y1="24" x2="${x}" y2="36"/><line x1="${x}" y1="62" x2="${x}" y2="74"/><text x="${x}" y="17" text-anchor="middle" class="${q1 ? 'fq' : 'fm'}">${esc(v)}</text><text x="${x}" y="91" text-anchor="middle" class="${q2 ? 'fq' : 'fw'}">${esc(bot[i])}</text>`; });
      return s + '</svg>';
    },
    // table(['Batches','Melon','Water'], [[1,3,2],[2,6,4],[5,'?',10]])
    table(head, rows) {
      return `<table class="ftab"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td class="${c === '?' ? 'fq' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    },
    // graph({k:2.5, b:0, xmax:6, ymax:20, pts:[[1,2.5]], ylab:'$'}) -> small line graph
    graph(o) {
      const W = 320, H = 200, L = 34, B = 26, T = 10, R = 12, xm = o.xmax || 6, ym = o.ymax || 20, b0 = o.b || 0;
      const X = x => L + x / xm * (W - L - R), Y = y => H - B - y / ym * (H - B - T);
      let s = `<svg viewBox="0 0 ${W} ${H}" class="fgraph" role="img" aria-label="Line graph">`;
      for (let x = 0; x <= xm; x++) s += `<line class="g" x1="${X(x)}" y1="${T}" x2="${X(x)}" y2="${H - B}"/><text x="${X(x)}" y="${H - 8}" text-anchor="middle">${x}</text>`;
      const step = o.ystep || Math.max(1, Math.round(ym / 5));
      for (let y = 0; y <= ym; y += step) s += `<line class="g" x1="${L}" y1="${Y(y)}" x2="${W - R}" y2="${Y(y)}"/><text x="${L - 5}" y="${Y(y) + 4}" text-anchor="end">${(o.ylab || '') + y}</text>`;
      s += `<line class="ax" x1="${L}" y1="${Y(0)}" x2="${W - R}" y2="${Y(0)}"/><line class="ax" x1="${L}" y1="${Y(0)}" x2="${L}" y2="${T}"/>`;
      const xe = Math.min(xm, (ym - b0) / o.k);
      s += `<line class="ln" x1="${X(0)}" y1="${Y(b0)}" x2="${X(xe)}" y2="${Y(b0 + o.k * xe)}"/>`;
      (o.pts || []).forEach(p => { s += `<circle class="pt" cx="${X(p[0])}" cy="${Y(p[1])}" r="6"/>` + (p[2] ? `<text class="pl" x="${X(p[0]) + 9}" y="${Y(p[1]) - 8}">${esc(p[2])}</text>` : ''); });
      return s + '</svg>';
    },
    // lines({lines:[{m:30,b:0,c:'m',lab:'A'},{m:20,b:100,c:'w',lab:'B'}], xmax:20, xstep:2, ymax:1000, ystep:100,
    //   xmin:0, ymin:0, xlab:'minutes', ylab:'feet', pts:[[10,300,'(10, 300)']], vx:6, S:22})
    // -> two (or more) lines on a grid with SQUARE cells (1 cell = xstep across = ystep up). Line c 'w' is dashed so it
    // never relies on colour alone; each line gets its label at its end. Lines are clipped to the window. vx = a dashed
    // vertical marker. Only svg tags + CSS variables (safe for the game and for print). Clip ids are unique per call.
    lines(o) {
      const xn = o.xmin || 0, yn = o.ymin || 0, xm = o.xmax, ym = o.ymax, xs = o.xstep || 1, ys = o.ystep || 1;
      const nx = Math.round((xm - xn) / xs), ny = Math.round((ym - yn) / ys), S = o.S || Math.min(24, Math.floor(250 / Math.max(nx, ny)));
      const sg = v => v < 0 ? '−' + num(-v) : num(v), wl = Math.max(...[yn, ym].map(v => sg(v).length));
      const L = 14 + wl * 7.5, T = o.ylab ? 24 : 12, R = 26, B = o.xlab ? 40 : 24, W = L + nx * S + R, H = T + ny * S + B;
      const X = x => L + (x - xn) / xs * S, Y = y => T + (ym - y) / ys * S, id = 'fl' + (++figN);
      let s = `<svg viewBox="0 0 ${+W.toFixed(1)} ${H}" class="fgraph" role="img" aria-label="${esc(o.aria || 'Graph of two lines')}">`;
      for (let i = 0; i <= nx; i++) { const v = xn + i * xs, every = nx > 12 ? 2 : 1;
        s += `<line class="g" x1="${X(v)}" y1="${T}" x2="${X(v)}" y2="${Y(yn)}"/>` + (i % every === 0 ? `<text x="${X(v)}" y="${Y(yn) + 16}" text-anchor="middle">${sg(v)}</text>` : ''); }
      for (let i = 0; i <= ny; i++) { const v = yn + i * ys, every = ny > 12 ? 2 : 1;
        s += `<line class="g" x1="${L}" y1="${Y(v)}" x2="${X(xm)}" y2="${Y(v)}"/>` + (i % every === 0 ? `<text x="${L - 5}" y="${Y(v) + 4}" text-anchor="end">${sg(v)}</text>` : ''); }
      const ax = Math.max(xn, Math.min(xm, 0)), ay = Math.max(yn, Math.min(ym, 0));
      s += `<line class="ax" x1="${L}" y1="${Y(ay)}" x2="${X(xm)}" y2="${Y(ay)}"/><line class="ax" x1="${X(ax)}" y1="${Y(yn)}" x2="${X(ax)}" y2="${T}"/>`;
      if (o.xlab) s += `<text x="${(L + X(xm)) / 2}" y="${H - 6}" text-anchor="middle" font-weight="800">${esc(o.xlab)}</text>`;
      if (o.ylab) s += `<text x="4" y="14" font-weight="800">${esc(o.ylab)}</text>`;
      s += `<defs><clipPath id="${id}"><rect x="${L}" y="${T}" width="${nx * S}" height="${ny * S}"/></clipPath></defs>`;
      if (o.vx != null && o.vx >= xn && o.vx <= xm) s += `<line x1="${X(o.vx)}" y1="${T}" x2="${X(o.vx)}" y2="${Y(yn)}" stroke="var(--gold)" stroke-width="2.5" stroke-dasharray="4 4"/>`;
      const used = [];
      (o.lines || []).forEach((l, k) => {
        let lo = xn, hi = xm;
        if (l.m) { const xa = (yn - l.b) / l.m, xb = (ym - l.b) / l.m; lo = Math.max(xn, Math.min(xa, xb)); hi = Math.min(xm, Math.max(xa, xb)); }
        else if (l.b < yn || l.b > ym) return;
        if (!(hi > lo)) return;
        const col = l.c === 'w' ? 'var(--line)' : 'var(--mark)', dash = l.c === 'w' || l.dash ? ' stroke-dasharray="9 6"' : '';
        s += `<line clip-path="url(#${id})" x1="${X(lo)}" y1="${Y(l.m * lo + l.b)}" x2="${X(hi)}" y2="${Y(l.m * hi + l.b)}" stroke="${col}" stroke-width="${dash ? 3 : 4}" stroke-linecap="round"${dash}/>`;
        if (l.lab) {   // label at the end of the line, kept inside and away from the other label
          let lx = X(hi) + 6, ly = Y(l.m * hi + l.b) + 4, anc = 'start';
          if (lx > W - 14) { lx = X(hi) - 6; anc = 'end'; ly += l.m >= 0 ? 14 : -8; }
          ly = Math.max(T + 10, Math.min(Y(yn) - 4, ly));
          while (used.some(u => Math.abs(u[0] - lx) < 26 && Math.abs(u[1] - ly) < 14)) ly += 15;
          used.push([lx, ly]);
          s += `<text x="${lx}" y="${ly}" text-anchor="${anc}" font-size="14" font-weight="800" fill="${col}" paint-order="stroke" stroke="var(--paper)" stroke-width="4">${esc(l.lab)}</text>`;
        }
      });
      (o.pts || []).forEach(p => { const px = X(p[0]), py = Y(p[1]), right = px > L + nx * S * 0.6;
        s += `<circle class="pt" cx="${px}" cy="${py}" r="6"/>` + (p[2] ? `<text class="pl" x="${right ? px - 9 : px + 9}" y="${py > T + 20 ? py - 9 : py + 20}" text-anchor="${right ? 'end' : 'start'}">${esc(p[2])}</text>` : ''); });
      return s + '</svg>';
    },
    // tri('3 ft', '4 ft', '?') -> right triangle; legs a (bottom) and b (side); w,h set the shape
    tri(a, b, c, w, h) {
      w = w || 4; h = h || 3;
      // leave room for the labels: ~11px per character at 16px bold, so no label is cut off at the edges
      const tw = t => String(t).length * 11, sc = Math.min(200 / w, 120 / h), y0 = 150;
      const x0 = Math.max(50, tw(b) + 16), x1 = x0 + w * sc, y1 = y0 - h * sc;
      const vw = Math.max(300, x1 + 20, (x0 + x1) / 2 + 14 + tw(c) + 8, (x0 + x1) / 2 + tw(a) / 2 + 8);
      return `<svg viewBox="0 0 ${vw} 180" class="ftri" role="img" aria-label="Right triangle">
        <polygon points="${x0},${y0} ${x1},${y0} ${x0},${y1}"/><polyline class="ra" points="${x0 + 12},${y0} ${x0 + 12},${y0 - 12} ${x0},${y0 - 12}"/>
        <text x="${(x0 + x1) / 2}" y="${y0 + 22}" text-anchor="middle" class="la">${esc(a)}</text>
        <text x="${x0 - 8}" y="${(y0 + y1) / 2 + 5}" text-anchor="end" class="lb">${esc(b)}</text>
        <text x="${(x0 + x1) / 2 + 14}" y="${(y0 + y1) / 2 - 6}" class="lc">${esc(c)}</text></svg>`;
    },
    // grid([1,2],[5,5], 8) -> coordinate plane with two points and the right triangle between them
    grid(p, q, n) {
      n = n || 8; const S = 26, O = 26, size = O + n * S + 10, X = x => O + x * S, Y = y => size - O - y * S + 10;
      let s = `<svg viewBox="0 0 ${size} ${size + 10}" class="fgrid" role="img" aria-label="Coordinate plane">`;
      for (let i = 0; i <= n; i++) s += `<line class="g" x1="${X(i)}" y1="${Y(0)}" x2="${X(i)}" y2="${Y(n)}"/><line class="g" x1="${X(0)}" y1="${Y(i)}" x2="${X(n)}" y2="${Y(i)}"/><text x="${X(i)}" y="${Y(0) + 16}" text-anchor="middle">${i}</text>` + (i ? `<text x="${X(0) - 6}" y="${Y(i) + 4}" text-anchor="end">${i}</text>` : '');
      s += `<line class="ax" x1="${X(0)}" y1="${Y(0)}" x2="${X(n)}" y2="${Y(0)}"/><line class="ax" x1="${X(0)}" y1="${Y(0)}" x2="${X(0)}" y2="${Y(n)}"/>`;
      s += `<polyline class="legs" points="${X(p[0])},${Y(p[1])} ${X(q[0])},${Y(p[1])} ${X(q[0])},${Y(q[1])}"/><line class="hyp" x1="${X(p[0])}" y1="${Y(p[1])}" x2="${X(q[0])}" y2="${Y(q[1])}"/>`;
      [[p, 'A', 6, 22], [q, 'B', 8, -10]].forEach(([pt, l, dx, dy]) => s += `<circle class="pt" cx="${X(pt[0])}" cy="${Y(pt[1])}" r="6"/><text class="pl" x="${X(pt[0]) + dx}" y="${Y(pt[1]) + dy}">${l}(${pt[0]}, ${pt[1]})</text>`);
      return s + '</svg>';
    },
    // ray({b: 8, op: '<'}) -> number line with the solution of x op b: open dot for < >, closed (filled) dot for ≤ ≥,
    // shaded ray with an arrow toward the solutions. Options: min, max (window; default 12 wide around b), bl (label
    // for b, e.g. '6.85…'), test: value + ok: true/false (a test point above the line with ✓ / ✗), name ('x').
    // No op → a plain number line (for dots added by a page). The svg carries data-min/max/l/r/w so a page can map a
    // pointer to a value. Only svg tags + CSS variables (safe for the game and for print).
    ray(o) {
      const W = 320, H = o.test != null ? 78 : 60, L = 18, R = 18, y = H - 30;
      let mn = o.min, mx = o.max;
      if (mn == null) { mn = o.b <= 9 && o.b >= 0 ? 0 : Math.floor(o.b) - 6; }
      if (mx == null) mx = mn + 12;
      const X = v => L + (v - mn) / (mx - mn) * (W - L - R), span = mx - mn;
      const step = o.step || (span <= 14 ? 1 : span <= 28 ? 2 : 5), lab = span / step > 14 ? 2 : 1;
      let s = `<svg viewBox="0 0 ${W} ${H}" class="fray" role="img" aria-label="${o.op ? `Number line: ${esc(o.name || 'x')} ${esc(o.op)} ${esc(o.bl || num(o.b))}` : 'Number line'}" data-min="${mn}" data-max="${mx}" data-l="${L}" data-r="${R}" data-w="${W}">`;
      s += `<line x1="${L - 10}" y1="${y}" x2="${W - L + 10}" y2="${y}" stroke="var(--ink)" stroke-width="2"/><polygon points="${W - 2},${y} ${W - 12},${y - 5} ${W - 12},${y + 5}" fill="var(--ink)"/><polygon points="2,${y} 12,${y - 5} 12,${y + 5}" fill="var(--ink)"/>`;
      for (let v = Math.ceil(mn / step) * step, i = 0; v <= mx + 1e-9; v += step, i++) {
        s += `<line x1="${X(v)}" y1="${y - 6}" x2="${X(v)}" y2="${y + 6}" stroke="var(--ink)" stroke-width="1.5"/>`;
        if (i % lab === 0) s += `<text x="${X(v)}" y="${y + 22}" text-anchor="middle" font-size="12" fill="var(--mute)">${v < 0 ? '−' + num(-v) : num(v)}</text>`;
      }
      if (o.op) {
        const left = o.op === '<' || o.op === '≤', closed = o.op === '≤' || o.op === '≥', xb = X(o.b), xe = left ? 4 : W - 4;
        s += `<line x1="${xb}" y1="${y}" x2="${left ? xe + 10 : xe - 10}" y2="${y}" stroke="var(--mark)" stroke-width="7" stroke-linecap="round" opacity=".85"/>`;
        s += `<polygon points="${xe},${y} ${left ? xe + 14 : xe - 14},${y - 9} ${left ? xe + 14 : xe - 14},${y + 9}" fill="var(--mark)"/>`;
        s += `<circle cx="${xb}" cy="${y}" r="7.5" fill="${closed ? 'var(--mark)' : 'var(--paper)'}" stroke="var(--mark)" stroke-width="3"/>`;
        s += `<text x="${xb}" y="${y - 13}" text-anchor="middle" font-size="13" font-weight="800" fill="var(--mark)">${esc(o.bl || (o.b < 0 ? '−' + num(-o.b) : num(o.b)))}</text>`;
      }
      if (o.test != null) {
        const xt = Math.max(L, Math.min(W - R, X(o.test))), c = o.ok ? 'var(--g6)' : 'var(--ink)';
        s += `<line x1="${xt}" y1="${y - 26}" x2="${xt}" y2="${y - 2}" stroke="${c}" stroke-width="2" stroke-dasharray="3 3"/><circle cx="${xt}" cy="${y - 36}" r="11" fill="${c}"/><text x="${xt}" y="${y - 31}" text-anchor="middle" font-size="14" font-weight="800" fill="var(--paper)">${o.ok ? '✓' : '✗'}</text>`;
      }
      return s + '</svg>';
    },
    // icons(5, 'taco') -> a row of simple drawn items, with an optional price tag
    icons(n, kind, tag) {
      const one = kind === 'taco'
        ? '<svg viewBox="0 0 40 26" width="40" height="26" aria-hidden="true"><path d="M3 23 A17 17 0 0 1 37 23 Z" fill="#f2c14e" stroke="#b7791f" stroke-width="2"/><path d="M9 21 q4 -6 8 -2 q4 -6 8 -2 q4 -5 7 1" fill="none" stroke="#3a9d4a" stroke-width="3" stroke-linecap="round"/></svg>'
        : '<svg viewBox="0 0 26 26" width="26" height="26" aria-hidden="true"><circle cx="13" cy="13" r="11" fill="currentColor"/></svg>';
      return `<div class="ficons">${Array.from({ length: n }, () => one).join('')}${tag ? `<span class="ftag">${esc(tag)}</span>` : ''}</div>`;
    }
  };


  // ---------- tool search (homepage catalog + /host setup share this one matcher) ----------
  // t = {title, desc, kw, std: ['6.RP.A.3'…], grade}. Every word of the query must match (AND). A word matches:
  //  6 / 7 / 8 → that grade · a domain (rp, ns, ee, g, f, sp) → any standard with that domain, every grade ·
  //  a code piece with a dot or digit (7.ee, ns.c, 8.g.b, 6.rp.a.3) → any standard containing it, from the start of a part ·
  //  otherwise any WORD of the tool's text by prefix (propor → proportional; "ee" never matches inside "see"),
  //  or through CONCEPTS. "AZ" is ignored.
  const search = (() => {
    const CONCEPTS = {   // teacher words → exact phrases the tools use (used only when the word itself is not in a tool)
      slope: ['rate of change', 'linear function'], proportional: ['proportional', 'constant of proportionality'], proportion: ['proportional'],
      integer: ['integers'], integers: ['integers'], ratio: ['ratio'], rate: ['unit rate', 'rate of change'],
      pythagoras: ['pythagorean'], equation: ['equation'], fraction: ['rational numbers'], fractions: ['rational numbers'],
      decimal: ['rational numbers'], decimals: ['rational numbers'], percent: ['percent'], linear: ['linear function'],
      triangle: ['right triangle'], absolute: ['absolute value'], graph: ['graph'], intercept: ['initial value', 'y-intercept']
    };
    // AZ domains (the letters in 6.NS.C.5). Typing a domain (ns, rp, ee, g, f, sp) finds every unit with it, in any grade.
    const DOMAINS = { RP: 'Ratios & proportions', NS: 'Number system', EE: 'Expressions & equations', G: 'Geometry', F: 'Functions', SP: 'Statistics & probability' };
    const domOf = c => (String(c).split('.')[1] || '').toUpperCase();
    const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/<[^>]+>/g, ' ');
    const hay = t => t._h || (t._h = norm([t.title, t.desc, t.kw, t.std.join(' '), `grade ${t.grade} g${t.grade} ${t.grade}th`].join(' ')));
    const inStd = (t, w) => t.std.some(c => ('.' + norm(c)).includes('.' + w));
    function match(t, q) {
      const words = norm(q).split(/[\s,;]+/).map(w => w.replace(/^\.+|\.+$/g, '')).filter(w => w && w !== 'az');
      if (!words.length) return true;
      const h = hay(t), list = h.split(/[^a-z0-9.]+/);
      return words.every(w => {
        if (/^[678]$/.test(w)) return t.grade === +w;
        if (DOMAINS[w.toUpperCase()]) return t.std.some(c => domOf(c) === w.toUpperCase());
        if (/[.\d]/.test(w) && inStd(t, w)) return true;
        if (list.some(x => x.startsWith(w))) return true;
        return (CONCEPTS[w] || []).some(phrase => h.includes(phrase));
      });
    }
    return { match, DOMAINS, domOf, norm, CONCEPTS };
  })();

  // ---------- random practice ----------
  // gen() -> {q: text, a: number, unit: text, steps: [text], hint: text}
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const num = n => n < 0 ? '−' + num(-n) : Number.isInteger(n) ? String(n) : String(+n.toFixed(2));   // true minus sign: −3, never -3
  const LEVELS = ['Mild', 'Medium', 'Spicy'];
  function practice(el, gen) {
    let cur, tries = 0, streak = 0, level = 1;
    el.innerHTML = `<div class="lvls" role="group" aria-label="Difficulty">${LEVELS.map((l, i) => `<button type="button" class="lvl" data-l="${i + 1}" aria-pressed="${i === 0}">${l}</button>`).join('')}</div>
      <div class="pq" aria-live="polite"></div><div class="qfig pfig" hidden></div>
      <form class="pform"><label class="sr" for="pin">Your answer</label><input id="pin" inputmode="decimal" autocomplete="off" placeholder="Your answer"><span class="punit"></span><button class="btn" type="submit">Check</button><button class="btn" type="button" data-new>New problem</button><span class="ansslot"></span></form>
      <div class="pfb" aria-live="polite"></div><p class="pans"></p><ol class="psteps" hidden></ol><p class="small pstreak"></p>`;
    const $ = s => el.querySelector(s);
    $('.ansslot').replaceWith(ansBtn(el, 'answer'));
    // never the same question template twice in a row (numbers and names blanked out)
    const tkey = q => String(q).replace(/[−-]?\$?\d[\d,.]*/g, '#').replace(/\b[A-Z][a-z]+\b/g, 'A');
    function next() {
      const last = cur && tkey(cur.q);
      for (let i = 0; i < 25; i++) { cur = gen(level); if (tkey(cur.q) !== last) break; }
      tries = 0;
      $('.pq').textContent = cur.q; $('.punit').textContent = cur.unit || '';
      $('.pfig').innerHTML = cur.fig || ''; $('.pfig').hidden = !cur.fig;
      el.vmAnswer = cur.a;
      $('.pans').textContent = 'Answer: ' + num(cur.a) + ' ' + (cur.unit || '');
      $('#pin').value = ''; $('.pfb').textContent = ''; $('.pfb').className = 'pfb';
      $('.psteps').hidden = true; $('.psteps').innerHTML = cur.steps.map(s => `<li>${esc(s)}</li>`).join('');
    }
    el.querySelector('.lvls').addEventListener('click', e => {
      const b = e.target.closest('.lvl'); if (!b) return;
      level = +b.dataset.l; streak = 0; $('.pstreak').textContent = '';
      el.querySelectorAll('.lvl').forEach(x => x.setAttribute('aria-pressed', x === b));
      next();
    });
    $('.pform').addEventListener('submit', e => {
      e.preventDefault();
      const v = parseFloat($('#pin').value.replace(/[$,\s]/g, ''));
      if (isNaN(v)) { $('.pfb').textContent = 'Type a number first.'; return; }
      const ok = Math.abs(v - cur.a) < 0.011; tries++;
      if (ok) { streak++; $('.pfb').textContent = 'Correct! ' + num(cur.a) + ' ' + (cur.unit || ''); $('.pfb').className = 'pfb yes'; $('.psteps').hidden = false; }
      else { streak = 0; $('.pfb').className = 'pfb no'; $('.pfb').textContent = tries < 2 ? 'Not yet. Hint: ' + cur.hint : 'Here is how to solve it:'; if (tries >= 2) $('.psteps').hidden = false; }
      $('.pstreak').textContent = streak > 1 ? `Streak: ${streak} in a row` + (streak >= 3 && level < 3 ? ' — ready for ' + LEVELS[level] + '?' : '') : '';
    });
    el.querySelector('[data-new]').addEventListener('click', next);
    next();
  }

  // ---------- printable worksheet ----------
  function worksheet(el, opt) {
    const n = opt.n || 8;
    function build(level) {
      level = +level || 0;
      const ps = Array.from({ length: n }, (_, i) => opt.gen(level || (i % 3) + 1));
      el.innerHTML = `<div class="ws-head"><b>${esc(opt.title)}</b><span>Name: ____________________ &nbsp; Date: __________</span></div>
        <p class="small">${esc(opt.std)} · ${level ? LEVELS[level - 1] : 'Mild, Medium and Spicy'} · visiblemath.org</p>
        <ol class="ws-list">${ps.map(p => `<li>${esc(p.q)}${p.fig ? `<div class="qfig">${p.fig}</div>` : ''}<div class="ws-ans">Answer: ______________ ${esc(p.unit || '')}</div></li>`).join('')}</ol>
        <div class="ws-key teacher"><h3>Answer key</h3><ol>${ps.map(p => `<li>${num(p.a)} ${esc(p.unit || '')}</li>`).join('')}</ol></div>`;
    }
    build();
    return build;
  }

  // clickable table rows: reachable with Tab, chosen with Enter or Space
  function rowKeys(tbody) {
    const mark = () => tbody.querySelectorAll('tr').forEach(r => { r.tabIndex = 0; });
    new MutationObserver(mark).observe(tbody, { childList: true }); mark();
    tbody.addEventListener('keydown', e => {
      const r = e.target.closest('tr'); if (!r || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault(); r.click();
      const k = Object.keys(r.dataset)[0]; const again = k && tbody.querySelector(`tr[data-${k}="${r.dataset[k]}"]`); if (again) again.focus();
    });
  }
  const money = n => '$' + n.toFixed(2);

  // ---------- game socket: each tool registers its question bank (see CLAUDE.md) ----------
  // register({id, grade, std:[...], title, gen, ticket}); a game engine reads VM.tools or listens for 'vm:tool'
  const tools = [];
  function register(t) {
    tools.push(t);
    try { document.dispatchEvent(new CustomEvent('vm:tool', { detail: t })); } catch (e) {}
    return t;
  }
  return { search, catalog, esc, rowKeys, chrome, mini, predict, challengeLink: q => chLink(q), flow, setMode, say, speakable, speakableEs, voicePicker, fig, vocab, frames, quiz, printTickets, print: () => printNow(), supports, practice, worksheet, rnd, pick, num, money, register, tools };
})();
