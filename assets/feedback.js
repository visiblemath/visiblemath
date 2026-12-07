// VisibleMath Live — after-game feedback (student phone + teacher board).
// One card per question: the question, your answer, the right answer, WHY a wrong answer happens,
// worked steps and "smart ways" (shortcuts, estimation, checks). Save as PDF (print) or download
// a self-contained .html file that opens offline on any Chromebook.
window.VMFB = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // it = {n, text, fig, level, tool, mine, ok, answered, right, rightFig, why, hint, steps:[], tips:[], cls:{rate, top, topWhy}}
  function card(it) {
    const head = it.cls
      ? `<span class="fb-badge">${it.cls.rate == null ? 'No answers' : Math.round(100 * it.cls.rate) + '% correct'}</span>`
      : `<span class="fb-badge ${it.ok ? 'ok' : 'no'}">${it.ok ? '✓ Correct' : it.answered ? '✗ Not this time' : '⏰ No answer'}</span>`;
    let h = `<article class="fb-card"><div class="fb-top"><b>Question ${it.n}</b>${head}${it.level ? `<span class="fb-meta">${esc(it.level)}${it.tool ? ' · ' + esc(it.tool) : ''}</span>` : ''}</div>`;
    h += `<p class="fb-q">${esc(it.text)}</p>${it.fig ? `<div class="qfig fb-fig">${it.fig}</div>` : ''}`;
    if (!it.cls && it.answered) h += `<p class="fb-line"><span>Your answer:</span> <b class="${it.ok ? 'fb-ok' : 'fb-no'}">${esc(it.mine)}</b></p>`;
    h += `<p class="fb-line"><span>Correct answer:</span> <b class="fb-ok">${esc(it.right)}</b></p>${it.rightFig ? `<div class="qfig fb-fig">${it.rightFig}</div>` : ''}`;
    if (it.cls && it.cls.top) h += `<p class="fb-why"><b>Most common mistake: ${esc(it.cls.top)}</b>${it.cls.topWhy ? ' — ' + esc(it.cls.topWhy) : ''}</p>`;
    if (!it.cls && !it.ok && it.why) h += `<p class="fb-why"><b>Why it went wrong:</b> ${esc(it.why)}</p>`;
    if (it.steps && it.steps.length) h += `<div class="fb-sec"><h4>Step by step</h4><ol>${it.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>`;
    if (it.tips && it.tips.length) h += `<div class="fb-sec fb-tips"><h4>💡 Smart ways</h4><ul>${it.tips.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div>`;
    else if (it.hint) h += `<div class="fb-sec fb-tips"><h4>💡 Tip</h4><ul><li>${esc(it.hint.charAt(0).toUpperCase() + it.hint.slice(1))}</li></ul></div>`;
    return h + '</article>';
  }

  // download a self-contained page (styles inlined) — opens offline on Chromebooks, phones, any browser
  async function download(fileName, title, bodyHTML, root) {
    let css = '';
    for (const f of ['assets/base.css', 'assets/game.css']) { try { css += await (await fetch(root + f)).text(); } catch (e) {} }
    css = css.replace(/@font-face\{[^}]*\}/g, '');
    const doc = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${css}</style></head><body class="fb-doc"><main class="fb-wrap">${bodyHTML}<p class="small fb-foot">Made with VisibleMath Live · visiblemath.org</p></main></body></html>`;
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
    setTimeout(() => print(), 50);
  }
  return { card, download, printOnly, esc };
})();
