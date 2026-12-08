# VisibleMath — guidelines for every tool (and the live game)

Kevin's standing rules. Read this file before building or editing any tool.
`CLAUDE.md` = short working rules + page structure + look. This file = everything a tool must contain so the
tool page, the worksheet, the exit ticket, the live game and the after-game feedback all work.
[`LESSON_GUIDELINES.md`](LESSON_GUIDELINES.md) = the classroom features from the Agua fresca pilot (Common
Misconceptions, Need a hint? + Challenge, Projector Mode, 4-per-page exit tickets with answer key) and how to add them.

## How to use this file
- **New tool:** follow every section below, then run the checks in "Testing". Nothing ships with a ✗.
- **Kevin adds or changes a rule** ("from now on every tool should…"):
  1. Write the rule here (right section) and add one line to the **Change log** at the bottom (date + rule).
  2. Retrofit **every** existing tool and the game pages that the rule touches, in the same session if it is
     small, otherwise one tool per chat (list the remaining tools in the change-log line until they are done).
  3. If the rule can be checked by code, add the check to `tests/check-tools.mjs`.
  4. Run all checks, commit `Guideline: <rule>`, push.
- If a rule here and `CLAUDE.md` disagree, ask Kevin, then fix both.

## 1. Question bank (`gen`) — required fields
Every `gen(lv)` item (lv 1 Mild, 2 Medium, 3 Spicy):
| field | rule |
|---|---|
| `q` | plain text, simple English (short sentences, no idioms), Tucson / Arizona context, US units |
| `fig` | `VM.fig.*` or '' — SVG/table only (see 4) |
| `a` | the correct answer, a number, ≤ 2 decimals |
| `unit` | '' if none; `'dollars'` for money (the game shows $) |
| `wrong` | exactly 3 distinct numbers ≠ `a`, each a **real student mistake** (never random). Same look as the answer: the answer must never be the only whole number / only decimal (retry with `fair(a, wrong)`), same unit |
| `why` | exactly 3 short sentences aligned with `wrong`: what the student did wrong, said to the student ("You added the sides. Square them first.") |
| `hint` | starts lowercase (shown after "Hint: "), one nudge, no answer |
| `steps` | worked solution, 1–4 short lines with the numbers of this question |
| `tips` | 1–3 **smart ways** (see 3) with the numbers of this question |

Pattern used in every tool: build candidates `w` + `ww` (why) in `gen0`, then `gen` keeps the first 3 tidy,
distinct wrongs **and their why** in the same order (see `grade-8/pythagorean`).

## 2. Exit ticket (`ticket()`) — required fields
- ≥ 6 question types, 3 picked at random, new numbers every build (never a fixed set).
- Each item: `q`, `fig`, `opts` (correct one at `ans: 0`), `hint`, **`why`** (same length as `opts`, `''` for the
  correct option, a reason for every wrong one), **`tips`** (1–2 smart ways).
- Text answers (Yes/No, which equation…) belong here, not in `gen`.
- Picture answers ("Which graph…?"): add `optFigs` (one figure per option) and name options `'Graph A'`,
  `'Graph B'`… — VM.quiz and the game re-letter them after shuffling.

## 3. Smart ways (`tips`) — what good ones look like
Write what a strong teacher says at the board, using this question's numbers. Mix these kinds:
- **Shortcut / mental math**: scale down (divide by 10, spot 3-4-5), use friendly numbers, unit rate first.
- **Estimate first**: "7² = 49 and 8² = 64, so √53 is between 7 and 8."
- **Eliminate choices**: a range check that crosses out wrong options ("longer than the longest leg, shorter than the two legs added").
- **Check your answer**: plug back in, reverse the operation, sign/size sense.
- **Picture it**: number line, mirror, table, tape.
Keep each tip to 1–2 short sentences. No new math the standard does not cover.

## 4. Figures
- Only `VM.fig.*` or hand-made SVG/table using CSS variables (no new hex). Allowed tags on student phones:
  svg g defs symbol use clipPath mask pattern linearGradient radialGradient stop line rect circle ellipse path
  polygon polyline text tspan marker title desc table thead tbody tr th td caption div span b i em strong small sup sub br p ul ol li.
  No scripts, images, links or event attributes (the game strips them).
- Labels must stay inside the figure at 360 px (the game adds left padding, but keep labels short).

