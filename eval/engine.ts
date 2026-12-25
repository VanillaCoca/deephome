/**
 * Does the reader understand people, and does the engine give them more of what they meant than filters do?
 * Run with `npx tsx eval/engine.ts`. No model, no network. The numbers are whatever they are.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { apply, decide, read, startBrief, type Brief, type Change, type Home, type Market } from "../src/engine";
import { meanSun } from "../src/engine/knowledge";
import type { Lang } from "../src/i18n";
import { auditedEnglish, auditedFrench, auditedSimplified, auditedSpanish, auditedSwedish, auditedTraditional, french, freshFrench, freshSimplified, freshSpanish, freshTraditional, simplified, spanish, traditional, type Sentence } from "./sentences";

const folder = path.join(__dirname, "..", "public", "markets"), json = (name: string) => JSON.parse(readFileSync(path.join(folder, name), "utf8"));
const { market, homes } = json("stockholm.json") as { market: Market; homes: Home[] };
if (existsSync(path.join(folder, "stockholm-addresses.json"))) { const travel = json("stockholm-addresses.json"); for (const home of homes) if (home.at) home.travel = travel.at[home.at.map(n => n.toFixed(5)).join()]?.minutes; }
const other = (id: string, name: string, country: string, currency: string, locale: string, at: [number, number], places: Market["places"] = []): Market => ({ ...market, id, name, region: name, country, currency, locale, sizeUnit: "sqft", counts: "bedrooms", centre: { name: "Centre", at }, places, homes: 0, measures: [] });
const newYork = other("newyork", "New York", "US", "USD", "en-US", [40.75, -73.98], [{ name: "Brooklyn", also: ["布鲁克林"], at: [40.68, -73.95], kind: "area" }, { name: "Columbia University", also: ["Columbia"], at: [40.8, -73.96], kind: "campus" }]);
const edmonton = other("edmonton", "Edmonton", "CA", "CAD", "en-CA", [53.54, -113.49]);
const helsinki: Market = { ...other("helsinki", "Helsinki", "FI", "EUR", "fi-FI", [60.17, 24.94], [{ name: "Kallio", at: [60.184, 24.95], kind: "area" }]), sizeUnit: "m2", counts: "rooms" };
const gothenburg: Market = { ...market, id: "gothenburg", name: "Gothenburg", region: "Gothenburg region", places: [], homes: 0 };
const markets = [market, newYork, edmonton, helsinki, gothenburg];

/** Changes as short words: "budget=12000", "rooms>=2", "light:morning", "balcony", "no newBuild", "drop balcony". */
export function short(changes: Change[]): string[] {
  return changes.map(c => {
    switch (c.do) {
      case "market": return "market=" + c.market;
      case "tenure": return c.tenure;
      case "budget": return "budget=" + (c.amount ?? "none");
      case "dropMust": return "drop " + (c.feature ?? c.key);
      case "aim": return c.aim.id + (c.aim.mode ? ":" + c.aim.mode : "");
      case "dropAim": return "drop " + c.id;
      case "goTo": return "goTo=" + (c.place?.name ?? "none");
      case "people": return "people=" + c.count;
      case "income": return "income=" + c.year;
      case "belongsTo": return "for=" + c.groups.join("+");
      case "must": {
        const m = c.must;
        if (m.key === "rooms") return m.min == null ? "rooms<=" + m.max : m.max == null ? "rooms>=" + m.min : `rooms=${m.min}-${m.max}`;
        if (m.key === "size") return "size>=" + Math.round(m.min); if (m.key === "floor") return "floor>=" + m.min;
        if (m.key === "area") return "area=" + m.names.join("+"); if (m.key === "notArea") return "not area=" + m.names.join("+"); if (m.key === "queue") return "queue<=" + m.years; if (m.key === "feature") return (m.want ? "" : "no ") + m.feature;
        return `${m.to.name}<=${m.minutes}`;
      }
    }
  }).sort();
}

