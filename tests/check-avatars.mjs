// Avatar checks (no browser needed):  node tests/check-avatars.mjs
// 1) the 100-animal set follows the style lock  2) server ids = client ids  3) assignment: Southwest first, USA next, no repeats, then variants
import fs from 'fs'; import path from 'path'; import vm from 'vm'; import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const win = {}; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'assets/avatars.js'), 'utf8'), { window: win });
const V = win.VMA;
const { AVATARS, SOUTHWEST, pickAvatar } = await import(path.join(ROOT, 'live/src/avatar-ids.js'));
const css = fs.readFileSync(path.join(ROOT, 'assets/game.css'), 'utf8');
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };

ok(V.count === 100 && new Set(V.ids).size === 100, '100 animals, all ids unique');
const sw = V.list.filter(a => a.region === 'sw').length;
ok(V.list.slice(0, sw).every(a => a.region === 'sw') && V.list.slice(sw).every(a => a.region === 'us'), `Southwest block first (${sw}), then rest of U.S. (${100 - sw})`);
ok(['roadrunner', 'gila-monster', 'jackrabbit', 'coyote', 'javelina', 'horned-lizard', 'bighorn-sheep', 'bobcat', 'burro', 'elf-owl'].every((id, i) => V.ids[i] === id), 'the 10 iconic Sonoran animals come first');
ok(JSON.stringify(V.ids) === JSON.stringify(AVATARS) && SOUTHWEST === sw, 'server list (live/src/avatar-ids.js) = client list, same order');

// style lock
const defined = new Set([...css.matchAll(/\.av \.([a-z0-9]+)/g)].map(m => m[1]));
const bad = [];
for (const a of V.list) for (const v of [0, 3]) {
  const s = V.svg(a.id, v);
  if (!/viewBox="0 0 64 64"/.test(s) || !/stroke-linecap="round" stroke-linejoin="round"/.test(s)) bad.push(a.id + ': canvas/stroke');
  if (!new RegExp(`aria-label="${a.name.replace(/[()]/g, '\\$&')}${v ? ' ' + (v + 1) : ''}"`).test(s)) bad.push(a.id + ': aria-label');
  if (/#[0-9a-f]{3,6}\b|gradient|filter|opacity|style=/i.test(s)) bad.push(a.id + ': colour outside the palette / effect');
  for (const m of s.matchAll(/class="([^"]+)"/g)) for (const c of m[1].split(' ')) if (c !== 'av' && c !== 'avart' && !defined.has(c)) bad.push(`${a.id}: class .${c} has no style`);
  const nums = [...s.replace(/<text[^>]*>.*?<\/text>/, '').matchAll(/(?:cx|cy|x|y)="(-?[\d.]+)"/g)].map(m => +m[1]);
  if (nums.some(n => n < 0 || n > 64)) bad.push(a.id + ': part outside the 64×64 canvas');
}
ok(!bad.length, 'style lock: 64×64 canvas, round 2px outline, palette classes only, aria-label' + (bad.length ? ': ' + [...new Set(bad)].slice(0, 8).join(' | ') : ''));

// assignment
const room = []; for (let i = 0; i < 250; i++) room.push(pickAvatar(room));
ok(room.slice(0, sw).every((x, i) => x.av === V.ids[i] && !x.avv), 'players 1–' + sw + ' get the Southwest animals, in order');
ok(room.slice(sw, 100).every(x => V.list.find(a => a.id === x.av).region === 'us'), `players ${sw + 1}–100 get rest-of-U.S. animals`);
ok(new Set(room.slice(0, 100).map(x => x.av)).size === 100, 'no repeats for the first 100 players');
ok(room[100].av === 'roadrunner' && room[100].avv === 1 && room[200].avv === 2, 'player 101 → Roadrunner variant 2, player 201 → variant 3');
ok(new Set(room.map(x => x.av + ':' + x.avv)).size === room.length, 'animal + variant is unique for all 250 players');
const left = room.slice(0, 5).filter((_, i) => i !== 2);                // player 3 (Jackrabbit) leaves
ok(pickAvatar(left).av === 'jackrabbit' && !pickAvatar(left).avv, 'a freed animal is given to the next player');

console.log(fail ? `${fail} check(s) failed.` : 'Avatar checks pass.');
process.exit(fail ? 1 : 0);