## 5. Live game + feedback (no game code in tool pages)
- The game reads tools from the homepage `grades` array and uses `gen`/`ticket` through `VM.register`.
- After each question students see: correct answer, **why** their wrong answer happened, steps, smart ways.
- After the game: students get "My feedback" (Save as PDF / Download .html); the teacher gets the class report +
  class feedback (CSV, print, Download .html). All of it comes from the fields in 1–2: missing `why`/`tips` = weak feedback.
- **One source for the solution:** the board reveal, the class report, the downloaded report and the student feedback all
  use `VMFB.solution(q)` (in `assets/feedback.js`) = the question's `steps`, or — for exit-ticket items without steps —
  its `hint` as one "Key step". Never write a second copy of steps/why/tips in game code.
- **Class report** (host/ end screen + `Download report (.html)`), principal-ready: headline numbers (students,
  questions, % of answers correct, % of questions answered), a red **Re-teach first** box (every question under 60%,
  weakest first, with its top mistake + why), question list, one feedback card per question with **How the class
  answered** (a bar per answer, why under each wrong one), steps, smart ways, then the student table.
- The downloaded report is ONE self-contained file: styles + Lexend embedded, light "paper" theme, prints cleanly
  (Letter), and carries a machine-readable copy in `<script type="application/json" id="vm-report-data">` so Kevin
  can hand the file to Claude in a later chat. Built by `downloadReport()` in `assets/game-engine.js`.
- **Hide names** (end screen + reveal leaderboard; remembered on that computer): every name is printed as
  `<span class="nm-r">real</span><span class="nm-a">Student 07</span>` (aliases numbered in join order, not by score).
  When on, the CSV and the downloaded file contain no real names at all (JSON included); when off, the file has its own
  Hide names button for a demo.
- The downloaded file inlines the CSS from the page's own `<link>` URLs (with `?v=`), never an unversioned fetch —
  that once returned a stale cached copy and shipped a report with no v2 styles.
- Two downloads: **Download report** (names as on screen, plus a Hide names button inside) and **Download for sharing**
  (names always replaced, JSON included, `namesHidden: true`) — the one for a principal, a colleague or Claude.
- Typed answers in the student table use the answer key's format ("13,25" → $13.25, "4" → 4 ft; huge values compact,
  e.g. −1T), the raw typing stays in a tooltip and in the JSON (`{answer, typed}`). Typed wrong answers that are not
  one of the tool's 3 known mistakes get a pattern reason when one is clear (sign, decimal point, ×2/÷2, off by 1/10/100,
  very close, swapped digits), always starting "Likely…"; otherwise none, and the card says "Ask: How did you get this?".
  Never invent a reason that the number does not show.
- **Animal avatars** (`assets/avatars.js`, `window.VMA`): 100 head portraits — 36 U.S. Southwest / Sonoran Desert
  first (Roadrunner, Gila Monster, Jackrabbit, Coyote, Javelina, Horned Lizard, Desert Bighorn Sheep, Bobcat, Burro,
  Elf Owl, …), then 64 from the rest of the U.S. Every game gets its own random order (`sessionOrder`: the 36
  Southwest animals shuffled with Fisher–Yates, then the 64 others shuffled, crypto random on the server). The server
  gives them out on join (`pickAvatar(taken, order)` in `live/src/avatar-ids.js`): unused animals in that order,
  no repeats until all 100 are taken, then the least-used animal again as variant 2, 3… (other badge colour + small
  number). A freed animal (student removed) is reused first.
  The same `av`/`avv` shows on the phone, lobby, leaderboard, podium, report table, CSV and JSON (`avatar`).
  Style lock: viewBox 0 0 64 64, round badge (gold ring = Southwest, blue = rest of U.S.) clipped INSIDE the SVG
  (`<clipPath>` — iPhone Safari ignores CSS clip-path on inline SVG), 2 px round outline in `--av-k`, soft Bezier head
  shapes (`softD`), shoulders on every animal, colours only from the `--av-*` palette (game.css). Depth is ONE rule for
  all: `shaded()` = one shadow tone (lower right) + one highlight (upper left) clipped to the shape, light from the
  top-left; same eyes (two catch-lights), same blush, same nose shine, fur tuft on furry heads. No gradients/filters.
  New animal → build it from the existing parts (`mammal`/`bird`/`reptile` + EARS/HORNS/MARK/SNOUT/BEAK/CREST), add it to
  the list AND to `live/src/avatar-ids.js` in the same place, run `node tests/check-avatars.mjs`.
