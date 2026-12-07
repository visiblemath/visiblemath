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
- 2 items, the two most common mistakes for the standard. "I would ask" points students back to the WOW way.
- Optional demo button: sets the tool to the mistake (pilot: `demo()` pours 2 : 3, then +2 of each).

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

## 4. Printable exit tickets (4 per page) + answer key
- Pass a 4th argument to `VM.quiz`: `VM.quiz($('quiz'), $('score'), ticket, {code: 'AF', title: 'Agua fresca ratios', std: 'Grade 6 · AZ …'})`.
- Each new ticket gets a Form Code `<code>-<100–999>` (shown to the teacher beside the buttons) and a
  **Print (4-per-page)** button (teacher only). Page 1 = 4 copies of the ticket on screen, each with the Form Code;
  page 2 = Teacher answer key with the same code: quick A/B/C letters, answer, solution (first tip), why each
  wrong choice is wrong.
- Pick a 2-letter code per tool (initials of the title) and keep it unique on the homepage. In use: AF ratios, SL sea level, PB pecan balance, TM taco money, ML Mount Lemmon, RP Reid Park, RT rain tank, DT Desert Trail gear packs, PF Pima County Fair inequalities, TH Tumamoc Hill hikers (systems), GS Tucson Gem Show (linear equations), DC Desert courtyard tiles (linear vs nonlinear).
- `#vmtix` is laid out in inches and shrunk with `zoom` until one ticket fits a quarter of a Letter page; tape
  boxes print with an outline and forced colour. Test: print preview shows exactly 2 pages.

## 5. Checklist when adopting on another tool
1. Misconceptions block (2 items) in Teacher notes.
2. Hint (3 steps) + Challenge (2 prompts) with Spanish twins and teacher answers.
3. `<body class="vm-proj">`, `.proj-hide` / `.proj-max` classes, "Talk about it" card.
4. `{code, title, std}` on `VM.quiz`.
5. Teacher notes: one line on Need a hint? / Challenge and on Projector Mode + Print (4-per-page).
6. Run `node standards/check.mjs`, `node tests/check-tools.mjs`, print preview (2 pages), 1280 / 360 light and dark,
   keyboard only (Tab to every new button; Enter / Space; Esc leaves Projector Mode).
