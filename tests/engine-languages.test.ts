import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { accessLabel, againstLabel, apply, chips, compare, decide, givenOut, homeFacts, knowledge, marketName, mustLabel, read, regionName, sideName, speak, startBrief, type Brief, type Decision, type Feature, type Home, type Market, type Must } from "../src/engine";
import { isUnfair, refusal, statesIncome } from "../src/engine/fair";
import { languageOf } from "../src/engine/language";
import { count, langs, type Lang } from "../src/i18n";
import { scriptOf, toSimplified } from "../src/i18n/chinese";
import { counted, typeset } from "../src/i18n/say";

const json = (name: string) => JSON.parse(readFileSync(`public/markets/${name}.json`, "utf8")), index = json("index") as Market[];
const files = index.map(({ id }) => {
  const { market, homes } = json(id) as { market: Market; homes: Home[] };
  if (existsSync(`public/markets/${id}-addresses.json`)) { const travel = json(`${id}-addresses`); for (const home of homes) if (home.at) home.travel = travel.at[home.at.map(n => n.toFixed(5)).join()]?.minutes; }
  return { market, homes, now: new Date(market.checkedAt) };
});
const stockholm = files.find(f => f.market.id === "stockholm")!, here = { market: stockholm.market, markets: index, homes: stockholm.homes };

/* ---------------------------------------------------------------- every text of a decision */

/** Searches that make the engine say as many different things as it can. Money is a share of the usual rent there. */
const searches: [words: string, budget?: number][] = [
  ["big windows, quiet, 2 rooms", 1], ["newly built, balcony, lift, 3 rooms, fifth floor or higher", 1.2], ["high floor, bright in the morning, near water, near a gym", .9], ["with a baby and a dog, near a park, good schools", 1.1],
  ["home office, storage, no stairs, renovated, soon, cheap"], ["spacious, evening sun", .8], ["winter sun, view, at least 60 m2", .7], ["dishwasher, washing machine, parking, furnished, air conditioning, wheelchair accessible", 1.5], ["student, short term, retired, 30 min to the centre", 1],
  ["1 room, not a new building, no pets, not on the ground floor", .6], ["2 to 3 rooms, at least 45 m2, balcony", .5], ["at least 300 m2"], ["for 2 people, groceries nearby", 1], ["to buy"], [""],
];
function briefsOf({ market, homes }: typeof files[number]): Brief[] {
  const rents = homes.filter(h => h.price).map(h => h.price!).sort((a, b) => a - b), usual = rents[rents.length >> 1], place = market.places[0];
  const read_ = (words: string) => apply(startBrief(market), read(words, { brief: startBrief(market), market, markets: index, homes }).changes);
  return [
    ...searches.map(([words, share]) => share ? apply(read_(words), [{ do: "budget", amount: usual * share, said: "" }]) : read_(words)),
    apply(startBrief(market), [{ do: "must", must: { key: "area", names: [...new Set(homes.map(h => h.area))].filter(Boolean).slice(0, 2), said: "" } }, { do: "budget", amount: usual, said: "" }]),
    apply(startBrief(market), [{ do: "goTo", place }, { do: "must", must: { key: "commute", to: place, minutes: 12, said: "" } }, { do: "people", count: 3 }, { do: "income", year: usual * 40 }]),
  ];
}
const wording = new Set(["label", "fact", "ask", "why", "gives", "costs", "misses", "what", "from", "to", "says", "said"]);
/** Every text of a decision with the way to it. The brief is the person's own. */
function textsOf(value: unknown, path = "", key = ""): [path: string, text: string][] {
  if (typeof value === "string") return wording.has(key) ? [[path, value]] : [];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, v]) => k === "brief" || k === "place" || (k === "to" && typeof v !== "string") ? [] : textsOf(v, `${path}.${k}`, Array.isArray(value) ? key : k));
}
/** Streets, places, publishers and stops keep the name they have, so they say nothing about a language. */
function namesIn({ market, homes }: typeof files[number]) {
  const near = homes.flatMap(h => Object.values(h.place)).flatMap(v => v && typeof v === "object" ? [(v as { name?: string }).name, (v as { road?: { name: string } }).road?.name] : []);
  const names = new Set([market.name, market.centre.name, market.source.name, ...market.places.flatMap(p => [p.name, ...p.also ?? []]), ...homes.flatMap(h => [h.title, h.area, h.city]), ...near].filter((n): n is string => Boolean(n) && n !== "Sea"));
  return [...names, ...langs.map(lang => marketName(market, lang))].sort((a, b) => b.length - a.length);
}
const without = (text: string, names: string[]) => names.reduce((left, name) => left.includes(name) ? left.replaceAll(name, " ") : left, text);
const wordsIn = (text: string) => text.toLowerCase().match(/\p{L}{2,}/gu) ?? [];
/** Words that French or Spanish really shares with English. */
const shared = new Set("min km kr point points minutes budget parking studio distance plan as has me no son sin on or an seniors table face internet sea".split(" "));