- **Game setup** (`/host`, "1. Choose tools") and the homepage catalog share one matcher, `VM.search` in `assets/vm.js`. One search box filters live; every space-separated word must match (AND).
  A word matches: `6`/`7`/`8` → that grade; a domain (`ns`, `rp`, `ee`, `g`, `f`, `sp`) → every unit with it, all grades;
  a code piece with a dot or digit (`7.ns`, `ns.c`, `8.g.b`) → any standard containing it from the start of a part;
  otherwise any word of the title, description, `kw` (math + context words: taco, thermometer…) or grade by prefix, or a
  teacher word in `CONCEPTS` (phrases only, used when the word itself is not in a tool). "AZ" is ignored. × / Esc clears,
  "/" focuses the box; grade chips All/6/7/8 + topic chips (domains present in the catalog; tap again = off).
  While filtered: Select shown (n) / Clear shown / Reset filters — they touch only the tools shown. Empty state with Reset
  filters. "Re-teach from recent games": at game end, class totals per tool (link, right, given; no names) are kept in
  this browser (`vm-game-recent`, 8 games, 30 days); tools under 60 % (≥ 4 answers, last 14 days) are offered with one
  tap; × hides it until a newer game. Filters never change the selection. Sticky launch bar: tools
  chosen, questions (≈ per tool), estimated minutes (answering ≈ 60 % of the timer or 40 s, + 25 s review per question),
  warnings (more tools than questions; over 20 min). "Use last selection": tool links only, saved in this browser's
  localStorage (`vm-game-last`) when a game opens. New tool → give it good `kw` words; add a CONCEPTS line only for a
  common teacher word the tools do not use. `node tests/check-setup.mjs` checks all of this.
- **Scoring** (server, `points()` + `timeLeft()` in `live/src/index.js`): correct = 500–1,000 points, more the faster
  the server receives it (1,000 instant → 500 at the buzzer; 0.5 s network grace; no timer → fades over 30 s), × level
  (Medium 1.25, Spicy 1.5), + streak (+100 per answer in a row, max +500), + 200 for a typed answer; wrong/none = 0.
  Setup option "Points: Accuracy only" = flat 1,000 (kinder to ELLs / extra-time accommodations). Report + JSON state the rule.
- **Final results podium**: 2nd · 1st · 3rd with the animal (1st larger), medal, name (or "Student 07"), animal name,
  points and "x/y correct"; names wrap at spaces only; the rise animation is off with reduced motion.
- **Variety rule** (Nathan, 2026-12-08): no two questions of the same *style* in one session. Same topic/tool is fine;
  the same template with new numbers is not ("90 of the 360 students ride the bus…" then "63 of the 140 students…").
  Style = the question's words without numbers; ≥ 70 % word overlap = same style. The picker (`nextQuestion()` in
  `assets/game-engine.js`) tries other templates of the same tool, then other tools; only if none is left may a style
  repeat, and then it must look different (typed vs. multiple choice). Tools need no change; a tool with many templates
  just gets more variety. Checked in check-report (20 planned sessions × 10).
- `node tests/check-report.mjs` plays a mock game (no server) and checks all of the above (it serves stale CSS to
  unversioned requests on purpose).
- Student names: server filter in `live/src/index.js` + word list `live/src/names-data.js`
  (rebuild with `node live/tools/build-names.mjs <lists-dir>`; sources listed in that script). Add words Kevin reports to the lists in the script.

## 6. ELL
- `VM.vocab` words: [English, Spanish, simple definition]. Words used in questions should appear here
  (they become tappable on student phones), common word-problem words are in `assets/glossary.js`.
- Sentence frames with live numbers; read-aloud works with `VM.speakable` (write math as × ÷ − ² √).
- **Spanish frames (EN | ES):** every sentence frame `<li>` has a Spanish twin `<li lang="es">` right after it, with the
  same blanks. Spanish words get their own keys (`whyEs`, `asideEs`…) in the `VM.frames` values; a dropdown keeps
  its `data-sel` and lists the same options in Spanish, in the same order (the two stay in sync). `VM.frames` then adds
  an EN | ES toggle, and the speaker reads Spanish with a Spanish voice (`VM.speakableEs`). Write simple, school
  Spanish (US), same meaning as the English. `tests/check-tools.mjs` checks it.
