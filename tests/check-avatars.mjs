// Avatar checks (no browser needed):  node tests/check-avatars.mjs
// 1) the 100-animal set follows the style lock  2) server ids = client ids  3) assignment: Southwest first, USA next, no repeats, then variants
import fs from 'fs'; import path from 'path'; import vm from 'vm'; import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const win = {}; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'assets/avatars.js'), 'utf8'), { window: win });
const V = win.VMA;
const { AVATARS, SOUTHWEST, pickAvatar, sessionOrder, shuffle } = await import(path.join(ROOT, 'live/src/avatar-ids.js'));
const { points, timeLeft } = await import(path.join(ROOT, 'live/src/index.js'));
const css = fs.readFileSync(path.join(ROOT, 'assets/avatars.css'), 'utf8');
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
const ids = [...[V.svg('bobcat'), V.svg('bobcat'), V.svg('raccoon', 2)].join('').matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
ok(ids.length > 6 && new Set(ids).size === ids.length, 'clip ids unique per avatar (badge clipped inside the SVG — iPhone Safari ignores CSS clip-path)');
ok(V.list.every(a => /class="shade n"/.test(V.svg(a.id)) && /class="hi n"/.test(V.svg(a.id))), 'every avatar has the same depth treatment (shadow + highlight)');
ok(!bad.length, 'style lock: 64×64 canvas, round 2px outline, palette classes only, aria-label' + (bad.length ? ': ' + [...new Set(bad)].slice(0, 8).join(' | ') : ''));

// assignment: random order per game (Fisher–Yates), Southwest first
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const o1 = sessionOrder(rnd), o2 = sessionOrder(rnd);
ok(o1.length === 100 && new Set(o1).size === 100 && o1.slice(0, sw).every(id => V.list.find(a => a.id === id).region === 'sw'), 'session order: all 100, the 36 Southwest animals first');
ok(o1.join() !== o2.join() && o1.slice(0, sw).join() !== AVATARS.slice(0, sw).join(), 'session order is shuffled and differs between games');
const firsts = new Map(); for (let k = 0; k < 3600; k++) { const f = sessionOrder(rnd)[0]; firsts.set(f, (firsts.get(f) || 0) + 1); }
ok(firsts.size === sw && Math.min(...firsts.values()) > 50, `first player can get any of the ${sw} Southwest animals (fair: each ${Math.min(...firsts.values())}–${Math.max(...firsts.values())} of 3600)`);
ok(shuffle([1, 2, 3, 4, 5], rnd).sort().join() === '1,2,3,4,5', 'Fisher–Yates keeps every item once');
const room = []; for (let i = 0; i < 250; i++) room.push(pickAvatar(room, o1));
ok(room.slice(0, sw).every((x, i) => x.av === o1[i] && !x.avv) && room.slice(0, sw).every(x => V.list.find(a => a.id === x.av).region === 'sw'), `players 1–${sw} get Southwest animals (in this game's random order)`);
ok(room.slice(sw, 100).every(x => V.list.find(a => a.id === x.av).region === 'us'), `players ${sw + 1}–100 get rest-of-U.S. animals`);
ok(new Set(room.slice(0, 100).map(x => x.av)).size === 100, 'no repeats for the first 100 players');
ok(room[100].av === o1[0] && room[100].avv === 1 && room[200].avv === 2, 'player 101 → first animal again as variant 2, player 201 → variant 3');
ok(new Set(room.map(x => x.av + ':' + x.avv)).size === room.length, 'animal + variant is unique for all 250 players');
const left = room.slice(0, 5).filter((_, i) => i !== 2);
ok(pickAvatar(left, o1).av === o1[2] && !pickAvatar(left, o1).avv, 'a freed animal is given to the next player');

// scoring: faster correct answer = more points
const at = s => points(true, 1, 1, false, timeLeft(0, s * 1000, 60));
ok(at(0) === 1000 && at(60.5) === 500 && at(1) > at(10) && at(10) > at(30) && at(30) > at(59), `speed: 1,000 instant → ${at(10)} at 10 s → ${at(30)} at 30 s → 500 at the buzzer (60 s timer)`);
ok(points(false, 0, 3, true, 1) === 0, 'wrong or no answer = 0');
ok(points(true, 1, 1, false, 0.2, false) === 1000, 'Accuracy only: 1,000 whatever the time');
ok(points(true, 4, 3, true, 1) === 1500 + 300 + 200, 'Spicy ×1.5 + streak (+100 each after the first) + typed +200');
ok(timeLeft(0, 400, 30) === 1 && timeLeft(0, 45000, 0) === 0, 'server time only, 0.5 s network grace; no timer → bonus fades over 30 s');

console.log(fail ? `${fail} check(s) failed.` : 'Avatar checks pass.');
process.exit(fail ? 1 : 0);