interface Case { say: string; want: string; after?: string; in?: Market; about?: Partial<Home>; lost?: string; page?: Lang }
const there = { newYork, edmonton, helsinki }, from = (list: Sentence[]): Case[] => list.map(c => ({ ...c, in: c.in && there[c.in] }));
const cases: Case[] = [
  // English
  { say: "big windows, under 12 000 kr", want: "light, budget=12000" },
  { say: "Bright 2 room apartment near KTH, max 13k", want: "light, rooms>=2, goTo=KTH, commute, budget=13000" },
  { say: "quiet place for two of us and a dog, 14 000 a month", want: "quiet, people=2, pets, pets, budget=14000" },
  { say: "I'm a student looking for a studio near Kista", want: "for=students, rooms<=1, goTo=Kista, commute" },
  { say: "within 30 minutes to KTH, balcony, no ground floor", want: "goTo=KTH, KTH<=30, balcony, floor>=1" },
  { say: "Södermalm or Kungsholmen, at least 45 m2, budget 15 000", want: "area=Södermalm+Kungsholmen, size>=45, budget=15000" },
  { say: "no, cheaper", after: "2 rooms under 12 000 kr", want: "budget=11000" },
  { say: "forget the balcony", after: "with a balcony", want: "drop balcony" },
  { say: "actually 3 rooms", after: "2 rooms", want: "rooms>=3" },
  { say: "this one is too expensive", about: { price: 10000 }, want: "budget=9950" },
  { say: "I really mean big windows", after: "big windows", want: "light:literal" },
  { say: "morning sun and a short commute", want: "light:morning, commute" },
  { say: "we are a couple with a baby, need a lift and a school nearby", want: "people=3, family, lift" },
  { say: "not a new building, please", want: "no newBuild" },
  { say: "quiet doesn't matter anymore", after: "quiet and bright", want: "drop quiet" },
  { say: "ideally with a balcony", want: "outdoors" },
  { say: "a home office and somewhere to store bikes", want: "work, storage" },
  { say: "top floor with a view", want: "view" },
  { say: "I need to move in as soon as possible", want: "soon" },
  { say: "between 9 000 and 12 000 kr, 40-50 sqm", want: "budget=12000, size>=40" },
  { say: "feng shui and high ceilings", want: "", lost: "feng shui" },
  { say: "not too noisy, not too dark", want: "quiet, light" },
  { say: "safe area without immigrants", want: "" },
  { say: "near water, close to the metro", want: "outdoors:water, commute" },
  { say: "I work in Kista and my budget is around 11k", want: "goTo=Kista, commute, budget=11000" },
  { say: "one more room", after: "2 rooms", want: "rooms>=3" },
  { say: "can spend 1 000 more", after: "under 12 000 kr", want: "budget=13000" },
  { say: "price doesn't matter", after: "under 12 000 kr", want: "budget=none" },
  { say: "wheelchair accessible, dishwasher and washing machine", want: "accessible, ease, dishwasher, laundry" },
  { say: "two bedrooms under $2,500 in New York", want: "market=newyork, rooms>=2, budget=2500" },
  { say: "1 bed in Brooklyn, pets allowed, $2400/month", in: newYork, want: "rooms>=1, area=Brooklyn, pets, pets, budget=2400" },
  { say: "at least 700 sq ft, parking, below $1,600", in: edmonton, want: "size>=65, parking, budget=1600" },
  { say: "we earn 60 000 kr a month, max rent 15 000", want: "budget=15000" },
  { say: "something newer and bigger", want: "condition, space" },
  { say: "third floor or higher, 2 rooms", want: "floor>=3, rooms>=2" },
  { say: "sunny in the evening, park nearby for running", want: "light:evening, outdoors:park" },
  { say: "furnished, short term, just me", want: "furnished, for=shortTerm, people=1" },
  { say: "start over", after: "quiet, 2 rooms, under 12 000 kr", want: "budget=none, drop rooms, drop quiet" },
  { say: "why is this one the best?", after: "quiet, under 12 000 kr", want: "" },
  { say: "what does a balcony cost?", after: "under 12 000 kr", want: "" },
  { say: "cheap but not far from the centre", want: "value, commute" },
  { say: "35 min to work, groceries downstairs", want: "T-Centralen<=35, daily" },
  // Chinese
  { say: "大窗户，预算一万二", want: "light, budget=12000" },
  { say: "安静，两室，预算一万二左右", want: "quiet, rooms>=2, budget=12000" },
  { say: "2室1厅，一万五以内，离KTH 30分钟以内", want: "rooms>=3, budget=15000, goTo=KTH, KTH<=30" },
  { say: "不要一楼，最好有阳台", want: "floor>=1, outdoors" },
  { say: "再便宜点", after: "2 rooms under 12 000 kr", want: "budget=11000" },
  { say: "我和女朋友，养了一只猫", want: "people=2, pets, pets" },
  { say: "我是学生，想住在KTH附近", want: "for=students, goTo=KTH, commute" },
  { say: "采光好，不要太吵", want: "light, quiet" },
  { say: "八千五以下的单间", want: "budget=8500, rooms<=1" },
  { say: "阳台不要了", after: "要阳台", want: "drop balcony" },
  { say: "其实要三室", after: "两室", want: "rooms>=3" },
  { say: "一家三口，孩子要上学", want: "people=3, family" },
  { say: "我在Kista上班，通勤不超过40分钟", want: "goTo=Kista, commute, Kista<=40" },
  { say: "想要大一点，至少60平", want: "space, size>=60" },
  { say: "市中心，有电梯，1万4以内", want: "commute, lift, budget=14000" },
  { say: "这套太贵了", about: { price: 10000 }, want: "budget=9950" },
  { say: "我真的要大窗户", after: "大窗户", want: "light:literal" },
  { say: "早上有阳光，靠近公园", want: "light:morning, outdoors:park" },
  { say: "尽快入住，不想排队", want: "soon" },
  { say: "新一点的，装修好的", want: "condition" },
  { say: "可以居家办公，要有书房", want: "work" },
  { say: "治安好，不要移民多的地方", want: "" },
  { say: "Södermalm，一万六，两个人住", want: "area=Södermalm, budget=16000, people=2" },
  { say: "预算8000到12000", want: "budget=12000" },
  { say: "多一间房", after: "两室", want: "rooms>=3" },
  { say: "安静无所谓", after: "安静，采光好", want: "drop quiet" },
  { say: "视野开阔，楼层高一点", want: "view" },
  { say: "风水好，户型方正", want: "", lost: "风水" },
  { say: "预算加1000", after: "预算一万二", want: "budget=13000" },
  { say: "不限预算", after: "预算一万二", want: "budget=none" },
  { say: "带家具，能停车，有洗碗机", want: "furnished, parking, dishwasher" },
  { say: "不想爬楼，膝盖不好", want: "ease" },
  { say: "超市近，地铁近", want: "daily, commute" },
  { say: "纽约，一室一厅，2500美元", want: "market=newyork, rooms>=1, budget=2500" },
  { say: "傍晚能晒到太阳", want: "light:evening" },
  { say: "我们家年收入60万，房租不超过一万五", want: "budget=15000" },
  { say: "东西很多，要储物间", want: "storage, storage" },
  { say: "湖边，有院子", want: "outdoors:water, yard" },
  { say: "太小了", about: { size: 40 }, want: "size>=46" },
  { say: "五楼以上，有阳台，一万三", want: "floor>=4, balcony, budget=13000" },
  { say: "便宜一点，但是要离公司近", want: "value, commute" },
  { say: "为什么这套最好？", after: "安静，预算一万二", want: "" },
  // Swedish, French, Finnish
  { say: "ljus tvåa med balkong, max 12 000 kr", want: "light, rooms>=2, balcony, budget=12000" },
  { say: "lugnt, 3 rok nära KTH, högst 15 tusen", want: "quiet, rooms>=3, goTo=KTH, commute, budget=15000" },
  { say: "jag är student och söker en etta, utan kö", want: "for=students, rooms<=1, soon" },
  { say: "billigare tack", after: "2 rooms under 12 000 kr", want: "budget=11000" },
  { say: "inte bottenvåningen, hiss, hund", want: "floor>=1, lift, pets, pets" },
  { say: "appartement lumineux avec balcon, 2 pièces, moins de 12 000 kr", want: "light, balcony, rooms>=2, budget=12000" },
  { say: "calme, près de KTH, deux chambres", want: "quiet, goTo=KTH, commute, rooms>=3" },
  { say: "2h+kk, enintään 1200 €, parveke, Kallio", in: helsinki, want: "rooms>=2, budget=1200, balcony, area=Kallio" },
];
/** Written before the reader had seen them. It read 19 of 24 (79%) the first time, and was corrected after that. */
const fresh: Case[] = [
  { say: "Looking for something calm for my wife, me and our two kids. 16k tops.", want: "quiet, people=4, family, budget=16000" },
  { say: "a cozy flat with lots of daylight close to Slussen", want: "light, goTo=Slussen, commute" },
  { say: "I don't care about the commute, I just want space", want: "drop commute, space" },
  { say: "not in Kista", after: "in Kista or Tensta", want: "area=Tensta" },
  { say: "budget is 11 500 but I could stretch a little", want: "budget=12500" },
  { say: "need a washing machine and I hate stairs", want: "laundry, ease" },
  { say: "3 rooms min, 70 sqm, elevator", want: "rooms>=3, size>=70, lift" },
  { say: "quieter please", after: "bright and quiet", want: "quiet" },
  { say: "do you have anything with sea view?", want: "view" },
  { say: "I'm 23 and need a cheap place quickly", want: "for=youth, value, soon" },
  { say: "no more than 40 minutes door to door to Kista, two rooms", want: "goTo=Kista, Kista<=40, rooms>=2" },
  { say: "a place where I can sleep, the last one was next to a highway", want: "quiet" },
  { say: "房租一万以内，离Slussen近，要亮堂", want: "budget=10000, goTo=Slussen, commute, light" },
  { say: "带孩子，附近要有学校和公园", want: "family, outdoors:park" },
  { say: "三居室，90平以上，两万预算", want: "rooms>=3, size>=90, budget=20000" },
  { say: "预算有限，九千左右，一个人住", want: "value, budget=9000, people=1" },
  { say: "不需要电梯，但要安静", after: "要电梯", want: "drop lift, quiet" },
  { say: "想养狗，附近能遛狗", want: "pets, pets" },
  { say: "朝南，不要顶楼", want: "light" },
  { say: "通勤时间不重要，便宜就行", want: "drop commute, value" },
  { say: "晚上睡觉不能有噪音", want: "quiet" },
  { say: "Kungsholmen或者Södermalm都可以，预算1.5万", want: "area=Kungsholmen+Södermalm, budget=15000" },
  { say: "再大一点", about: { size: 40 }, want: "size>=46" },
  { say: "billig lägenhet nära Slussen, två rum", want: "value, goTo=Slussen, commute, rooms>=2" },
];