- **Frame choices show their whole text:** `VM.frames` wraps each dropdown (`data-opts`) in `.frpick`: the chosen
  text wraps on its own lines and the real `<select>` lies invisible on top (a `<select>` cannot wrap, so iPhone cut
  long choices off). Never style `.frsel` back into a visible one-line box. `tests/check-tools.mjs` checks every choice.

## 7. Sanity rules (checked by code)
- Lengths, prices, rates, areas > 0 (only signed-number tools such as sea level, rational numbers, two-step equations and inequalities (7.EE.B.4: p, q, r are rational numbers, so x can be negative), linear functions with a falling rate of change, linear vs nonlinear functions (8.F.A.3: rules like y = x² − 4 at negative x), linear equations in one variable (8.EE.C.7: rational coefficients, so x can be negative) and systems of linear equations (8.EE.C.8: the crossing point can be anywhere) may have negatives; those tools add a ± button next to the practice answer box, because phone decimal keypads have no minus key). Inside a signed tool, a money, distance or count question still keeps its answer and wrong answers > 0 (`pos: 1` on the item; `tests/check-tools.mjs` checks it).
- Pythagorean: hypotenuse answers satisfy max(a, b) < c < a + b; a leg is shorter than the hypotenuse.
- The last steps must reach the answer; every number in a smart way must come from this question (or simple facts: squares, ±1, ×10, small numbers).
- No long decimals (0.30000000004) anywhere; options of one question share the same format.
- Money always shows cents when it is not whole: `$24.50`, never `$24.5` — use `VM.money()` in steps, tips and why
  (whole dollars like `$8` are fine in question text). Counts agree with their noun: `1 cup`, `2 cups` (use a helper).
- Tape diagrams (`VM.fig.tape`): every box is one equal part in every row; a shorter row is drawn shorter, never as a
  full-width row with an empty slot.
- Exit-ticket answers land on A/B/C/D evenly (VM.quiz uses a fair shuffle).

## 8. Homepage thumbnail (animated) — every tool, Grades 6, 7 and 8
Every tool gets its own card picture in `PICS` in `index.html` (keyed by its href). It must be:
- **Animated, polished, easy to understand.** A short story of the tool's big idea that a student gets in 3 seconds
  without reading the card (pitchers fill and blocks pop in → ×2 → same taste; pelican mirrors into a diver; taco
  stacks grow along y = kx; squares fill with water and pour into c²). End on the finished picture with the key
  math in big text (2 : 3 = 4 : 6, |3| = |−3| = 3, 9 + 16 = 25).
- **Smooth.** Built with the shared `k-*` classes (CSS keyframes in `index.html`): `k-pop k-in k-rise k-down k-rd
  k-gx k-gxr k-drop k-draw k-fly k-flip k-glint k-to k-go` (`k-go` slides in from `--fx`/`--fy` to its place) for the story (`--d` delay, `--t` duration), and small
  ambient loops `k-wave k-bob k-flap k-kick k-bub k-sway k-ping k-rain k-bolt` (`k-bub` rises, `k-rain` falls by `--fall`; `k-bolt` = one soft lightning flash every 5 s, never faster than 3 flashes a second). Motion must match the story: rain falls down, bubbles rise. Wrap it in `SC(T, …)`: the story replays every
  `T` = 6–12 s and fades out at the end. Easing, never jumps; one thing moves at a time.
- **Light.** SVG + CSS only, no libraries, no images, no JS per picture. Animate only `transform` and `opacity`
  (plus `stroke-dashoffset` for a line that draws). The page plays pictures only while they are on screen.
- **Still when asked.** The markup with no animation is the finished picture: with `prefers-reduced-motion` (and
  without JS) students see it complete and still.
- **Same look rules** as everything else: 320 × 130 viewBox, CSS variables only (`--mark` red = quantity 1 /
  answer, `--line` blue = quantity 2, `--g6/--g7/--g8`, `--gold`), Tucson context, labels inside the box at 360 px,
  readable in light and dark mode.
- Check: one look at desktop and 360 px while it plays. `tests/check-tools.mjs` fails a tool with no own
  picture, < 6 animated parts, a loop outside 6–12 s, no animation on screen, or motion with reduced motion.

## 9. Step by step — never skip a step (every explanation, every way)
Learned from 7.EE.B.4a "Rewind the trail" (Kevin: "tắt nhiều bước quá… phải từng step chứ"). Applies to the WOW
visual, Way 1/2 step lists, `steps`, the hint, "Talk about it" frames, mistake demos and Teacher-note buttons.
- **One step = one line with its own numbers**: say what you do, then the arithmetic: "The opposite of − 3 is + 3:
  29.5 + 3 = 32.5." Never jump from the first step to the answer ("undo + 5 … then x = 6.5" is wrong: the middle
  number 19.5 and the second step are missing).
