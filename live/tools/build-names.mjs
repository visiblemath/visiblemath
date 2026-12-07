// Builds live/src/names-data.js (bad-word list + known-name list) for the name filter.
// Sources (cloned next to this repo, not committed):
//   dsojevic/profanity-list en.json (MIT)            https://github.com/dsojevic/profanity-list
//   LDNOOBW en + es (CC BY 4.0)                        https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words
//   hadley/data-baby-names (US SSA first names 1880–2008) https://github.com/hadley/data-baby-names
//   + our own Vietnamese, Spanish and body-part lists below.
// Usage: node live/tools/build-names.mjs <lists-dir>
import fs from 'fs';
const D = process.argv[2] || '../lists';
export const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
const letters = s => norm(s).replace(/[^a-z]/g, '');

const SKIP = new Set(['christ', 'jesus', 'god', 'martillo', 'trio', 'drogas', 'infierno', 'venus', 'orina', 'heroina']);
const bad = new Set();
const add = w => { const k = letters(w); if (k.length >= 2 && !SKIP.has(k)) bad.add(k); };

for (const x of JSON.parse(fs.readFileSync(`${D}/profanity-list/en.json`, 'utf8')))
  x.match.split('|').forEach(m => add(m.replace(/\*/g, '')));
for (const f of ['en', 'es']) fs.readFileSync(`${D}/ldnoobw/${f}`, 'utf8').split('\n').forEach(add);

// body parts, bodily words, sex words (school names must not use these)
`penis penises vagina vaginas vulva clitoris clit boob boobs boobies booby breast breasts nipple nipples tit tits titty titties butt butts butthole buttocks booty bum bums arse anus anal rectum testicle testicles balls ballsack nutsack scrotum crotch groin genital genitals pubic pubes sperm semen cum jizz condom dildo vibrator erection boner horny orgasm masturbate masturbation porn porno sex sexy sexual nude nudes naked bra panties thong underwear pee peepee poop poo poopy fart farts diarrhea vomit puke snot booger toilet weiner wiener schlong dong-dong willy-wonka pussy cooch coochie vajayjay hooters jugs knockers rack ass asses assface asshat dumbass jackass smartass badass hoe hoes thot simp pimp hooker stripper escort slut sluts skank tramp whore
 damn damnit dammit goddamn hell heck crap crappy piss pissed bloody bollocks bugger wtf stfu omfg lmao af fml idk lol kys kms suicide die kill killer murder rape rapist pedo pedophile molest nazi hitler kkk isis terrorist bomb gun shoot drugs weed cocaine meth beer vodka drunk
 fck fuk fuq phuck phuk fvck fcuk fux sht shyt btch biatch nigr niggr nigga niga negro coon chink gook spic wetback beaner tranny faggot fagot dyke
 idiot stupid dumb dummy moron retard retarded loser ugly fat fatty fatso lame noob nerd`.split(/\s+/).forEach(w => add(w.replace(/-/g, '')));
// Spanish (incl. Mexican / Central American slang)
`puta puto putos putas pendejo pendeja pendejos verga vergas chinga chingada chingado chingar chingadera chingon cabron cabrona culo culero culera mierda joto jota maricon marica mamon mamona mamada pinche perra zorra coño cono panocha pucha chichis chichi tetas teta nalgas nalga pito pija polla pene vagina pedo pedorro caca mojon guey wey buey estupido estupida tonto tonta idiota imbecil baboso babosa cagar cagada cagon chupapito chupamela mamaguevo malparido hijueputa hijodeputa hdp ptm ctm chtm alv nmms meco ojete pinga cojones huevon guevon bolas sexo desnudo desnuda`.split(/\s+/).forEach(add);
// Vietnamese (no accents after normalising): only clearly rude words/phrases — whole words only ('E')
const exact = new Set();
`dit deo lon cac buoi dimay dume duma dumay dumemay dm dmm dcm dkm dmcs vcl vkl vl clm clgt dcmm occho docho thangcho conchode chode condi khonnan mekiep mamay memay ditme ditmemay lin lol cuto`.split(/\s+/).forEach(w => { exact.add(letters(w)); bad.delete(letters(w)); });

// known first names (allowed even if they contain a rude piece): US SSA names + Vietnamese + extra Hispanic names
const names = new Set();
for (const line of fs.readFileSync(`${D}/babynames/baby-names.csv`, 'utf8').split('\n').slice(1)) { const n = line.split(',')[1]; if (n) names.add(letters(n.replace(/"/g, ''))); }
`an anh ba bach bao be bich binh bo buu ca cam can canh cao chau chi chien chinh chung cong cuc cuong dai dan dang danh dao dat diem dien diep dieu dinh do doan doanh dong du dua dung duc duong duy gia giang giao hai han hang hanh hao hau hien hieu hoa hoai hoan hoang hoc hong hue hung huong huy huyen kha khai khang khanh khanh khiem khoa khoi khue kiet kiem kieu kim lam lan lang lanh le lien linh loan loc loi long luan luong luu ly mai man manh mi minh my nam nga ngan nghi nghia ngoc nguyen nhan nhat nhi nhien nhu nhung ninh oanh phat phi phong phu phuc phuong quan quang que quoc quy quyen quynh sang sinh son suong tai tam tan tang thach thai thang thanh thao thi thien thinh tho thong thu thuan thuc thuong thuy tien tin tinh toan toi tong trang tri trinh trong truc trung tu tuan tue tung tuong tuyen tuyet uyen van vi viet vinh vu vuong vy xuan yen
 jesus jose maria guadalupe concepcion consuelo dolores socorro rosario fanny randy dick peter willy dickson analisa analia assel assia shitara`.split(/\s+/).forEach(n => names.add(letters(n)));
// a few names that should never pass even though they are in the name lists
const HARD = ['dick', 'pussy', 'cock', 'tit', 'tits', 'kill', 'nazi', 'hitler', 'porn', 'sex', 'sexy', 'boob', 'boobs', 'booty', 'butt', 'whore', 'slut', 'puta', 'puto', 'verga', 'culo', 'pene', 'pito', 'teta', 'tetas', 'lon', 'cac', 'buoi', 'dit', 'deo'];
HARD.forEach(n => names.delete(n));

// each bad word: 'S' = may match anywhere (no known name contains it), 'T' = whole word or word start (unless a known name), 'E' = whole word only
const nameList = [...names];
const out = [...bad].sort().map(w => {
  const clash = w.length < 3 || nameList.some(n => n.includes(w));
  return (clash ? 'T' : 'S') + w;
}).concat([...exact].sort().map(w => 'E' + w));
fs.writeFileSync(new URL('../src/names-data.js', import.meta.url), `// GENERATED by live/tools/build-names.mjs — do not edit by hand. Sources and licenses are listed there.
// Word lists: dsojevic/profanity-list (MIT); LDNOOBW (CC BY 4.0, https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words); US SSA baby names via hadley/data-baby-names.
export const BAD = ${JSON.stringify(out.join(' '))}.split(' ');
export const NAMES = new Set(${JSON.stringify([...names].sort().join(' '))}.split(' '));
`);
console.log('bad', out.length, 'substring', out.filter(x => x[0] === 'S').length, 'names', names.size);
