# Lesson features — how to add them to any tool

The Grade 6 **Agua fresca ratios** lesson (`grade-6/ratios/`) is the gold-standard pilot. These five features are
built from shared pieces in `assets/vm.js` + `assets/base.css`, so each tool adds them with markup and one or two
JS calls. Copy from the pilot page; do not write new versions of these pieces.
Everything else (question bank, ways, ELL frames, tests) stays as in [`GUIDELINES.md`](GUIDELINES.md).

**Rules for every feature:** no login, no student data, works on a Chromebook; every control is a real `<button>`
(Tab, Enter, Space work); never colour alone — use words, labels or icons next to red/blue; simple English with a
natural classroom-Spanish twin; check at 1280 px and 360 px, light and dark.

## 1. Teacher notes → Common Misconceptions
Inside the `.card.teacher` Teacher notes, after `<ol class="notes">`:
```html
<div class="miscon" aria-labelledby="mch"><h3 id="mch"><svg …warning icon…/>Common Misconceptions</h3>
  <div class="mc"><h4>1. Short name of the mistake</h4>
    <dl><dt>What students do</dt><dd>…with this lesson's numbers…</dd>
        <dt>I would ask</dt><dd>"A question that makes the student test their idea in the tool."</dd></dl>
    <button class="btn" type="button" id="mc1">Show it in the tool</button>   <!-- optional demo -->
  </div>
</div>
```
- 2 items (3 allowed when a third mistake is very common, e.g. Tumamoc Hill: rate vs. start), the most common mistakes for the standard. "I would ask" points students back to the WOW way.
- **Each item has a demo button** that sets the tool to that mistake (pilot: `demo()` pours 2 : 3 → 4 : 5, and the
  swapped 3 : 2). `tests/check-tools.mjs` checks 2 items, 2 buttons, and clicks them (no errors).

### Teacher notes layout v2 — REQUIRED in every tool (pilot: Tumamoc Hill hikers, `grade-8/systems-of-equations/`)
Inside `.card.teacher` after `<h2>Teacher notes</h2>`: three `<details class="tn">` groups (1 and 2 `open`, 3 closed), then the misconceptions.
1. **Standards & learning goal** — `p.tnstd` with the official standard text; `.lt` **Learning target**: one "I can…" `<p lang="en">` +
   `<p lang="es">`; **Key vocabulary** `ul.kv` (4–8 words, also used in the ELL band).
