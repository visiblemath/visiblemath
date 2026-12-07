# VisibleMath — notes for Claude

Static site (plain HTML/CSS/JS, no build step). Push to `main` of visiblemath/visiblemath → Cloudflare Pages publishes visiblemath.org in about 1 minute.
Owner: Trung Nghia (Nathan) Nguyen. Goal: 24 tools, Grades 6–8 (8 per grade), Arizona Mathematics Standards, English with ELL support (Spanish).

## Working rules (save tokens)
- Spec step: show Kevin the spec, and give him 2–3 WOW options as clickable choices (AskUserQuestion), one marked (Recommended). Build only after he picks.
- One tool per chat. Read only: this file, the template, the tool being worked on, and `assets/vm.js` when an API detail is needed. Do not read other tools.
- Template = `grade-6/ratios/index.html` (v3). New tool: copy it, then replace the content.
- Edit with small diffs. Never paste whole files back into the chat.
- Check visually only when layout changed or Kevin asks: one screenshot at phone width (360px). Kevin sends screenshots only for bugs.
- When a tool is done: one commit (`Tool: <std> <title>`), push to `main`, reply in 3 lines + link.
- If `assets/base.css` or `assets/vm.js` changes, bump `?v=YYYYMMDDx` on their links in EVERY page.

## Files
- `assets/base.css` — colours, layout, components. `assets/vm.js` — `window.VM` helpers (API documented in comments).
- `assets/fonts/` — Lexend, self-hosted. No CDNs, trackers, logins or student data anywhere.
- `index.html` — homepage; tool list is the `grades` array (one entry per tool: href, title, std, kw, desc, ways).
- `about.html`, `privacy.html`.
- Live game: `game/` (teacher board), `play/` (student phone). Server = Worker `visiblemath-live` (`live/`, deployed by Cloudflare Workers Builds from this repo, root dir `live`), reached via Pages Function `functions/live/[[path]].js` + Service binding `LIVE`.
- Tool path: `grade-N/<slug>/index.html`; site root from a tool = `'../../'`; page starts with `VM.chrome('../../', true)`.

## Arizona standards (source of truth)
- `standards/az-math-6-8.json` = every AZ Grade 6–8 math standard code (adopted 2016, ADE files updated 2025): cluster, `essential` flag, OFFICIAL `text` + sub-parts (`parts[].text`), and our short `summary`. Pick tags ONLY from this file — never from Common Core sites or from memory.
- `summary` is our own short wording; when a page quotes a standard (e.g. Teacher notes), use `text` / `parts[].text` word for word.
- Prefer Essential Standards (`essential: true`) when choosing new tools; mark them on the page/homepage.
- Before every tool commit: `node standards/check.mjs` must pass.

## Page structure (in this order)
1. `header.band.top`: tags (Grade N · AZ std … · Traditional · Creative · WOW), h1 = the problem in a Tucson context, one-line intro.
2. Controls card (sliders/inputs) + one big live result. `VM.chrome(...,true)` auto-builds the quick-controls bar (`VM.mini`) from the first `main .card` with a slider: it copies its range sliders, checkboxes and `.big`. So keep all sliders in that card and give the result `class="big"`. Never make the controls card sticky (shrinking sticky cards make scrolling jump).
3. `.ways`: 3 `section.card.way`, all synced to the same state: 1 Traditional, 2 Creative, 3 WOW (`span.wayk`, `span.wayk.wow`). Choose the 3 ways per topic; never reuse a set.
4. `section.band.ell`: `VM.voicePicker`, `VM.vocab` ([en, es, simple definition]), `VM.frames` sentence frames.
5. `section.band.extra`: Practice + Printable worksheet.
6. Exit ticket + Teacher notes.
- Modes: `body[data-mode]` = teacher | student | present. `.teacher` = teacher only, `.nostudent` = hidden in student mode.

## Look
- Colours only through CSS variables: `--ink --mute --soft --paper --grid --gold`, `--mark` (red: quantity 1 / the answer), `--line` (blue: quantity 2). Light + dark via `light-dark()`. No new hex values in pages.
- Class `m` = red (`--mark`), class `w` = blue (`--line`) for blanks, tapes and figures.
- Figures for questions: `VM.fig.*` (tape, dnl, table, graph, tri, grid, icons) — SVG/HTML strings that also print.
- Tucson / Arizona contexts, US customary units, money via `VM.money`.
- Simple English for ELLs: short sentences, no idioms.

## Question data standard (game socket) — REQUIRED in every tool
Every tool builds ALL its questions from one generator + one ticket builder, then registers them. A future `assets/game-engine.js` will read `VM.tools` (or listen for the `vm:tool` event) and make games from these alone — no tool page will need editing.

```js
// gen(lv): lv 1 = Mild, 2 = Medium, 3 = Spicy  →  Item
// Item = {
//   q: 'plain text, no HTML',
//   fig: VM.fig.table(...) or '',        // optional picture
//   a: 12.5,                              // correct answer, a NUMBER
//   unit: 'cups',                         // '' if none
//   wrong: [10, 15, 2.5],                 // EXACTLY 3 distinct numbers ≠ a, each a COMMON MISTAKE
//   hint: 'divide y by x in any row.',    // shown after "Hint: ", so starts lowercase
//   steps: ['step 1', 'step 2']           // worked solution
// }
// ticket(): → 3 × {q, fig, opts: ['correct', 'mistake', ...], ans: 0, hint}   (VM.quiz shuffles)

VM.practice($('prac'), gen);
const rebuild = VM.worksheet($('ws'), {title, std, gen});
VM.quiz($('quiz'), $('score'), ticket);
VM.register({id: '7.RP.A.2-unit-rate', grade: 7, std: ['7.RP.A.2'], title: 'Unit Rate Explorer', gen, ticket});
```
- Never ship a `gen` without `wrong`. Inside `gen`, retry until `a` and the 3 wrongs are all different and tidy (≤ 2 decimals).
- `ticket()` must be random on every build: ≥ 6 question types, pick 3 at random, new numbers each time (VM.quiz shuffles choices). Never a fixed question set — students would memorize it.
- Text answers (Yes/No, which equation…) go in `ticket()`, not `gen()`.
- Picture answers ("Which graph…?"): in a `ticket()` item add `optFigs: [VM.fig…, …]` (one per option); name options `'Graph A'`, `'Graph B'`… — VM.quiz and the game re-letter them after shuffling. Figures may use only svg/table tags (the game strips scripts, links and unknown tags on student phones).
- No game code in tool pages. The game (`game/`, `play/`, `assets/game-engine.js`, `assets/game.css`, server in `live/` + `functions/live/`) finds tools from the homepage `grades` array and opens each in a hidden iframe to use its `gen`/`ticket`. Optional in `gen` AND `ticket` items (fill them in every new tool; see grade-8/pythagorean): `why` = one short reason per wrong answer (gen: aligned with `wrong`; ticket: aligned with `opts`, '' for the right one) and `tips: ['Smart way: shortcut / estimate / check…']`. They power the after-game feedback (students + teacher can save it).
- Older tools (sea-level) may not have `wrong` + `VM.register` yet: add them the next time that tool is edited.

## Done checklist (each tool)
- AZ standard tags right (`node standards/check.mjs` passes); the 3 ways stay in sync; works at 360px, in Present mode and in print preview.
- Run `gen(1..3)` 20× each in node or the console: no NaN, `wrong.length === 3`, `a` not in `wrong`.
- Homepage entry added; `?v=` bumped if shared files changed; committed and pushed.
