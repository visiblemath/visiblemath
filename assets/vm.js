// VisibleMath shared helpers: site bar with modes, footer, ELL vocabulary with speech,
// exit ticket, random practice, printable worksheet.
window.VM = (() => {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const MODES = ['teacher', 'student', 'present'];
  const SPK = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  // ---------- modes: #teacher (default), #student, #present ----------
  function setMode(m) {
    if (!MODES.includes(m)) m = 'teacher';
    document.body.dataset.mode = m;
    document.querySelectorAll('.modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m));
    if (location.hash.slice(1) !== m && (m !== 'teacher' || location.hash)) {
      try { history.replaceState(null, '', m === 'teacher' ? location.pathname : '#' + m); } catch (e) { location.hash = m; }
    }
  }

  // root = relative path to site root, e.g. "../../"; tool = true on tool pages (shows mode switch)
  function chrome(root, tool) {
    const bar = document.createElement('header');
    bar.className = 'bar';
    bar.innerHTML = `<a class="brand" href="${root}index.html">Visible<span>Math</span></a>
      <nav aria-label="Grades"><a href="${root}index.html#grade-6">Grade 6</a><a href="${root}index.html#grade-7">Grade 7</a><a href="${root}index.html#grade-8">Grade 8</a><a href="${root}about.html">About</a></nav>
      ${tool ? `<div class="modes" role="group" aria-label="View mode"><button type="button" data-m="teacher">Teacher</button><button type="button" data-m="student">Student</button><button type="button" data-m="present">Present</button></div>` : ''}`;
    document.body.prepend(bar);
    const f = document.createElement('footer');
    f.className = 'band foot';
    f.innerHTML = `<div class="wrap">VisibleMath — free interactive math tools covering the major work of Grades 6–8, aligned to the Arizona Mathematics Standards. No login, no student data collected. Created by Trung Nghia (Nathan) Nguyen, math &amp; ELL teacher.</div>`;
    const s = document.querySelector('body > script');
    document.body.insertBefore(f, s || null);
    if (tool) {
      bar.querySelector('.modes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.m); });
      addEventListener('hashchange', () => setMode(location.hash.slice(1)));
      setMode(location.hash.slice(1));
    }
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

  function say(text, lang) {
    let s;
    try { s = window.speechSynthesis; } catch (e) {}
    if (!s || typeof SpeechSynthesisUtterance === 'undefined') { tip(NO_SPEECH); return false; }
    try {
      // iOS Safari drops an utterance spoken right after cancel(), so only cancel when something is playing
      if (s.speaking || s.pending) s.cancel();
      if (s.paused) s.resume();
      const u = new SpeechSynthesisUtterance(text);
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
    el.innerHTML = words.map(w => `<div class="v"><div class="vh"><h3>${esc(w[0])}</h3>${spk(w[0] + '. ' + w[2], 'en-US', 'Listen in English: ' + w[0])}</div><div class="es">Español: ${esc(w[1])} ${spk(w[1], 'es-US', 'Escuchar en español: ' + w[1])}</div><p>${esc(w[2]).replace(/(\d) : (\d)/g, '$1\u00a0:\u00a0$2')}</p></div>`).join('');
  }
  // adds a listen button to each sentence frame inside el.
  // A frame with data-ex="For every {a} cups..." is read as a complete model sentence,
  // with {tokens} filled from vals() at the moment of the click (matches the tool's current state).
  // A frame without data-ex reads its words with a short pause at each blank.
  // Blanks with data-k="a" are filled live with vals().a; cls = {a:'m', b:'w'} colours them.
  // Returns refresh(), to call whenever the tool changes. A "Hide numbers" button lets students try first.
  function frames(el, vals, cls) {
    cls = cls || {};
    el.classList.add('vmfr');
    const live = el.querySelectorAll('.blank[data-k]');
    if (live.length) {
      el.insertAdjacentHTML('beforebegin', `<div class="frtools"><button type="button" class="btn" aria-pressed="false">Hide numbers</button><span class="small">Numbers match the tool above. Hide them to let students try first.</span></div>`);
      el.previousElementSibling.querySelector('.btn').addEventListener('click', e => {
        const h = el.classList.toggle('hidenums');
        e.currentTarget.textContent = h ? 'Show numbers' : 'Hide numbers';
        e.currentTarget.setAttribute('aria-pressed', h);
      });
    }
    // <span class="blank" data-sel="way" data-opts="a|b|c"> becomes a dropdown students choose from
    el.querySelectorAll('.blank[data-opts]').forEach(bl => {
      const sel = document.createElement('select');
      sel.className = 'frsel'; sel.dataset.sel = bl.dataset.sel;
      sel.setAttribute('aria-label', 'Choose one');
      sel.innerHTML = bl.dataset.opts.split('|').map(o => `<option>${esc(o)}</option>`).join('');
      bl.replaceWith(sel);
      sel.addEventListener('change', refresh);
    });
    const choices = () => { const o = {}; el.querySelectorAll('select.frsel').forEach(x => o[x.dataset.sel] = x.value); return o; };
    function refresh() {
      const v = vals ? vals(choices()) : {};
      live.forEach(s => { const k = s.dataset.k; s.textContent = k in v ? v[k] : ''; s.className = 'blank fill ' + (cls[k] || '') + (s.hasAttribute('data-long') ? ' long' : ''); });
    }
    // keep a blank together with the punctuation right after it, so "2." never splits across lines
    el.querySelectorAll('.blank').forEach(bl => {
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
      b.setAttribute('aria-label', li.dataset.ex ? 'Listen to an example sentence' : 'Listen to this sentence');
      b.addEventListener('click', () => {
        refresh(); // read exactly what is on screen right now
        const hidden = el.classList.contains('hidenums');
        const c = ft.cloneNode(true);
        c.querySelectorAll('.blank').forEach(x => {
          const v = x.dataset.k ? (hidden ? ', ... ' : x.textContent) : (x.dataset.eg || ', ... ');
          x.replaceWith(v);
        });
        c.querySelectorAll('select').forEach(x => x.replaceWith(ft.querySelector(`select[data-sel="${x.dataset.sel}"]`).value));
        let t = c.textContent.replace(/\s+/g, ' ').replace(/(\d)\s*:\s*(\d)/g, '$1 to $2').trim();
        say(t, 'en-US');
      });
      li.prepend(b);
    });
    refresh();
    return refresh;
  }

  // ---------- exit ticket: [[question, [options], correctIndex, hint], ...] ----------
  function quiz(el, scoreEl, qs) {
    const right = new Set();
    el.innerHTML = qs.map((q, i) => `<div class="q"><p>${esc(q[0])}</p><div class="opts">${q[1].map((o, j) => `<button type="button" data-q="${i}" data-o="${j}">${esc(o)}</button>`).join('')}</div><div class="fb" aria-live="polite"></div></div>`).join('');
    el.addEventListener('click', e => {
      const b = e.target.closest('button[data-q]'); if (!b) return;
      const i = +b.dataset.q, ok = +b.dataset.o === qs[i][2];
      b.parentNode.querySelectorAll('button').forEach(x => x.classList.remove('ok', 'bad'));
      b.classList.add(ok ? 'ok' : 'bad');
      b.parentNode.nextElementSibling.textContent = ok ? 'Correct!' : 'Try again. Hint: ' + qs[i][3];
      ok ? right.add(i) : right.delete(i);
      scoreEl.textContent = `Score: ${right.size} / ${qs.length}`;
    });
  }

  // ---------- random practice ----------
  // gen() -> {q: text, a: number, unit: text, steps: [text], hint: text}
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const num = n => Number.isInteger(n) ? String(n) : String(+n.toFixed(2));
  function practice(el, gen) {
    let cur, tries = 0, streak = 0;
    el.innerHTML = `<div class="pq" aria-live="polite"></div>
      <form class="pform"><label class="sr" for="pin">Your answer</label><input id="pin" inputmode="decimal" autocomplete="off" placeholder="Your answer"><span class="punit"></span><button class="btn" type="submit">Check</button><button class="btn" type="button" data-new>New problem</button></form>
      <div class="pfb" aria-live="polite"></div><ol class="psteps" hidden></ol><p class="small pstreak"></p>`;
    const $ = s => el.querySelector(s);
    function next() {
      cur = gen(); tries = 0;
      $('.pq').textContent = cur.q; $('.punit').textContent = cur.unit || '';
      $('#pin').value = ''; $('.pfb').textContent = ''; $('.pfb').className = 'pfb';
      $('.psteps').hidden = true; $('.psteps').innerHTML = cur.steps.map(s => `<li>${esc(s)}</li>`).join('');
    }
    $('.pform').addEventListener('submit', e => {
      e.preventDefault();
      const v = parseFloat($('#pin').value.replace(/[$,\s]/g, ''));
      if (isNaN(v)) { $('.pfb').textContent = 'Type a number first.'; return; }
      const ok = Math.abs(v - cur.a) < 0.011; tries++;
      if (ok) { streak++; $('.pfb').textContent = 'Correct! ' + num(cur.a) + ' ' + (cur.unit || ''); $('.pfb').className = 'pfb yes'; $('.psteps').hidden = false; }
      else { streak = 0; $('.pfb').className = 'pfb no'; $('.pfb').textContent = tries < 2 ? 'Not yet. Hint: ' + cur.hint : 'Here is how to solve it:'; if (tries >= 2) $('.psteps').hidden = false; }
      $('.pstreak').textContent = streak > 1 ? `Streak: ${streak} in a row` : '';
    });
    el.querySelector('[data-new]').addEventListener('click', next);
    next();
  }

  // ---------- printable worksheet ----------
  function worksheet(el, opt) {
    const n = opt.n || 8;
    function build() {
      const ps = Array.from({ length: n }, opt.gen);
      el.innerHTML = `<div class="ws-head"><b>${esc(opt.title)}</b><span>Name: ____________________ &nbsp; Date: __________</span></div>
        <p class="small">${esc(opt.std)} · visiblemath.org</p>
        <ol class="ws-list">${ps.map(p => `<li>${esc(p.q)}<div class="ws-ans">Answer: ______________ ${esc(p.unit || '')}</div></li>`).join('')}</ol>
        <div class="ws-key teacher"><h3>Answer key</h3><ol>${ps.map(p => `<li>${num(p.a)} ${esc(p.unit || '')}</li>`).join('')}</ol></div>`;
    }
    build();
    return build;
  }

  const money = n => '$' + n.toFixed(2);
  return { esc, chrome, setMode, say, voicePicker, vocab, frames, quiz, practice, worksheet, rnd, pick, num, money };
})();