2. **Lesson flow · 45 min** — `.pace` chips ("Launch 5" …, must add up to 45), `.flowbar` with `#flowCount` + **Reset checks**
   (`#flowReset`), then `<ol class="flow" id="flow">`: one `<li>` per step with `<label class="chk"><input type="checkbox" data-step="…">`.
   Steps: Launch 5 · Explore 10 · Discuss (or the tool's own step: Partner challenge, Contrast, The converse…) ·
   **Check for understanding** (`data-step="cfu"`) 4 · Practice · Hint & Challenge · Exit ticket 5.
   Check for understanding = ONE question about the default answer + `ul.cfu3` with exactly 3 bullets (Way 1, Way 2, Way 3) showing
   where that answer lives in each way, then "Listen for…". Use the numbers the tool shows on load.
   `VM.chrome` wires the boxes (`VM.flow`): a checked step folds its text away; checks are saved in `localStorage` on that device
   only (key `vm-flow:<path>`), never student data. Styles live in `base.css` (`.tn .lt .kv .pace .flow .chk`).
3. **Tools & print workflow** — New exit ticket, Projector Mode, Print (4-per-page) + Form Code, `#student` links.
   Every line starts with its bold name (`<b>Projector Mode</b> (top bar, Esc to exit) …`).
- The **Lesson Plan** page (`/lesson-plan/`, GUIDELINES §10) reads these Teacher notes from the tool page itself, so keep the
  markup above (`.lt p[lang]`, `.kv`, `#flow li` with `data-step`, `.cfu` + `.cfu3`, `.mc` with `dd` + button, `.chq .chk-k [lang=en]`,
  `.talk p[lang]`). VM.chrome adds **Open in Lesson Plan** to `.flowbar`.
- Modes: `.teacher` hides the whole card in `#student` and Projector Mode. The exit ticket "Show answers" button stays visible in
  Projector Mode (teachers reveal answers to the class after the ticket); it is hidden only in `#student`.

## 2. Differentiation → Need a hint? + Challenge (EN | ES)
Place right after the controls card, before `.ways`. Call `VM.supports(el, vals)`; it returns `refresh()` — call it in
the tool's `update()`.
```html
<div class="diff vmlang" id="diff">
  <div class="diffbar">
    <button class="btn" type="button" data-panel="hintp"><svg…/><span lang="en">Need a hint?</span><span lang="es">¿Necesitas una pista?</span></button>
    <button class="btn" type="button" data-panel="chalp"><svg…/><span lang="en">Challenge</span><span lang="es">Reto</span></button>
  </div>
  <section class="card dpanel" id="hintp" hidden>
    <h3>… · <span class="hcount"></span></h3>
    <ol class="hsteps" aria-live="polite"><li><span lang="en">… <b data-k="a"></b> …</span><span lang="es">…</span></li> …</ol>
    <div class="btns"><button class="btn hnext" type="button">…Next step…</button><button class="btn hreset" type="button">…Start over…</button></div>
  </section>
  <section class="card dpanel chal" id="chalp" hidden>
    <div class="chq"><span class="chk-k">1 · Work backward</span><p lang="en">…</p><p lang="es">…</p>
      <details class="nostudent"><summary>Answer (teacher)</summary><p>…</p></details></div>
  </section>
</div>
```
- `VM.supports` adds the EN | ES toggle, opens one panel at a time (`aria-expanded`), and shows hint steps one at a time.
- Any element with `lang="en"` / `lang="es"` inside `.vmlang` shows one language at a time (reusable anywhere).
- Hint: 3 steps, from "look at one unit" to "check it in way 2". Live numbers via `<b data-k>` + `vals()`.
- Challenge: 2 prompts that need **working backward** or **explaining / fixing a mistake**, never just bigger
  numbers. Teacher answers in `<details class="nostudent">` (hidden in `#student` links).
  A "check it in the tool" button on a work-backward prompt sets the answer, so give it class `nostudent`;
  a fix-the-mistake button sets up the mistake for students to explore.

## 3. Projector Mode
- The top-bar mode button **Projector** is the old Present mode (`#present`, `#projector` also works). It toggles:
  a second press or **Esc** returns to the mode used before. All tools get this from `VM.chrome`.
- Full layout is opt-in: add `class="vm-proj"` to `<body>`. Then in Projector Mode: base font 20 px, nav, footer,
  tags and intro hidden, `.teacher` hidden (as before), plus
  - `.proj-hide` on secondary text and whole bands (pilot: "Tap a row…", the WOW description, Practice + worksheet);
  - `.proj-max` on the key ways and the talk card (bigger table cells and frames).
- Add a **"Talk about it"** card at the end of `<main>`: `section.card.talk.proj-max` with a `.frames` block
  (one question `<p lang="en">` + `<p lang="es">`, one live frame `<li>` + Spanish twin), wired with `VM.frames`.
- **Predict first** (all tools, from `VM.predict`, built into the controls card by `VM.chrome`): **Surprise me** moves every
  visible slider in the controls card to a new random step (a slider with `data-keep` never moves), then hides the answers.
  **Hide answers** blurs, in this order: the controls card's `.ans` parts, each `.way` card (its h2 stays), and the "Talk
  about it" frames (its question stays). **Show next** shows one part at a time (step by step, no timers); tapping a blurred
  part shows just that part; **Show all** clears. Projector keys: R, N, H. Every tool marks its live answer with class
  `ans` (the whole `.big` when it is the answer, or just the answer span when `.big` also shows the question); never mark
  slider labels or the problem itself. Teacher notes: one `<b>Predict first</b>` line right after Projector Mode.
- **Share challenge** (teacher only, same bar): the current numbers go into the link as `?ch=id.value~…~_p.<pressed
  button indexes>` plus an optional teacher question `cq` (≤ 140 chars, always shown with textContent, never as HTML),
  then `#student`. Opening it sets the numbers, hides the answers and shows a "Challenge" banner above the controls card.
  Nothing is stored anywhere. So every slider / checkbox in the controls card needs an `id`, and choice buttons there
  must use `aria-pressed`. Teacher notes: one `<b>Share challenge</b>` line right after Predict first.

## 4. Printable exit tickets (4 per page) + answer key
- Pass a 4th argument to `VM.quiz`: `VM.quiz($('quiz'), $('score'), ticket, {code: 'AF', title: 'Agua fresca ratios', std: 'Grade 6 · AZ …'})`.
- Each new ticket gets a **Form Code** `<tool code>-<100–999>` (e.g. `AF-721`). On screen it sits right after the
  **Print (4-per-page)** button in one unbreakable group (`.printgrp`, teacher only): a small grey "FORM" label + the
  code in bold, no box, never on its own line (360–430 px included). The same code is printed on all 4 tickets and on
  the answer key, so a teacher can match a stack of tickets to its key. The number changes with every new ticket.
- Page 1 = 4 copies of the ticket, each with the Form Code; page 2 = Teacher answer key with the same code: quick
  A/B/C letters, answer, solution (first tip), why each wrong choice is wrong.
- **Tool code** = 2 capital letters from the tool's title (the Tucson context people say out loud), unique across the
  site. The code's tooltip spells it out ("DC = Desert courtyard: linear or nonlinear"). Add every new code to this
  table; `tests/check-tools.mjs` fails a tool whose code is missing here, used twice, or not 2 capital letters.

| Code | Tool | Code | Tool |
|---|---|---|---|
| AF | Agua fresca ratios (6.RP) | DT | Desert Trail gear packs (7.EE.B.4a) |
| SL | Above and below sea level (6.NS.C) | PF | Pima County Fair inequalities (7.EE.B.4b) |
| PB | Pecan balance (6.EE.B.7) | RP | The Reid Park shortcut (8.G.B) |
| TM | Taco money stacks (7.RP.A.2) | RT | Monsoon rain tank (8.F.B) |
| ML | Mount Lemmon thermometer (7.NS.A.1) | DC | Desert courtyard: linear or nonlinear (8.F.A.3) |
| GS | Tucson Gem Show (8.EE.C.7) | TH | Tumamoc Hill hikers: systems (8.EE.C.8) |
| ST | Sun Tran survey and sale tags (6.RP.A.3c) | PP | Prickly pear syrup: dividing fractions (6.NS.A.1) |

- `#vmtix` is laid out in inches and shrunk with `zoom` until one ticket fits a quarter of a Letter page; tape
  boxes print with an outline and forced colour. Test: print preview shows exactly 2 pages.

## 5. Checked by `tests/check-tools.mjs` (so tools cannot drift from the pilot)
Teacher notes v2 (3 groups, EN + ES learning target, ≥ 4 vocab, ≥ 5 checkable steps, 3-way Check for understanding, pacing = 45 min, Reset checks clears) · 2–3 misconceptions, each with a demo button · hint = 3 steps, each EN + ES · challenge = 2 prompts, each EN + ES + a
teacher answer · `body.vm-proj` + Talk about it card with a Spanish frame · Form Code beside Print on one line at
360 and 430 px · at 360/430/768 px: no sideways scroll, quick-controls labels never cut off, `#student` hides notes + answers, Projector hides notes but keeps "Show answers" · tool code unique and in the §4 table · vocab speakers aligned right · every `steps` has ≥ 2 lines ·
true minus signs (−3, never -3) and no `1x` · Practice never shows the same template twice in a row (`VM.practice`).

## 6. Checklist when adopting on another tool
1. Teacher notes v2 (3 groups, see §1) + Misconceptions block (2–3 items).
2. Hint (3 steps) + Challenge (2 prompts) with Spanish twins and teacher answers.
3. `<body class="vm-proj">`, `.proj-hide` / `.proj-max` classes, "Talk about it" card, `.ans` on the live answer (Predict first).
4. `{code, title, std}` on `VM.quiz`, and the code added to the table in §4.
5. Teacher notes: one line on Need a hint? / Challenge and on Projector Mode + Print (4-per-page).
6. Run `node standards/check.mjs`, `node tests/check-tools.mjs`, print preview (2 pages), 1280 / 360 light and dark,
   keyboard only (Tab to every new button; Enter / Space; Esc leaves Projector Mode).