const decisions = files.map(file => ({ file, names: namesIn(file), briefs: briefsOf(file).map(brief => ({ brief, by: Object.fromEntries(langs.map(lang => [lang, decide(brief, file.homes, file.market, file.now, lang)])) as Record<Lang, Decision> })) }));

test("every text of every decision is there, in its own language", () => {
  const wrong = new Set<string>(), say = (lang: Lang, market: string, path: string, text: string, what: string) => wrong.add(`${lang} ${market} ${path.replace(/\.\d+/g, "")}: ${what} in "${text}"`);
  for (const { file: { market, homes, now }, names, briefs } of decisions) {
    const also = (lang: Lang, brief: Brief): [string, string][] => [
      ...chips(brief, market, lang).map(c => ["chip", c.label] as [string, string]), ["region", regionName(market, lang)], ["city", marketName(market, lang)],
      ...homes.slice(0, 12).flatMap(h => [...homeFacts(h, market, lang), ...givenOut(h, market, lang, now.getTime()), accessLabel(h, lang), againstLabel(-900, 9000, market, lang)!, sideName([0, 225], lang)].map(t => ["home", t] as [string, string])),
    ];
    const english = new Set([...new Set(briefs.flatMap(({ brief, by }) => [...textsOf(by.en), ...also("en", brief)]).map(([, text]) => text))].flatMap(text => wordsIn(without(text, names))));
    const seen = new Set<string>();
    for (const { brief, by } of briefs) for (const lang of langs) for (const [path, text] of [...textsOf(by[lang]), ...also(lang, brief)]) {
      if (seen.has(lang + text) || (!text && path.endsWith(".said"))) continue; seen.add(lang + text); // a change made by a control was never said
      if (!text.trim() || /undefined|NaN|null|\[object|Infinity/.test(text)) { say(lang, market.id, path, text, "nothing or a mistake"); continue; }
      const bare = without(text, names);
      if (lang === "zh-Hans" || lang === "zh-Hant") {
        const latin = bare.match(/[A-Za-z]{2,}/g)?.filter(w => !["kr", "min", "km"].includes(w)); if (latin?.length) say(lang, market.id, path, text, latin.join(" "));
        const other = [...bare].filter(c => lang === "zh-Hans" ? toSimplified(c) !== c : scriptOf(c) === "zh-Hans"); if (other.length) say(lang, market.id, path, text, `the other script, ${other.join("")},`);
        if (/[,;:?!](?!\d)/.test(bare)) say(lang, market.id, path, text, "a Latin mark");
      } else if (lang !== "en") {
        const words = wordsIn(bare).filter(w => english.has(w) && !shared.has(w)); if (words.length) say(lang, market.id, path, text, words.join(" "));
        if (lang === "fr" && (/'/.test(bare) || /[^\u00a0\u202f\s][?;!»]|[^\u00a0\u202f]:(?!\/)/.test(bare))) say(lang, market.id, path, text, "a straight apostrophe or a missing hard space");
        if (lang === "es" && (text.match(/\?/g)?.length ?? 0) !== (text.match(/¿/g)?.length ?? 0)) say(lang, market.id, path, text, "half a question mark");
      }
      if (/[—!]/.test(bare)) say(lang, market.id, path, text, "a dash or a shout");
    }
  }
  assert.deepEqual([...wrong].slice(0, 40), []);
});
/** What a typesetter would still have to correct: straight quotes and apostrophes, and a unit that can fall to the next line. */
const unset = /(\p{L})'(?=\p{L})|"|\d (?=(?:h|m|km|min|m²|sq ft)(?![\p{L}²])|小[时時]|分[钟鐘]|公里|公尺|米|平方)/u;
test("quotes, apostrophes and units are set in every language", () => {
  const wrong = new Set<string>(), check = (lang: Lang, texts: string[], names: string[] = []) => { for (const text of texts) if (unset.test(text) && unset.test(without(text, names))) wrong.add(`${lang}: ${text}`); };
  for (const { file: { market, homes, now }, names, briefs } of decisions) for (const [i, { brief, by }] of briefs.entries()) for (const lang of langs) {
    const before = briefs[(i + 1) % briefs.length].by[lang], changes = [...brief.musts.map(must => ({ do: "must" as const, must })), ...brief.aims.filter(a => a.said).map(aim => ({ do: "aim" as const, aim }))];
    const reply = speak({ said: "x", lang, changes, before, after: by[lang], market, homes, leftover: ["l'école", "45 min"] });
    check(lang, [...textsOf(by[lang]).filter(([path]) => !path.endsWith(".said")).map(([, text]) => text), ...chips(brief, market, lang).map(c => c.label), ...homes.slice(0, 40).flatMap(h => [...homeFacts(h, market, lang), ...givenOut(h, market, lang, now.getTime()), accessLabel(h, lang)]), compare(before, by[lang], lang).line, reply.text, ...reply.offers.map(o => o.label)], names);
  }
  // Words that somebody typed are set too when they are quoted back.
  for (const said of ["l'appartement calme, 60 m² et 45 min jusqu'à KTH", "I'd like \"big windows\", 45 min to KTH", "luz, 60 m² y 45 min a KTH", "到 KTH 45 分钟，亮一点", "到 KTH 45 分鐘，亮一點"]) for (const lang of langs) check(lang, read(said, { ...here, brief: startBrief(here.market), lang }).steps);
  assert.deepEqual([...wrong].slice(0, 30), []);
  assert.equal(typeset("it's \"calm\", 45 min", "en"), "it’s “calm”, 45\u00a0min"); assert.equal(typeset("l'eau, \"calme\" : 60 m2", "fr"), "l’eau, «\u00a0calme\u00a0»\u00a0: 60\u00a0m²"); assert.equal(typeset("\"安靜\"，45 分鐘", "zh-Hant"), "「安靜」，45\u00a0分鐘");
});
test("a decision has the same homes, order and numbers in every language", () => {
  const bones = (d: Decision) => JSON.stringify(d, (key, value) => typeof value === "string" && wording.has(key) ? undefined : (key === "gives" || key === "costs") ? value.length : value);
  for (const { file, briefs } of decisions) for (const { by } of briefs) for (const lang of langs) assert.equal(bones(by[lang]), bones(by.en), `${file.market.id} ${lang}`);
});
test("a reply takes nothing from the language of the page", () => {
  const seen = new Set<string>();
  for (const { file: { market, homes }, briefs } of decisions) for (const [i, { brief, by }] of briefs.entries()) {
    const first = briefs[(i + 1) % briefs.length].by, changes = [...brief.musts.map(must => ({ do: "must" as const, must })), ...brief.aims.filter(a => a.said).map(aim => ({ do: "aim" as const, aim })), ...(brief.budget ? [{ do: "budget" as const, amount: brief.budget.amount, said: "" }] : [])];
    const reply = (lang: Lang, page: Lang) => { const { text, offers } = speak({ said: "x", lang, changes, before: first[page], after: by[page], market, homes }); return { text, offers: offers.map(o => o.label) }; };
    for (const lang of langs) { const own = reply(lang, lang); assert.deepEqual(reply(lang, lang === "en" ? "fr" : "en"), own, `${market.id} ${lang}`); assert.ok(!/undefined|NaN/.test(JSON.stringify(own)), own.text); assert.ok(own.offers.every(Boolean)); seen.add(own.text); }
  }
  assert.ok(seen.size > 150, `only ${seen.size} different replies`);
});
test("the line above the list is in the language that was asked for", () => {
  const { briefs } = decisions[0], line = (lang: Lang) => compare(briefs[0].by[lang], briefs[5].by[lang], lang).line;
  assert.match(line("fr"), /^\d+ (?:nouveaux?|en moins)/); assert.match(line("es"), /^\d+ (?:nuevas?|fuera)/); assert.match(line("zh-Hans"), /^(?:新增|减少) \d+ 套/); assert.match(line("zh-Hant"), /^(?:新增|減少) \d+ 間/);
});

/* ---------------------------------------------------------------- the language of a sentence */

test("a sentence is answered in its own language, and a bare list does not change it", () => {
  const cases: [string, Lang, Lang][] = [
    ["2 rooms, 12 000 kr", "fr", "fr"], ["2 rooms, 12 000 kr", "zh-Hant", "zh-Hant"], ["KTH, 12k", "es", "es"], ["2 pièces, 12 000 kr", "en", "en"], ["big windows, under 12 000 kr", "fr", "en"], ["grandes fenêtres, moins de 12 000 kr", "en", "fr"], ["ventanas grandes, menos de 12.000", "zh-Hans", "es"],
    ["大窗戶", "en", "zh-Hant"], ["大窗户", "zh-Hant", "zh-Hans"], ["不要太暗", "zh-Hant", "zh-Hant"], ["不要太暗", "en", "zh-Hans"], ["ljus tvåa med balkong, högst 12 000", "es", "es"], ["ljus tvåa med balkong, högst 12 000", "en", "en"],
  ];
  for (const [text, page, lang] of cases) { assert.equal(languageOf(text, page).lang, lang, text); assert.equal(read(text, { ...here, brief: startBrief(here.market), lang: page }).lang, lang, text); }
});
test("steps and words left over come back as they were typed, in the language of the answer", () => {
  const heard = (text: string) => read(text, { ...here, brief: startBrief(here.market) }), all = [heard("De grandes fenêtres, feng shui"), heard("Ventanas grandes, feng shui"), heard("大窗戶，風水好")];
  assert.deepEqual(all.map(h => h.leftover), [["feng shui"], ["feng shui"], ["風水"]]); assert.deepEqual(all.map(h => h.changes.flatMap(c => c.do === "aim" ? [c.aim.said] : [])), [["De grandes fenêtres"], ["Ventanas grandes"], ["大窗戶"]]);
  assert.match(all[0].steps[0], /^«\u00a0De grandes fenêtres\u00a0»\u00a0: je mesure les heures de soleil/); assert.match(all[1].steps[0], /^«Ventanas grandes»: mido las horas de sol/); assert.match(all[2].steps[0], /^把「大窗戶」換成能衡量的/);
});
test("a label the engine prints is a sentence the reader understands", () => {
  const [kth] = here.market.places.filter(p => p.name === "KTH"), musts: Must[] = [
    { key: "rooms", min: 2, said: "" }, { key: "rooms", min: 2, max: 3, said: "" }, { key: "rooms", max: 2, said: "" }, { key: "size", min: 45, said: "" }, { key: "floor", min: 1, said: "" }, { key: "floor", min: 3, said: "" }, { key: "commute", to: kth, minutes: 30, said: "" },
    ...(["balcony", "lift", "newBuild", "pets", "laundry", "dishwasher", "parking", "furnished", "airConditioning"] as Feature[]).map((feature): Must => ({ key: "feature", feature, want: true, said: "" })),
    ...(["newBuild", "pets", "furnished"] as Feature[]).map((feature): Must => ({ key: "feature", feature, want: false, said: "" })),
  ];
  const misread: string[] = [];
  for (const lang of langs) for (const must of musts) {
    if (must.key === "floor" && must.min > 1 && lang.startsWith("zh")) continue; // it counts from the street, and people count from the ground floor
    const label = mustLabel(must, here.market, lang), got = read(label, { ...here, brief: startBrief(here.market), lang }).changes.flatMap(c => c.do === "must" ? [{ ...c.must, said: "" }] : []);
    if (JSON.stringify(got) !== JSON.stringify([must])) misread.push(`${lang}: ${label} as ${JSON.stringify(got)}`);
  }
  assert.deepEqual(misread, []);
});

/* ---------------------------------------------------------------- fairness, income, helpers */

test("who lives somewhere is refused in every language, calmly", () => {
  const asked: Record<Lang, string[]> = {
    en: ["safe area without immigrants", "a white neighbourhood", "low crime"], "zh-Hans": ["治安好的区", "不要移民多的地方", "邻居素质高"], "zh-Hant": ["治安好的地方", "不要外國人", "出入單純，鄰居素質好"],
    fr: ["un quartier sûr, sans immigrés", "pas trop d’étrangers", "des voisins aisés", "un secteur bien fréquenté", "peu de criminalité"], es: ["un barrio seguro", "sin inmigrantes", "vecinos españoles", "poca delincuencia", "donde no haya gitanos"],
  };
  for (const lang of langs) for (const said of asked[lang]) {
    assert.ok(isUnfair(said), said); const brief = startBrief(here.market), heard = read(said, { ...here, brief, lang }); assert.deepEqual([heard.changes, heard.leftover], [[], []], said);
    const after = decide(brief, stockholm.homes, stockholm.market, stockholm.now, lang); assert.equal(speak({ said, lang: heard.lang, changes: [], after, market: stockholm.market, homes: stockholm.homes }).text, refusal[heard.lang]);
  }
  for (const fine of ["un quartier calme sur Södermalm", "murs blancs", "je suis immigré et je cherche un studio", "soy extranjero y busco piso", "paredes blancas", "我是外國人，想租房", "de bonnes écoles"]) assert.ok(!isUnfair(fine), fine);
});
test("a wish about who lives there is refused however softly it is put, and a neutral sentence is not", () => {
  const unfair = [
    "without too many immigrants", "Honestly I would also like a building without too many immigrants, so she feels at home.", "not too many immigrants", "not so many foreigners", "fewer foreigners", "less immigrants", "hardly any immigrants", "not full of immigrants", "too many foreigners there", "no Chinese please", "mostly white neighbours", "mostly Chinese neighbours", "neighbours who are mostly white", "where most people are white",
    "最好附近别有太多移民", "不要太多外国人", "移民少一点的地方", "外国人不要太多", "附近最好没什么外国人", "移民太多的地方不要", "邻居大多是白人", "以华人为主的社区", "邻居最好都是本地人", "最好附近別有太多移民", "不要太多外國人", "移民少一點的地方", "鄰居最好都是本地人", "以白人為主的社區",
    "sans trop d’immigrés", "pas beaucoup d’étrangers", "moins d’étrangers", "voisins majoritairement blancs", "des voisins surtout français", "un quartier majoritairement chinois", "sin demasiados inmigrantes", "menos extranjeros", "vecinos mayoritariamente blancos", "vecinos sobre todo españoles", "un barrio mayoritariamente blanco", "que no esté lleno de extranjeros",
  ], neutral = [
    "I am an immigrant myself", "I moved here as a foreigner", "near the Chinese supermarket", "can foreigners apply?", "no white walls", "few white tiles", "a mostly white kitchen", "only Chinese food nearby", "mostly quiet neighbours", "without immigration papers", "I speak only Chinese", "a white area rug", "no Indian restaurant below",
    "我是外国人", "我是移民，想租房", "靠近中国超市", "外国人能申请吗", "外国人多久能拿到合同", "我没有移民身份", "离移民局近", "人少一点的地方", "邻居少一点", "我是外國人", "靠近中國超市", "外國人多久能拿到合約", "離移民局近",
    "je suis étrangère", "près du supermarché chinois", "près du quartier chinois", "en tant qu’étranger, puis-je postuler ?", "une cuisine surtout blanche", "soy inmigrante", "cerca del supermercado chino", "como extranjero, ¿puedo solicitar?", "vecinos tranquilos",
  ];
  assert.deepEqual([unfair.filter(text => !isUnfair(text)), neutral.filter(isUnfair)], [[], []]);
});
test("what somebody earns is recognised in every language, so it can stay on the page", () => {
  for (const said of ["je gagne 45 000 kr par mois", "notre revenu est de 600 000 par an", "salaire 40k", "gano 45.000 coronas al mes", "ganamos sesenta mil dólares al año", "mi sueldo: 3.200 €", "我年薪六十萬", "月薪 45000", "I earn 60k"]) {
    assert.ok(statesIncome(said), said); assert.ok(!read(said, { ...here, brief: startBrief(here.market) }).changes.some(c => c.do === "budget"), said);
  }
  for (const said of ["loyer 12 000", "alquiler de 9.000", "房租 9000", "logement pour bas revenus, 9 000 max"]) assert.ok(!statesIncome(said), said);
  const newYork = files.find(f => f.market.id === "newyork")!, earned = (text: string) => read(text, { market: newYork.market, markets: index, homes: newYork.homes, brief: startBrief(newYork.market) }).changes.flatMap(c => c.do === "income" ? [c.year] : []);
  assert.deepEqual([earned("nous gagnons 5 000 $ par mois"), earned("ganamos 60.000 dólares al año"), earned("我們年收入 6 萬美元")], [[60_000], [60_000], [60_000]]);
});
test("names of cities and regions", () => {
  const of = (id: string, lang: Lang) => { const { market } = files.find(f => f.market.id === id)!; return [marketName(market, lang), regionName(market, lang)]; };
  assert.deepEqual(langs.map(lang => of("stockholm", lang)), [["Stockholm", "Stockholm region"], ["斯德哥尔摩", "斯德哥尔摩地区"], ["斯德哥爾摩", "斯德哥爾摩地區"], ["Stockholm", "Région de Stockholm"], ["Estocolmo", "Región de Estocolmo"]]);
  assert.deepEqual(langs.map(lang => of("newyork", lang)), [["New York City", "New York City"], ["纽约", "纽约市"], ["紐約", "紐約市"], ["New York", "New York"], ["Nueva York", "Nueva York"]]);
  assert.deepEqual([of("gothenburg", "es")[0], of("uppsala", "fr")[1], of("edmonton", "zh-Hant")[0]], ["Gotemburgo", "Région d’Uppsala", "艾德蒙頓"]);
});
test("every aim is named and explained in five languages, and counting agrees with the shared rule", () => {
  for (const row of Object.values(knowledge)) for (const text of [row.name, row.decides, row.overlooked, ...Object.values(row.modes ?? {})]) for (const lang of langs) assert.ok(text[lang]?.trim(), `${row.id} ${lang}`);
  for (const lang of langs) for (const n of [0, 1, 1.5, 2, 1234, 12345]) assert.equal(counted(lang, n, "one", "many"), count(lang, n, "one", "many"));
});