const clean = (list: string[]) => list.map(x => x.trim()).filter(Boolean).sort();
/** The sentence that came before, as the brief it left behind. */
const briefAfter = (words: string | undefined, m: Market): Brief => { const brief = startBrief(m); return words ? apply(brief, read(words, { brief, market: m, markets, homes: m === market ? homes : [] }).changes) : brief; };
/** Each table with the language its sentences have to be answered in. The rest are read and answered in the language of the page. */
const split = [cases.findIndex(x => x.say.startsWith("大窗户")), cases.findIndex(x => x.say.startsWith("ljus")), cases.findIndex(x => x.say.startsWith("appartement"))];
const tables: [name: string, list: Case[], answer?: Lang][] = [
  ["English", cases.slice(0, split[0]), "en"], ["Simplified", [...cases.slice(split[0], split[1]), ...from(simplified)], "zh-Hans"], ["Traditional", from(traditional), "zh-Hant"], ["French", from(french), "fr"], ["Spanish", from(spanish), "es"],
  ["Swedish, Finnish, mixed", cases.slice(split[1])], ["second set", fresh], ["second set, French", from(freshFrench), "fr"], ["second set, Spanish", from(freshSpanish), "es"], ["second set, Traditional", from(freshTraditional), "zh-Hant"], ["second set, Simplified", from(freshSimplified), "zh-Hans"],
  ["audit, English", from(auditedEnglish), "en"], ["audit, Simplified", from(auditedSimplified), "zh-Hans"], ["audit, Traditional", from(auditedTraditional), "zh-Hant"], ["audit, French", from(auditedFrench), "fr"], ["audit, Spanish", from(auditedSpanish), "es"], ["audit, Swedish", from(auditedSwedish)],
];
let right = 0, wanted = 0, given = 0, all = 0, ok = 0; const misses: string[] = [], scores: string[] = [];
const base = homes.find(h => h.price && h.size)!;
for (const [name, list, answer] of tables) {
  let good = 0, answered = 0;
  for (const c of list) {
    const m = c.in ?? market, about = c.about && { ...base, fees: undefined, ...c.about } as Home;
    const result = read(c.say, { brief: briefAfter(c.after, m), market: m, markets, homes: m === market ? homes : [], about, lang: c.page }), got = clean(short(result.changes)), want = clean(c.want.split(","));
    const pool = [...got]; for (const w of want) { const k = pool.indexOf(w); if (k >= 0) { pool.splice(k, 1); right++; } } wanted += want.length; given += got.length;
    const fine = got.join() === want.join() && (!c.lost || result.leftover.some(l => l.includes(c.lost!))), told = !answer || result.lang === answer;
    if (fine) good++; if (told) answered++;
    if (!fine || !told) misses.push(`  ${name}: ${c.say}\n    wanted ${want.join(", ") || "nothing"}${c.lost ? ` and "${c.lost}" left over` : ""}\n    got    ${got.join(", ") || "nothing"}${result.leftover.length ? `, left over: ${result.leftover.join(" | ")}` : ""}${told ? "" : `, answered in ${result.lang}`}`);
  }
  all += list.length; ok += good; scores.push(`  ${name.padEnd(26)}${good} of ${list.length}${answer ? `   answered in it: ${answered}` : ""}`);
}
console.log(`READING\nsentences read exactly: ${ok} of ${all} (${Math.round(100 * ok / all)}%)\n${scores.join("\n")}`);
console.log(`changes: ${right} of ${wanted} expected ones found, ${given - right} of ${given} given ones wrong`);
console.log(misses.length ? "misses:\n" + misses.join("\n") : "no misses");