- **Sentence frames for a method with N steps = N frames + 1 Check frame** (each with its ES twin). One frame names the
  order first when order matters ("first × 3, then + 5, so + 5 was the LAST step").
- **Animated / visual walkthroughs are student-paced**: a `Next step ▸` button, one step per click, no timers or
  auto-play (the teacher talks between clicks). Highlight the part that just changed, and write the step as a line
  under the picture (a growing list), so the picture and the words show the same step.
- **Show what was done AND how to undo it**: a label never silently changes into its inverse (a "× 5" sign keeps
  "× 5" and adds "undo: ÷ 5"). Name the inverse in words too ("the opposite of × 5 is ÷ 5").
- **Mistake demos go step by step too** and end with a Check that shows the wrong number fails (5 × 8.9 − 3 = 41.5,
  not 29.5 ✗) and one sentence on the right order.
- **End every solution with a Check** that plugs the answer back in.
- **Pictures must make physical sense**: a hiker walks on the ground, water pours down, labels do not cover each other at 360 px.
- `tests/check-tools.mjs` fails a tool page with `setInterval` or more than one `setTimeout` (timers = auto-play).
  A timer that is not an explanation (a pour animation, a Play button next to a slider students can drag) ends its
  line with `// §9 ok: <reason>`.
  The rest is checked in the Sample audit (step 2) and the 360 px screenshot.

## 10. Lesson Plan page (`/lesson-plan/`) + phone/tablet layout for every page
Teachers build a lesson in a few taps. The page holds NO lesson content of its own for a tool: it opens the tool in a
hidden iframe and reads its Teacher notes (learning target EN + ES, key vocabulary, lesson flow, 3-way Check for
understanding, misconceptions + demo buttons, hint, challenge, "Talk about it" frame, Form Code). Fix a lesson in the
tool page, never in the Lesson Plan. Standards with no tool use `standards/az-math-6-8.json` (official text) + a template;
free text works too (custom topic).
- **Topic box** = ARIA combobox: focus shows every tool (quick picks); 1–2 letters filter tools (`VM.search`, same as
  homepage and /host) + AZ standards (★ = Essential) with a ~120 ms debounce; last option "Use “…”" = custom topic; Enter
  with nothing highlighted = exact title/code or custom topic. Tool list = `VM.catalog(root)` (homepage `grades` array).
- **Length** 30m / 45m (default) / 60m / 90m. The 6 steps (Launch, Explore, Discuss or the tool's own step, Check for
  understanding, Practice · Hint & Challenge, Exit ticket) scale from the tool's 45-min pacing and ALWAYS add up to the
  length; each step keeps a minimum (Launch 3, Explore 5, Discuss 3, Check 3, Practice 5, Ticket 4).
- **Class chips** Foundation / Standard / Challenge (one) + ELL / Bilingual and Low-tech (toggles) change pacing
  weights, add a labelled line to the steps they touch, show Spanish (target + vocab) for ELL, and pick paper defaults for
  Low-tech. They change only DEFAULTS: a step option the teacher picked ("your choice") is never replaced; a device option
  on a Low-tech day gets a "Needs student devices" note instead.
- **Step options** ("How to run it"): 4 per step; a select that wraps its text (`.lpsel`, same idea as `.frpick`).
  A pick updates only that step in place: never rebuild a `<select>` or call `focus()` on it after a change — iPhone/iPad
  Safari opens the picker again (bug found 2026-12-08). `tests/check-lesson-plan.mjs` and `tests/check-tools.mjs` check it.
- **State** is in the URL (`?tool=grade-6/ratios/&min=60&class=found&ell=1&low=1&steps=explore.paper`), so a plan link
  can be shared or bookmarked. Checks: `localStorage` `vm-lp:<topic>` on this device only (the page says so); Reset checks.
- **Links in**: menu "Lesson plan" (teacher only) and **Open in Lesson Plan** in each tool's lesson-flow bar (VM.chrome adds it).
- **Modes**: `#student` = today's goal + vocabulary + agenda (no setup, notes, misconceptions or checkboxes); Projector =
  goal + agenda in big text with checkboxes (Esc exits); Print plan = the plan only, 2–3 pages.
