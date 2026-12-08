// Checks every Arizona standard code used on the site against standards/az-math-6-8.json.
// Run from the repo root:  node standards/check.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const db = JSON.parse(readFileSync('standards/az-math-6-8.json', 'utf8'));
const ok = new Set();
for (const s of db.standards) { ok.add(s.code); s.parts.forEach(p => ok.add(p.code)); }

const files = ['index.html', 'lesson-plan/index.html'];
for (const g of ['grade-6', 'grade-7', 'grade-8']) {
  for (const d of readdirSync(g)) {
    const f = join(g, d, 'index.html');
    try { if (statSync(f).isFile()) files.push(f); } catch {}
  }
}

const re = /\b[678]\.(?:RP|NS|EE|F|G|SP)\.[A-C]\.\d{1,2}[a-e]?\b/g;
let bad = 0;
for (const f of files) {
  const codes = new Set(readFileSync(f, 'utf8').match(re) || []);
  for (const c of codes) {
    if (!ok.has(c)) { console.log(`✗ ${f}: ${c} is not an Arizona 6–8 standard code`); bad++; }
  }
  const ess = [...codes].filter(c => db.standards.find(s => s.code === c.replace(/[a-e]$/, ''))?.essential);
  console.log(`${f}: ${[...codes].join(', ') || '(no codes)'}${ess.length ? '  · Essential: ' + ess.join(', ') : ''}`);
}
console.log(bad ? `\n${bad} unknown code(s).` : '\nAll codes match the Arizona standards.');
process.exit(bad ? 1 : 0);
