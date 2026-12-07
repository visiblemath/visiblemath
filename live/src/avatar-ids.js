// Generated from assets/avatars.js (same ids, same order) — tests/check-avatars.mjs checks they match.
// First 36 = U.S. Southwest / Sonoran Desert, then the rest of the U.S.
export const AVATARS = ["roadrunner", "gila-monster", "jackrabbit", "coyote", "javelina", "horned-lizard", "bighorn-sheep", "bobcat", "burro", "elf-owl", "gambels-quail", "coati", "ringtail", "kit-fox", "mountain-lion", "desert-tortoise", "cactus-wren", "gila-woodpecker", "harris-hawk", "pronghorn", "mule-deer", "diamondback", "chuckwalla", "collared-lizard", "sonoran-toad", "kangaroo-rat", "ground-squirrel", "great-horned-owl", "turkey-vulture", "costas-hummingbird", "mexican-wolf", "badger", "hooded-skunk", "jaguar", "burrowing-owl", "raven", "bison", "bald-eagle", "moose", "raccoon", "beaver", "prairie-dog", "gray-wolf", "sea-otter", "black-bear", "red-fox", "grizzly-bear", "polar-bear", "elk", "white-tailed-deer", "caribou", "mountain-goat", "opossum", "porcupine", "armadillo", "chipmunk", "gray-squirrel", "groundhog", "river-otter", "wolverine", "lynx", "snowshoe-hare", "arctic-fox", "pika", "ferret", "mustang", "musk-ox", "manatee", "walrus", "harbor-seal", "sea-lion", "dolphin", "orca", "alligator", "snapping-turtle", "bullfrog", "box-turtle", "hellbender", "wild-turkey", "blue-jay", "cardinal", "robin", "mallard", "canada-goose", "brown-pelican", "flamingo", "puffin", "barn-owl", "snowy-owl", "peregrine-falcon", "pileated-woodpecker", "loon", "great-blue-heron", "chickadee", "bluebird", "mockingbird", "nene", "cottontail", "ocelot", "red-wolf"];
export const SOUTHWEST = 36;

// Next avatar for a new player. taken = [{av, avv}] of the players in the room.
// Unused animals first, in list order (Southwest first). When all 100 are taken, reuse the least-used animal
// with the next variant number (avv 1, 2, …) — the app draws it on another badge colour with a small number.
export function pickAvatar(taken) {
  const uses = new Map(AVATARS.map(id => [id, 0]));
  const vs = new Map(AVATARS.map(id => [id, new Set()]));
  for (const t of taken) if (uses.has(t.av)) { uses.set(t.av, uses.get(t.av) + 1); vs.get(t.av).add(t.avv || 0); }
  let best = AVATARS[0];
  for (const id of AVATARS) if (uses.get(id) < uses.get(best)) best = id;
  let v = 0; while (vs.get(best).has(v)) v++;
  return { av: best, avv: v };
}