- **Layout for every page** (`tests/check-layout.mjs`): 360, 375, 390, 430, 768 × 1024, 1024 × 768 and 812 × 375 on a
  touch screen, every tool and the Lesson Plan also in #student and Projector: no sideways scroll, no control off screen
  or on top of another, no cut-off button text, tap targets ≥ 40 px (buttons, selects, inputs, checkbox labels).
- `node tests/check-lesson-plan.mjs` checks the page; `tests/check-tools.mjs` checks the link, the official `<q>`
  standard quotes and the bold names in "Tools & print workflow".

## Sample audit (required for every new tool and every template change)
1. `node tests/sample-questions.mjs <tool> 2` → `tests/out/samples-<tool>.md` (every template, all 3 levels + exit ticket).
2. Read it carefully (Claude in the same chat): right answer? each wrong really comes from its why? steps and
   smart ways correct with these numbers (e.g. "less melon than water" must be true)? simple English?
   Then click through the page itself: WOW walkthrough (every button, every Next step), hint, "Talk about it", mistake
   buttons. Does every explanation show each step with its own numbers, plus a Check (§9)?
3. Fix the template, run the checks again, and mention "sample audit done" in the commit message.

## Testing (before every commit)
- `node standards/check.mjs` — AZ standard codes.
- `node tests/check-tools.mjs` — the game's typed-answer grader (spaces, units, fractions, decimal comma, signs) and
  every tool: no console/404 errors, registered, `gen` 450× and `ticket` 600× (fields, why, tips, section 7 rules),
  ≥ 6 ticket types, answer-position spread, no sideways scroll at 360 px.
  Needs Playwright: `npm i playwright` (or set `CHROME_PATH`).
- `node tests/check-avatars.mjs` — avatar set + style lock + assignment rules (no browser).
- `node tests/check-setup.mjs` — game setup: search, filters, summary, last selection, 360 px.
- `node tests/check-lesson-plan.mjs` — Lesson Plan page (§10): search, pacing, chips keep choices, checks, prefill from every tool, modes, print.
- `node tests/check-layout.mjs` — every page at 7 phone/tablet sizes × modes (§10): overflow, tap targets, overlaps (~4 min).
- `node tests/check-report.mjs` — mock game end-to-end: class report, Re-teach box, steps on every card, money
  with cents, tape boxes, Hide names (screen + file + JSON), downloaded file prints (not blank). `SHOTS=1` saves screenshots.
- `node tests/check-live.mjs` — live server (no browser, fake clock): names, joining, grading (choices + typed), speed
  points, level, streaks (a skipped question breaks it), refusals (2nd tap, bad index, after reveal, removed student),
  reconnects (same seat by pid or by name when offline; teacher resume), kick, end, full room.
- `node tests/check-join.mjs` — student phone at 360 px: join link, PIN/name errors, unsafe text + pictures stripped,
  double tap = 1 answer, typed answer as typed, result + why, reload keeps the seat, removed, final feedback.
- Also in check-report: late answers counted, variety rule, CSV (formula-safe), print width.
- Layout changed? One screenshot at 360 px. Game changed? Play one game end-to-end (see the weekly review task).

