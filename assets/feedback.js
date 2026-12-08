// VisibleMath Live — after-game feedback (student phone + teacher board).
// One card per question: the question, your answer, the right answer, WHY a wrong answer happens,
// worked steps and "smart ways" (shortcuts, estimation, checks). Save as PDF (print) or download
// a self-contained .html file that opens offline on any Chromebook.
window.VMFB = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  const cap = s => s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : '';
  // The worked solution, the SAME on the board reveal, the class report, the downloads and the student feedback:
  // the question's steps; if it has none (exit-ticket items), its hint as one "Key step".
  function solution(it) {
    if (it.steps && it.steps.length) return { title: 'Step by step', key: false, list: it.steps };
    return it.hint ? { title: 'Key step', key: true, list: [cap(it.hint)] } : null;
  }

  // it = {n, text, fig, level, tool, mine, ok, answered, right, rightFig, why, hint, steps:[], tips:[],
  //       cls:{rate, answered, of, top, topN, topWhy, dist:[{label, n, ok, why}]}}   (cls = class report card)
  function card(it) {
    const head = it.cls
      ? `<span class="fb-badge">${it.cls.rate == null ? 'No answers' : Math.round(100 * it.cls.rate) + '% correct'}</span>${it.cls.of ? `<span class="fb-meta">${it.cls.answered} of ${it.cls.of} answered</span>` : ''}`
      : `<span class="fb-badge ${it.ok ? 'ok' : 'no'}">${it.ok ? '✓ Correct' : it.answered ? '✗ Not this time' : '⏰ No answer'}</span>`;
    let h = `<article class="fb-card"${it.cls ? ` id="fbq${it.n}"` : ''}><div class="fb-top"><b>Question ${it.n}</b>${head}${it.level ? `<span class="fb-meta">${esc(it.level)}${it.tool ? ' · ' + esc(it.tool) : ''}</span>` : ''}</div>`;
    h += `<p class="fb-q">${esc(it.text)}</p>${it.fig ? `<div class="qfig fb-fig">${it.fig}</div>` : ''}`;
    if (!it.cls && it.answered) h += `<p class="fb-line"><span>Your answer:</span> <b class="${it.ok ? 'fb-ok' : 'fb-no'}">${esc(it.mine)}</b></p>`;
    h += `<p class="fb-line"><span>Correct answer:</span> <b class="fb-ok">${esc(it.right)}</b></p>${it.rightFig ? `<div class="qfig fb-fig">${it.rightFig}</div>` : ''}`;
    if (it.cls && it.cls.top) h += `<p class="fb-why"><b>Most common mistake: ${esc(it.cls.top)}</b>${it.cls.topN ? ` <span class="fb-n">(${it.cls.topN} student${it.cls.topN > 1 ? 's' : ''})</span>` : ''}${it.cls.topWhy ? ' — ' + esc(it.cls.topWhy) : ' — Ask: “How did you get this?”'}</p>`;
    if (!it.cls && !it.ok && it.why) h += `<p class="fb-why"><b>Why it went wrong:</b> ${esc(it.why)}</p>`;
    if (it.cls && it.cls.dist && it.cls.dist.length) h += dist(it.cls.dist, it.cls.top);
    const sol = solution(it);
    if (sol) h += `<div class="fb-sec"><h4>${sol.title}</h4><ol>${sol.list.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>`;
    if (it.tips && it.tips.length) h += `<div class="fb-sec fb-tips"><h4>💡 Smart ways</h4><ul>${it.tips.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>`;
    else if (it.hint && sol && !sol.key) h += `<div class="fb-sec fb-tips"><h4>💡 Tip</h4><ul><li>${esc(cap(it.hint))}</li></ul></div>`;
    return h + '</article>';
  }

  // "How the class answered": one bar per answer (correct first), with why each wrong answer happens
  function dist(rows, top) {
    const tot = Math.max(1, rows.reduce((t, r) => t + r.n, 0));
    return `<div class="fb-sec"><h4>How the class answered</h4><div class="fb-dist">${rows.map(r => {
      const p = Math.round(100 * r.n / tot);
      return `<div class="fd${r.ok ? ' ok' : ''}"><b>${esc(r.label)}${r.ok ? ' ✓' : ''}</b><span class="fd-bar"><i style="width:${Math.max(r.n ? 3 : 0, p)}%"></i></span><span class="fd-n">${r.n} · ${p}%</span>${!r.ok && r.why && r.label !== top ? `<small>${esc(r.why)}</small>` : ''}</div>`;
    }).join('')}</div></div>`;
  }

  // download a self-contained page (styles inlined) — opens offline on Chromebooks, phones, any browser
  // opts: {theme: 'light', bodyClass: '', script: '…', data: {...}, foot: 'html'}
  //   data → <script type="application/json" id="vm-report-data"> (machine-readable copy of the report)
  async function download(fileName, title, bodyHTML, root, opts = {}) {
    let css = '';
    // Use the page's own <link> URLs: they carry ?v=…, so the file gets the CSS this page runs on.
    // (An unversioned fetch can return an old cached copy — that shipped reports without the v2 styles.)
    const links = [...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.href).filter(h => /assets\/(base|game|avatars)\.css/.test(h));
    for (const f of links.length ? links : ['assets/base.css', 'assets/game.css', 'assets/avatars.css'].map(f => root + f)) {
      try { css += await (await fetch(f, { cache: 'no-cache' })).text(); } catch (e) {}
    }
    // embed Lexend so the file looks the same offline (≈60 KB); drop the font if it cannot be fetched
    const faces = [];
    for (const m of css.matchAll(/@font-face\{[^}]*url\((fonts\/[^)]+)\)[^}]*\}/g)) {
      try {
        const buf = new Uint8Array(await (await fetch(root + 'assets/' + m[1])).arrayBuffer());
        let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
        faces.push(m[0].replace(/url\([^)]+\)/, `url(data:font/woff2;base64,${btoa(bin)})`));
      } catch (e) {}
    }
    css = faces.join('') + css.replace(/@font-face\{[^}]*\}/g, '');
    const json = opts.data ? `<script type="application/json" id="vm-report-data">${JSON.stringify(opts.data).replace(/</g, '\\u003c')}</script>` : '';
    const doc = `<!DOCTYPE html><html lang="en"${opts.theme ? ` data-theme="${opts.theme}"` : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${css}</style></head><body class="fb-doc${opts.bodyClass ? ' ' + opts.bodyClass : ''}"><main class="fb-wrap">${bodyHTML}<p class="small fb-foot">${opts.foot || 'Made with VisibleMath Live · visiblemath.org'}</p></main>${json}${opts.script ? `<script>${opts.script}</script>` : ''}</body></html>`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([doc], { type: 'text/html' }));
    a.download = fileName.replace(/[^\w .-]+/g, '').replace(/\s+/g, '-') + '.html';
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  // print only the element with this id (Chrome: "Save as PDF")
  function printOnly(id) {
    const el = document.getElementById(id);
    document.body.classList.add('po'); el.classList.add('printme');
    const done = () => { document.body.classList.remove('po'); el.classList.remove('printme'); removeEventListener('afterprint', done); };
    addEventListener('afterprint', done);
    print(); // right away, inside the tap: Safari blocks a delayed print() as "automatic printing"
  }
  return { card, solution, download, printOnly, esc };
})();