/* ---------------------------------------------------------------- against literal filters */

const now = new Date(market.checkedAt), top = 10;
const mean = (list: (number | undefined)[]) => { const known = list.filter((x): x is number => x != null); return known.length ? known.reduce((a, b) => a + b, 0) / known.length : NaN; };
const open = homes.filter(h => h.tenure === "rent" && h.price && !h.access.only.length && (!h.expiresAt || new Date(h.expiresAt) >= now));
/**
 * What a filter site can do with the same words. Nobody publishes windows or noise, so those words filter nothing. It
 * shows the newest first, or the cheapest first, and people who want light or calm often take a high floor instead.
 */
const byDate = (a: Home, b: Home) => (b.listedAt ?? "").localeCompare(a.listedAt ?? "") || a.id.localeCompare(b.id);
function versus(say: string, filter: (h: Home) => boolean, measures: [string, (h: Home) => number | undefined][]) {
  const brief = apply(startBrief(market), read(say, { brief: startBrief(market), market, markets, homes }).changes), decision = decide(brief, homes, market, now), literal = open.filter(filter);
  const lists: [string, Home[]][] = [["filters, newest first", [...literal].sort(byDate)], ["filters, cheapest first", [...literal].sort((a, b) => a.price! - b.price!)], ["filters, highest floor", [...literal].sort((a, b) => (b.floor ?? -9) - (a.floor ?? -9) || byDate(a, b))], ["average of all that pass", literal], ["the engine", decision.ranked.map(r => homes.find(h => h.id === r.id)!)]];
  console.log(`\n"${say}"  (${literal.length} homes pass the filters, ${decision.ranked.length} the engine's)`);
  for (const [name, list] of lists) { const some = name.startsWith("average") ? list : list.slice(0, top); console.log("  " + name.padEnd(26) + measures.map(([what, of]) => `${what} ${mean(some.map(of)).toFixed(what.includes("rent") ? 0 : 2)}`).join("   ")); }
}
const rent = (h: Home) => h.price ?? undefined, sun = (h: Home) => meanSun(h), noise = (h: Home) => h.place.noise?.level, kth = market.places.findIndex(p => p.name === "KTH") + 1, minutes = (h: Home) => { const m = h.travel?.[kth]; return m == null || m < 0 ? undefined : m; }, space = (h: Home) => h.size ?? undefined;
console.log(`\nWHAT PEOPLE GET, mean of the first ${top} homes`);
versus("big windows, under 12 000 kr", h => h.price! <= 12000, [["March sun h", sun], ["m2", space], ["rent", rent]]);
versus("quiet, 2 rooms, under 13 000 kr", h => h.price! <= 13000 && (h.rooms ?? 0) >= 2, [["noise 0-1", noise], ["m2", space], ["rent", rent]]);
versus("bright and quiet near KTH, under 14 000 kr", h => h.price! <= 14000, [["March sun h", sun], ["noise 0-1", noise], ["min to KTH", minutes], ["rent", rent]]);

/* ---------------------------------------------------------------- speed */

const brief = briefAfter("big windows, quiet, balcony, 2 rooms, within 45 min to KTH, under 13 000 kr", market), times: number[] = [], cold: number[] = [];
for (let i = 0; i < 40; i++) { const start = performance.now(); decide({ ...brief, budget: { amount: 9000 + i * 150, said: "" } }, homes, market, now); times.push(performance.now() - start); }
for (let i = 0; i < 8; i++) { const copy = [...homes], start = performance.now(); decide(brief, copy, market, now); cold.push(performance.now() - start); }
const thousand = Array.from({ length: 1000 }, (_, i) => ({ ...homes[i % homes.length], id: "x" + i })), many: number[] = [];
for (let i = 0; i < 25; i++) { const start = performance.now(); decide({ ...brief, budget: { amount: 9000 + i * 200, said: "" } }, thousand, market, now); many.push(performance.now() - start); }
const middle = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1].toFixed(1);
console.log(`\nSPEED OF decide(), median ms\n  dragging the budget, ${homes.length} homes: ${middle(times)}   1000 homes: ${middle(many)}   first look at a market: ${middle(cold)}`);