## Change log
- 2026-12-07 — Game socket: `gen` needs `wrong`; tools register with `VM.register`.
- 2026-12-07 — Picture answers: `optFigs` + "Graph A" labels.
- 2026-12-07 — Sample audit + math sanity checks + answer-format fairness (`fair`) + fair shuffle in VM.quiz (done: all 4 tools).
- 2026-12-07 — After-game feedback: `why` + `tips` required in `gen` and `ticket` (done: ratios, sea-level, unit-rate, pythagorean).
- 2026-12-07 — Animated homepage thumbnail for every tool, Grades 6–8 (§8) (done: ratios, sea-level, unit-rate, pythagorean).
- 2026-12-07 — Spanish sentence frames with an EN | ES toggle on every tool (§6) (done: ratios, sea-level, unit-rate, pythagorean).
- 2026-12-07 — Negative answers allowed for 8.F.B tools (falling rate of change), with a ± button on the practice input (§7).
- 2026-12-07 — Negative answers allowed for 7.EE.B.4 tools (two-step equations / inequalities with rational p, q, r), ± button on the practice input; money/distance items stay positive (§7, `tests/check-tools.mjs`) (done: two-step-equations, two-step-inequalities).
- 2026-12-07 — Lesson features from the Agua fresca pilot (docs/LESSON_GUIDELINES.md); "Present" is now "Projector" (Esc exits) on every tool (done: all 7 tools).
- 2026-12-07 — Class report v2 (from the 41-student pilot report): Re-teach first box with top mistakes, headline numbers, "How the class answered" bars, one shared solution (`VMFB.solution`: steps or Key step) on board/report/files, Hide names (demo / principal mode), self-contained printable report file with JSON copy; fixed blank printing of downloaded files and dark-mode printing. Money with cents + noun agreement + tape-diagram rule (§7) (done: unit-rate money, ratios "1 cup", `VM.fig.tape`).
- 2026-12-07 — Report fixes from the 68-student pilot: versioned CSS in downloads (stale-cache bug), Download for sharing, typed answers normalized in the table + JSON, "Likely…" reasons for unknown typed mistakes.
- 2026-12-07 — Animal avatars (100, Southwest first, server-assigned, variants after 100) on phone, lobby, leaderboard, new Final results podium, report + CSV + JSON.
- 2026-12-07 — Avatars v2 (shaded Bezier style, clip inside SVG), random animal order per game, speed points (Accuracy-only option).
- 2026-12-07 — Game setup: search (standard / keyword / concept), grade filter, selection summary + time estimate, last selection, sticky launch bar.
- 2026-12-07 — Game setup v2: substring standard search (`ns` → 6.NS + 7.NS), grade digits, topic chips, Select/Clear shown, re-teach prompt from recent games.
- 2026-12-07 — Step by step, never skip a step (§9): Next-step walkthroughs (no timers), one frame per step + Check, labels show the step and its undo, mistake demos end with a failing Check (done: two-step-equations; to audit, one per chat: equations, ratios, sea-level, rational-numbers, unit-rate, linear-functions, pythagorean).
- 2026-12-07 — New shared figure `VM.fig.ray({b, op, min, max, bl, test, ok})`: number line with an open (< >) or closed (≤ ≥) dot, a shaded solution ray, and an optional ✓ / ✗ test point (svg only, safe for the game and print). First used by 7.EE.B.4b Pima County Fair inequalities.
- 2026-12-07 — Negative answers allowed for 8.EE.C.8 (systems): only items with no story context; story items carry `pos: 1`, which `tests/check-tools.mjs` now checks in every tool (§7). New shared figure `VM.fig.lines({lines, xmax, xstep, ymax, ystep, pts, vx})`: two lines on a grid with square cells, line 2 dashed (not colour alone), clipped, unique clip ids. First used by 8.EE.C.8 Tumamoc Hill hikers.
- 2026-12-08 — Negative answers allowed for 8.EE.C.7 (linear equations in one variable, rational coefficients): ± button on the practice input; story items (geodes, dollars) carry `pos: 1` (§7, `tests/check-tools.mjs`). First used by 8.EE.C.7 Tucson Gem Show.
- 2026-12-08 — Negative answers allowed for 8.F.A.3 (linear vs nonlinear) in items with no context; area, side, volume, border and cost items carry `pos: 1` (§7, `tests/check-tools.mjs`). First used by 8.F.A.3 Desert courtyard tiles.
- 2026-12-08 — Teacher notes v2 required on every tool (3 groups, EN + ES learning target, key vocabulary, 45-min checkable lesson flow + Reset checks, 3-way Check for understanding); retrofitted all 12 tools; `VM.flow` + styles moved to vm.js/base.css. Mobile: quick-controls labels wrap (2 × 2 on phones), 40 px speakers / frame pickers on touch screens. Projector keeps "Show answers". Misconceptions may be 2 or 3. Tests check all of it at 360/430/768 px.
- 2026-12-08 — Full audit against the Agua fresca pilot (all 12 tools): every misconception has a demo button; `steps` ≥ 2 lines; true minus signs and no `1x`; Practice never repeats a template back to back (`VM.practice`); Form Code sits beside Print (4-per-page) on one line, no dashed box, tool codes in the LESSON_GUIDELINES §4 table; vocab speakers aligned; homepage search uses the /game matcher (`VM.search`: "ee" no longer matches "see", `7.ee`, `8.f` work). All checked in `tests/check-tools.mjs` (done: all 12 tools).
- 2026-12-08 — iPhone Safari fixes (all 12 tools): sentence-frame choices wrap and show their whole text (§6, `.frpick`); Print in Practice uses `VM.print()`: print() runs at once inside the tap (Safari blocked a late print as "automatic printing"), a double tap prints once, and the page returns to the same scroll spot after the print dialog (it used to jump to the top). Game report print (`VMFB.printOnly`) no longer waits 50 ms. Checked in `tests/check-tools.mjs`.
- 2026-12-08 — Print, round 2: iPhone/iPad Safari allows one print() per tab without asking; later prints always show Safari's "blocked from automatically printing" alert (Allow prints) and no page code can avoid it, so after the first print `VM.print()` shows a short note beside the button. Practice button is now "Print worksheet" (the worksheet holds Practice questions; picture-choice questions print with **Print (4-per-page)**). Printed tickets with picture choices show the picture + letter only. `tests/check-tools.mjs` checks the pictures print.
- 2026-12-08 — Exit-ticket Print printed the worksheet on iPhone: print() returns at once there and the sheet opens later (after "Allow"), but a 1 s timer had already removed `body.print-tix`. Now `print-tix` stays until afterprint (not iOS), the next tap on the page, or a worksheet print. `tests/check-tools.mjs` clicks worksheet → ticket → worksheet Print with an iPhone-like print() and checks what each prints 1.7 s later.
- 2026-12-08 — Exit-ticket answer key landed on page 1 in iPhone Safari: WebKit ignores page breaks inside a `position:absolute` box, and Safari's own margins + header/footer leave less room. Print box `#vmtix` is now static in print, tickets are 9.6 in tall with a page break after them (and before the key), and the Form Code never gets cut off (title shrinks instead). `tests/check-tools.mjs` checks all of it on every tool.
- 2026-12-08 — Lesson Plan page `/lesson-plan/` (§10): topic/standard autocomplete, 45-min default + 30/60/90, class + support chips that keep the teacher's step choices, checkable steps + Reset checks (this device only), prefill from every tool ("Open in Lesson Plan") and from `?std=`; `VM.catalog` shared with /game. Site-wide phone/tablet audit (`tests/check-layout.mjs`, 7 sizes × modes): "Hide x" checkbox labels 44 px, homepage EN | ES 40 px on touch, Desert courtyard rule buttons 44 px, frame pickers' select covers the whole 40 px; "Projector Mode" label restored in 11 tools' Teacher notes; Reid Park standards quoted with `<q>`. check-tools now checks official quotes + bold tool-note names.
- 2026-12-08 — iPhone Safari: a "How to run it" picker re-opened after a pick (the page rebuilt the selects and called focus()). A change now updates only that step; no page may rebuild or focus() a `<select>` after a change (checked in check-lesson-plan + check-tools).
- 2026-12-08 — Predict first (LESSON_GUIDELINES §3): **Surprise me** (random sliders, answers hidden) + **Hide answers / Show next / Show all** on every tool, from `VM.predict`; tools mark the live answer with `.ans`; Projector keys R / N / H; Teacher notes line "Predict first". Sea level's own Random button removed (Surprise me replaces it). Checked in `tests/check-tools.mjs` (done: all 12 tools).
- 2026-12-08 — Share challenge (LESSON_GUIDELINES §3): teacher sets numbers + optional question → **Copy challenge link** / **Share to Classroom**; the link (`?ch=…&cq=…#student`) opens the same numbers with answers hidden and a Challenge banner; nothing stored. Controls need ids, choice buttons `aria-pressed`. Teacher notes line "Share challenge". Checked in `tests/check-tools.mjs` (done: all 12 tools).
- 2026-12-08 — School web filters: student-facing words say "live class challenge" / "session", not "game". Pages moved: /game → /host (teacher), /play → /join (students); /game/ and /play/ are redirect stubs that keep the query (?code=, ?pin=, ?tool=).
- 2026-12-08 — iPhone Safari printed the bottom row of 4-per-page tickets with a figure (100-grid) pushed down and its choices cut off: WebKit paginated inside the static ticket grid. The 4 tickets now sit in an absolute `.tix-grid` inside the static, positioned `.tix-page` (page breaks around the page still work); `tests/check-tools.mjs` checks it. `?v=20261208p`.
- 2026-12-08 — Variety rule for the live session (§5): one style (template) per session; a repeat only when the tools have no new template left, and then typed vs. multiple choice. `tests/check-report.mjs` checks it.
- 2026-12-08 — Live review: a skipped question breaks the streak; a reloaded phone gets its seat back (no "name taken" ghost players); choice index checked; new `tests/check-live.mjs` + `tests/check-join.mjs`.
