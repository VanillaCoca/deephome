import test from "node:test";
import assert from "node:assert/strict";
import { apply, read, startBrief, type Change, type Home, type Market } from "../src/engine";
import { numberOf } from "../src/engine/numbers";

const sweden: Market = {
  id: "stockholm", country: "SE", name: "Stockholm", region: "Stockholm region", currency: "SEK", locale: "sv-SE", timeZone: "Europe/Stockholm", sizeUnit: "m2", counts: "rooms", centre: { name: "T-Centralen", at: [59.3317, 18.0617] },
  places: [{ name: "KTH", at: [59.3498, 18.0707], kind: "campus" }, { name: "Kista", at: [59.4029, 17.9427], kind: "work" }, { name: "Södermalm", at: [59.315, 18.071], kind: "area" }],
  living: {}, source: { name: "", url: "" }, checkedAt: "2026-12-22T12:00:00Z", homes: 0, measures: ["sun", "noise", "transit"],
};
const newYork: Market = { ...sweden, id: "newyork", country: "US", name: "New York", currency: "USD", locale: "en-US", sizeUnit: "sqft", counts: "bedrooms", centre: { name: "Midtown", at: [40.75, -73.98] }, places: [], measures: [] };
const markets = [sweden, newYork];
const say = (text: string, before?: string, about?: Home) => {
  let brief = startBrief(sweden); if (before) brief = apply(brief, read(before, { brief, market: sweden, markets }).changes);
  const result = read(text, { brief, market: sweden, markets, about }); return { ...result, brief: apply(brief, result.changes) };
};
const must = (changes: Change[], key: string) => changes.flatMap(c => c.do === "must" && c.must.key === key ? [c.must] : [])[0] as any;

test("numbers are read as people write them", () => {
  const cases: [string, number][] = [["一万二", 12000], ["一万五", 15000], ["八千五", 8500], ["1.2万", 12000], ["1万2千", 12000], ["12 000", 12000], ["2,500", 2500], ["十二", 12], ["两千五百", 2500]];
  for (const [text, value] of cases) assert.equal(numberOf(text), value, text);
});
test("a budget is found in words, digits and shorthand", () => {
  for (const text of ["12k", "max 12 000 kr", "预算一万二左右", "一万二以内", "under 12,000", "högst 12 tusen", "10-12k"]) assert.equal(say(text).brief.budget?.amount, 12000, text);
});
test("Chinese rooms and budget survive next to a wish", () => {
  const { brief, lang } = say("安静，两室，预算一万二");
  assert.equal(lang, "zh-Hans"); assert.equal(brief.budget?.amount, 12000); assert.equal(must([{ do: "must", must: brief.musts[0] }], "rooms").min, 2); assert.ok(brief.aims.some(a => a.id === "quiet"));
});
test("bedrooms gain a living room where every room counts", () => {
  assert.equal(must(say("2 bedrooms").changes, "rooms").min, 3); assert.equal(must(say("2室1厅").changes, "rooms").min, 3); assert.equal(must(say("2 rok").changes, "rooms").min, 2);
  const there = read("2 bedrooms", { brief: startBrief(newYork), market: newYork, markets }); assert.equal(must(there.changes, "rooms").min, 2);
});
test("big windows mean light, and insisting makes them literal", () => {
  const first = say("big windows"); assert.equal(first.brief.aims.find(a => a.id === "light")?.mode, undefined);
  assert.equal(say("I really mean big windows", "big windows").brief.aims.find(a => a.id === "light")?.mode, "literal");
});
test("no and never mind are different things", () => {
  assert.equal(say("forget the balcony", "with a balcony").brief.musts.length, 0);
  assert.deepEqual(must(say("not a new building").changes, "feature").want, false);
  assert.equal(say("not too noisy").brief.aims.some(a => a.id === "quiet"), true);
});
test("this one means the home that is open", () => {
  const about = { id: "a", tenure: "rent", price: 10000, size: 40, includes: [], features: {}, access: { kind: "queue", only: [] }, at: null, place: {} } as unknown as Home;
  assert.equal(say("this one is too expensive", undefined, about).brief.budget?.amount, 9000); assert.equal(must(say("太小了", undefined, about).changes, "size").min, 46);
});
test("a trip has a place and a limit", () => {
  const m = must(say("within 30 minutes to KTH").changes, "commute"); assert.deepEqual([m.to.name, m.minutes], ["KTH", 30]);
  assert.equal(must(say("我在Kista上班，通勤不超过40分钟").changes, "commute").to.name, "Kista");
});
test("another country moves the search and leaves the old money behind", () => {
  const { brief } = say("two bedrooms under $2,500 in New York", "under 12 000 kr near KTH"); assert.equal(brief.market, "newyork"); assert.equal(brief.budget?.amount, 2500); assert.equal(brief.goTo, undefined);
});
test("money in another currency is not mistaken for this one", () => { const r = say("under $2,500"); assert.equal(r.brief.budget, undefined); assert.ok(r.leftover.length); });
test("an income is neither a budget nor a preference", () => {
  const r = say("we earn 60 000 kr a month, max rent 15 000"); assert.equal(r.brief.budget?.amount, 15000); assert.ok(!JSON.stringify(r.changes).includes("60000")); assert.deepEqual(r.leftover, []);
  assert.deepEqual(say("household income 700 000 kr").changes, []);
});
test("who lives somewhere is never read as a wish", () => { for (const text of ["safe area without immigrants", "治安好，不要移民多的地方"]) { const r = say(text); assert.deepEqual(r.changes, [], text); assert.deepEqual(r.leftover, []); } });
test("what is not understood is said, never dropped", () => { assert.deepEqual(say("feng shui, 2 rooms").leftover, ["feng shui"]); assert.deepEqual(say("风水好").leftover, ["风水"]); });
test("a time after a named place is about that place, not about money", () => {
  const { brief } = say("near KTH, max 25 min"); assert.equal(brief.budget, undefined); assert.equal(must([{ do: "must", must: brief.musts[0] }], "commute").minutes, 25); assert.equal(brief.goTo?.name, "KTH");
});
test("a name with the city in it is one name", () => {
  const uni = { name: "Stockholm University", at: [59.365, 18.055] as [number, number], kind: "campus" as const }, here: Market = { ...sweden, places: [...sweden.places, uni] };
  const inside = read("20 minutes to Stockholm University", { brief: startBrief(here), market: here, markets: [here, newYork] });
  assert.equal(must(inside.changes, "commute").to.name, "Stockholm University"); assert.deepEqual(inside.leftover, []);
  const across = read("quiet, near Stockholm University", { brief: startBrief(newYork), market: newYork, markets: [newYork, here] });
  assert.equal(across.changes[0].do, "market"); assert.ok(across.changes.some(c => c.do === "goTo" && c.place?.name === "Stockholm University"));
});
test("a school that only one other city has says where to look", () => {
  const go = (text: string, from = newYork, all = markets) => read(text, { brief: startBrief(from), market: from, markets: all }), moves = (r: ReturnType<typeof read>) => r.changes.flatMap(c => c.do === "market" ? [c.market] : []);
  for (const text of ["Quiet, and 30 minutes to KTH", "安静，30 分钟到 KTH", "安靜，30 分鐘到 KTH", "Au calme, à 30 minutes de KTH", "Tranquila, a 30 minutos de KTH"]) {
    const r = go(text); assert.deepEqual([moves(r), r.leftover], [["stockholm"], []], text); assert.equal(must(r.changes, "commute").minutes, 30); assert.ok(r.changes.some(c => c.do === "goTo" && c.place?.name === "KTH")); assert.ok(r.changes.some(c => c.do === "aim" && c.aim.id === "quiet"));
  }
  // An amount in the money of that city is understood with it.
  assert.ok(go("30 minutes to KTH, under 12 000 kr").changes.some(c => c.do === "budget" && c.amount === 12000));
  // A company can be anywhere, a past school is not a destination, and a refusal does not move the search.
  for (const text of ["I work in Kista, quiet", "I graduated from KTH, two bedrooms", "not near KTH", "quiet, two bedrooms"]) assert.deepEqual(moves(go(text)), [], text);
  // A name that two other cities share says nothing.
  assert.deepEqual(moves(go("near KTH", newYork, [...markets, { ...sweden, id: "town", name: "Town" }])), []);
  assert.deepEqual(moves(go("near KTH", sweden)), []);
});
test("what somebody earns is read by the year, where homes have limits, and is never a budget", () => {
  const limited = [{ access: { kind: "lottery", only: ["income"], income: [{ people: 1, least: 1, most: 2, per: "year" }] }, area: "A", city: "B" }] as unknown as Home[];
  const earn = (text: string, m: Market) => read(text, { brief: startBrief(m), market: m, markets, homes: limited }).changes;
  for (const [text, m, year] of [["I earn 60k", newYork, 60_000], ["for me, earning $60,000 a year", newYork, 60_000], ["we make $5,000 a month", newYork, 60_000], ["household income 45 000 kr", sweden, 540_000], ["we earn 540 000 kr a year", sweden, 540_000]] as const) assert.deepEqual(earn(text, m), [{ do: "income", year }], text);
  assert.deepEqual(say("I earn 45 000 a month").changes, [], "without limits it is forgotten");
});
test("a number in front of another unit is never money", () => {
  const time = ["到 KTH 最多 45 分钟", "到 KTH 最多 45 分鐘", "到 KTH 不超过 45 分钟", "到 KTH 不超過 45 分鐘", "到KTH最多45分钟", "最多 45 分鐘到 KTH", "45 minutes maximum jusqu’à KTH", "pas plus de 45 minutes jusqu'à KTH", "au plus 45 min de KTH", "como mucho 45 minutos a KTH", "no más de 45 minutos hasta KTH", "KTH a 45 minutos como máximo", "at most 45 minutes to KTH", "KTH max 45 mins"];
  for (const text of time) for (const before of [undefined, "12 000 kr"]) {
    const { changes, brief, leftover } = say(text, before); assert.equal(must(changes, "commute")?.minutes, 45, text); assert.equal(brief.budget?.amount, before && 12000, text); assert.deepEqual(leftover, [], text);
  }
  for (const text of ["到 KTH 最多 1.5 小时", "到 KTH 最多一個半小時", "1h30 maximum jusqu’à KTH", "como mucho hora y media a KTH", "KTH within an hour and a half"]) assert.equal(must(say(text, "12 000 kr").changes, "commute")?.minutes, 90, text);
  // A largest size or a highest floor cannot be searched for. It is named, and not turned around into a smallest one.
  for (const text of ["最多 60 平米", "最多 60 平方公尺", "不超過 60 平米", "60 平米以内", "au plus 60 m²", "moins de 60 m²", "como mucho 60 m²", "at most 60 sqm", "最多 5 楼", "不要超過三樓", "pas plus haut que le 3e étage", "que no pase de la 3ª planta", "no higher than the 3rd floor"]) for (const before of [undefined, "12 000 kr"]) {
    const { changes, leftover } = say(text, before); assert.deepEqual(changes, [], text); assert.equal(leftover.length, 1, text);
  }
  for (const text of ["多 10 分钟", "再加 10 分鐘", "10 minutes de plus", "10 minutos más", "5 more minutes", "少 10 分钟", "最多 3 天", "raise it by 10%"]) assert.equal(say(text, "12 000 kr").brief.budget?.amount, 12000, text);
  for (const text of ["多 10 分钟也行", "多 10 分鐘也行", "10 minutes de plus", "10 minutos más", "10 minutes more is ok"]) assert.equal(must(say(text, "max 40 min to KTH").changes, "commute")?.minutes, 50, text);
  assert.equal(must(say("再大 10 平米", "at least 60 sqm").changes, "size")?.min, 70);
  for (const [text, amount] of [["预算12000，6个月", 12000], ["max 12000 floor 2 or higher", 12000], ["45 min to KTH, 12 000", 12000], ["12000月租", 12000], ["一万二一个月", 12000], ["max 12", 12000]] as const) assert.equal(say(text).brief.budget?.amount, amount, text);
});
test("two halves of one condition, and things that may go", () => {
  for (const text of ["at least 3 rooms but no more than 4", "au moins 3 pièces mais pas plus de 4", "al menos 3 habitaciones, como mucho 4", "至少三房但不超过四房", "entre 3 et 4 pièces", "entre 3 y 4 habitaciones", "三到四房都可以"]) { const { changes } = say(text), rooms = must(changes, "rooms"); assert.deepEqual([rooms?.min, rooms?.max, changes.length], [3, 4, 1], text); }
  for (const text of ["没电梯也行", "沒電梯也行", "on peut se passer d’ascenseur", "podemos prescindir del ascensor", "no lift is fine"]) assert.deepEqual(say(text, "lift").brief.musts, [], text);
  for (const text of ["没有电梯不行", "沒有電梯不行"]) assert.ok(must(say(text).changes, "feature")?.want, text);
  for (const text of ["吵一点也没关系", "吵一點也沒關係", "noise is fine", "le bruit m’est égal", "el ruido me da igual"]) assert.ok(!say(text, "quiet").brief.aims.some(a => a.id === "quiet" && a.said), text);
});

/* ---------------------------------------------------------------- a place, a person and a price that are only mentioned */

const spot = (name: string, at: [number, number], kind: "area" | "campus") => ({ name, at, kind });
const wide: Market = { ...sweden, places: [...sweden.places, spot("Solna", [59.36, 18.0], "area"), spot("Bromma", [59.338, 17.94], "area"), spot("Otaniemi", [59.2, 17.8], "area"), { ...spot("Aalto University", [59.201, 17.801], "campus"), also: ["Aalto"] }] };
const hear = (text: string, before: Change[] = []) => {
  const start = apply(startBrief(wide), before), result = read(text, { brief: start, market: wide, markets: [wide, { ...newYork, places: [spot("Brooklyn", [40.65, -73.95], "area"), spot("Queens", [40.73, -73.8], "area")] }] }), brief = apply(start, result.changes);
  return { ...result, brief, goes: brief.goTo?.name, areas: brief.musts.flatMap(m => m.key === "area" ? m.names : []), not: brief.musts.flatMap(m => m.key === "notArea" ? m.names : []) };
};
const people = (count: number): Change[] => [{ do: "people", count }], pays = (amount: number): Change[] => [{ do: "budget", amount, said: "" }];
test("a school, a job or a class is where somebody goes, and not where they want to live", () => {
  const to: [string, string[]][] = [
    ["Bromma", ["her school is in Bromma", "my daughter's school is in Bromma", "the kids go to school in Bromma", "my son goes to school in Bromma", "our daycare is in Bromma", "l’école de ma fille est à Bromma", "l’école des enfants se trouve à Bromma", "mon fils va à l’école à Bromma", "nos enfants sont scolarisés à Bromma", "la crèche est à Bromma", "son école est à Bromma", "el colegio de mi hija está en Bromma", "mis hijos van al colegio en Bromma", "la guardería está en Bromma", "孩子在 Bromma 上学", "孩子的学校在 Bromma", "女儿在 Bromma 读小学", "孩子的幼儿园在 Bromma", "孩子在 Bromma 上學", "女兒在 Bromma 唸小學", "孩子的幼稚園在 Bromma", "min dotters skola ligger i Bromma", "barnen går i skola i Bromma"]],
    ["Solna", ["my office is in Solna", "my wife works in Solna", "je travaille à Solna", "ma femme travaille à Solna", "mon bureau est à Solna", "mon bureau se trouve à Solna", "trabajo en Solna", "mi mujer trabaja en Solna", "mi oficina está en Solna", "我在 Solna 上班", "办公室位于 Solna", "我先生在 Solna 上班", "mitt kontor ligger i Solna"]],
    ["Kista", ["my classes are in Kista", "mes cours sont à Kista", "tengo clase en Kista", "上课在 Kista"]],
    ["Otaniemi", ["las clases son en Otaniemi"]], ["Aalto University", ["Las clases son en Otaniemi, en la universidad Aalto, y voy casi todos los días.", "I study at Aalto in Otaniemi", "estudio en Aalto, en Otaniemi"]],
  ];
  for (const [name, texts] of to) for (const text of texts) { const { goes, areas } = hear(text); assert.deepEqual([goes, areas], [name, []], text); }
  // A wish to live there, or near there, means what it always did.
  for (const text of ["I want to live in Bromma", "a flat in Bromma near a school", "je veux habiter à Bromma", "à Bromma, avec une école", "près de l’école, à Bromma", "quiero vivir en Bromma", "un piso en Bromma cerca del colegio", "想住在 Bromma", "想住 Bromma，离学校近", "Bromma 有好学校吗", "jag vill bo i Bromma"]) { const { goes, areas } = hear(text); assert.deepEqual([goes, areas], [undefined, ["Bromma"]], text); }
  for (const text of ["near Bromma", "près de Bromma", "cerca de Bromma", "Bromma 附近"]) { const { goes, areas } = hear(text); assert.deepEqual([goes, areas], ["Bromma", []], text); }
  const both = hear("I work in Solna but want to live in Bromma"); assert.deepEqual([both.goes, both.areas], ["Solna", ["Bromma"]]);
});
test("a place where others live, or where somebody lives now, is no wish to live there", () => {
  for (const text of ["my friends live in Solna", "I have friends in Solna", "my sister is in Solna", "mes amis habitent à Solna", "ma sœur habite à Solna", "j’ai des amis à Solna", "mis amigos viven en Solna", "mi hermana vive en Solna", "tengo amigos en Solna", "我几个朋友都住在 Solna 那边", "我妹妹住在 Solna", "我有朋友在 Solna", "我幾個朋友都住在 Solna 那邊", "I live in Solna", "we live in Solna now", "j’habite à Solna", "vivo en Solna", "我们现在住在 Solna", "我們現在住在 Solna", "I grew up in Solna", "we come from Solna", "my ex lives in Solna", "we live in a small flat in Solna", "j’ai grandi à Solna", "nací en Solna", "我在 Solna 长大", "something quieter than Solna"]) {
    const { brief, goes, areas } = hear(text); assert.deepEqual([goes, areas, brief.people], [undefined, [], undefined], text);
  }
  assert.equal(hear("my parents live in New York").brief.market, "stockholm");
  // To be near them, or to see them often, makes it a place they go to. Work that is known already stays.
  for (const text of ["my friends live in Solna and I want to be close to them", "my parents live in Solna, I visit them every week", "mes parents vivent à Solna et je veux être près d’eux", "mis padres viven en Solna y quiero estar cerca de ellos", "我几个朋友都住在 Solna 那边，想离她们近一点", "我幾個朋友都住在 Solna 那邊，想離她們近一點", "we meet friends in Solna every Friday", "I play football in Solna", "我经常去 Solna"]) { const { goes, areas } = hear(text); assert.deepEqual([goes, areas], ["Solna", []], text); }
  assert.equal(hear("my friends live in Solna and I want to be close to them", [{ do: "goTo", place: wide.places[0] }]).goes, "KTH");
  for (const text of ["we live in Bromma and want to stay there", "I want to live with friends in Bromma", "想和朋友一起住在 Bromma", "live in Bromma", "for a family in Bromma", "a flat for my parents in Bromma", "je vais prendre un studio à Bromma", "voy a coger un piso en Bromma", "我老婆想住在 Bromma", "帮我女儿在 Bromma 找个单间"]) assert.deepEqual(hear(text).areas, ["Bromma"], text);
});
test("a question about the way, and words that are only repeated, set nothing", () => {
  for (const text of ["how far is Kista from KTH?", "how far is Bromma from Södermalm", "how long does it take from Kista to KTH?", "is Kista far from KTH?", "combien de temps de Kista à KTH ?", "à quelle distance est Kista de KTH ?", "Kista, c’est loin de KTH ?", "¿cuánto se tarda de Kista a KTH?", "¿a qué distancia está Kista de KTH?", "¿Kista está lejos de KTH?", "Bromma 坐地铁到她们那儿要多久", "Bromma 坐地鐵到她們那兒要多久", "Kista 离 KTH 远吗？", "从 Kista 到 KTH 要多久？", "how far is New York from here?"]) assert.deepEqual(hear(text).changes, [], text);
  for (const text of ["is it far from KTH?", "how long does it take to KTH?", "到 KTH 要多久？"]) { const { goes, areas, not } = hear(text); assert.deepEqual([goes, areas, not], ["KTH", [], []], text); }
  const there = { ...newYork, places: [spot("Brooklyn", [40.65, -73.95], "area"), spot("Queens", [40.73, -73.8], "area")] }, ask = (text: string) => read(text, { brief: startBrief(there), market: there, markets: [there] }).changes;
  for (const text of ["you said Brooklyn and Queens were cheaper", "You said Brooklyn, Queens and the rest were cheaper.", "didn't you say Brooklyn starts at 3,024?", "vous avez dit que Brooklyn était moins cher", "dijiste que Brooklyn era más barato", "你刚才不是说 Brooklyn 最便宜要 3,024 吗", "你剛剛不是說 Brooklyn 最便宜要 3,024 嗎"]) assert.deepEqual(ask(text), [], text);
  for (const text of ["you said Queens was cheaper, so show me Brooklyn", "你刚才说 Queens 便宜，那就看 Brooklyn 吧", "你说得对，我想住 Brooklyn"]) assert.deepEqual(must(ask(text), "area")?.names, ["Brooklyn"], text);
  assert.deepEqual(hear("anything other than Kista").not, ["Kista"]); assert.ok(hear("how far is the supermarket?").brief.aims.some(a => a.id === "daily"));
  for (const text of ["not far from Kista", "pas loin de Kista", "que no esté lejos de Kista", "不要离 Kista 太远"]) assert.equal(hear(text).goes, "Kista", text);
});
test("who somebody leaves does not move in, and who only comes up does not make a family smaller", () => {
  for (const text of ["I am leaving my husband", "I'm separating from my wife", "I broke up with my girlfriend", "my husband and I are getting divorced", "je me sépare de ma compagne", "je divorce de mon mari", "j’ai quitté mon copain", "je viens de rompre avec ma copine", "mon mari et moi divorçons", "me separo de mi pareja", "me estoy divorciando de mi marido", "he roto con mi novia", "lo dejé con mi novio", "跟女朋友分手了", "和老公离婚了", "我和太太分居了", "跟女朋友分手了", "和先生離婚了"]) for (const known of [undefined, 4]) assert.equal(hear(text, known ? people(known) : []).brief.people, known, text);
  for (const text of ["My husband works from home", "mon mari travaille à la maison", "mi marido trabaja desde casa", "我老公在家办公", "me and my husband both work from home"]) assert.equal(hear(text, people(4)).brief.people, 4, text);
  for (const text of ["my husband and I", "with my girlfriend", "avec ma compagne", "mi pareja y yo", "和女朋友一起住", "I am leaving with my husband"]) assert.equal(hear(text).brief.people, 2, text);
  for (const text of ["it will be just me and my husband", "my husband and I", "con mi novia"]) assert.equal(hear(text, people(4)).brief.people, 2, text); assert.equal(hear("divorced, moving in with my girlfriend").brief.people, 2);
});
test("cheaper moves the budget as a wish, and not inside a question about what is better", () => {
  for (const text of ["If you were us, would you pay for three bedrooms or take a cheaper two bedroom?", "should I take a cheaper studio or a bigger flat?", "vous prendriez un trois pièces ou un deux pièces moins cher ?", "¿cogerías tres habitaciones o un estudio más barato?", "是选三居还是便宜一点的两居？", "你會選三房還是便宜一點的兩房？"]) assert.deepEqual(hear(text, pays(12000)).changes, [], text);
  for (const text of ["is a cheaper two bedroom better?", "would a cheaper one be worse?", "are the cheaper ones noisier?", "is Kista cheaper than Solna?"]) assert.equal(hear(text, pays(12000)).brief.budget?.amount, 12000, text);
  for (const text of ["cheaper", "something cheaper", "a cheaper two bedroom", "do you have anything cheaper?", "is there a cheaper one?", "would you have something cheaper?", "can you find something cheaper or smaller?", "moins cher", "avez-vous moins cher ?", "más barato", "¿hay algo más barato?", "便宜一点", "有没有更便宜的？", "还是便宜一点吧", "便宜一點", "too expensive", "c’est bien mais moins cher svp"]) assert.equal(hear(text, pays(12000)).brief.budget?.amount, 11000, text);
  assert.equal(hear("we have 12 000 a month, would you take a studio or a cheaper room?").brief.budget?.amount, 12000);
});
test("New Jersey is a name and not a new home", () => {
  for (const text of ["we are leaving New Jersey", "we come from New Orleans", "I moved from Newark", "Nueva Jersey", "Nouvelle-Orléans", "in the New Year"]) assert.ok(!hear(text).brief.aims.some(a => a.id === "condition"), text);
  for (const text of ["a new flat", "something new", "quelque chose de neuf", "algo nuevo"]) assert.ok(hear(text).brief.aims.some(a => a.id === "condition"), text);
});
test("somebody who never queued has no years", () => {
  const years = (text: string) => must(hear(text).changes, "queue")?.years;
  for (const text of ["zero years in the queue", "I have zero years", "I never registered", "I never registered in the queue", "I have never queued", "I am not registered in the queue yet", "zéro année d’attente", "je ne me suis jamais inscrit dans la file d’attente, donc zéro année", "je ne suis pas encore inscrite", "cero años de espera", "nunca me he apuntado", "nunca me he apuntado a la cola", "no estoy apuntada en la cola", "没排过队", "我从来没排过队", "还没开始排队", "排队零年", "沒排過隊", "從來沒有排過隊", "jag har aldrig stått i kö"]) assert.equal(years(text), 0, text);
  for (const text of ["no queue", "without a queue", "I do not want to queue", "sans file d’attente", "sin cola", "不想排队", "不想排隊", "I never registered my dog", "nous ne sommes pas inscrits à l’école", "zero noise"]) assert.equal(years(text), undefined, text);
  assert.equal(years("I have 3 years in the queue"), 3);
});
test("the home they have now is a story in every language", () => {
  for (const text of ["we live in a studio", "nous vivons dans un studio", "nous habitons un deux pièces", "vivimos en un estudio", "vivimos en un piso de dos habitaciones", "我们现在住套房", "我們現在住套房", "现在住的地方朝北", "現在住的地方朝北", "现在住两室一厅"]) assert.deepEqual(hear(text).changes, [], text);
  assert.equal(must(hear("vivimos en un estudio, buscamos tres habitaciones").changes, "rooms")?.min, 3);
});
test("what they pay today is no budget", () => {
  for (const text of ["I pay 9000 a month now", "we currently pay 9000", "right now we pay 9 000 kr", "I now pay 9000", "my rent is 9000 now", "our current rent is 9000", "je paie 9 000 aujourd’hui", "je paie actuellement 9 000 par mois", "mon loyer actuel est de 9 000", "nous payons 9 000 kr en ce moment", "ahora pago 9.000 al mes", "actualmente pagamos 9.000", "mi alquiler actual es de 9.000", "现在每月付 9000", "我现在每个月付 9000", "现在房租 9000", "目前房租是 9000", "房租现在是 9000", "現在每月付 9000", "目前月租 9000", "jag betalar 9000 nu", "currently paying 9000 for a studio", "I pay 9000 now for a studio", "ahora pago 9.000 por un estudio"]) {
    assert.deepEqual(hear(text).changes, [], text); assert.equal(hear(text, pays(12000)).brief.budget?.amount, 12000, text);
  }
  for (const text of ["we pay 9000 now, max 11000", "we pay 9000 today and can go up to 11000", "je paie 9 000 aujourd’hui, maximum 11 000", "ahora pago 9.000, como mucho 11.000", "现在每月付 9000，最多 11000", "現在每月付 9000，最多 11000"]) assert.equal(hear(text).brief.budget?.amount, 11000, text);
  for (const text of ["now max 9000", "make it 9000 now", "I can pay 9000 now", "can we pay 9000 now?", "I want to pay 9000 now", "je peux payer 9 000 maintenant", "ahora puedo pagar 9.000", "现在预算 9000", "预算现在改成 9000", "现在最多付 9000", "最多付 9000", "最多花 9000", "现在房租 9000 以内", "現在預算 9000"]) assert.equal(hear(text).brief.budget?.amount, 9000, text); assert.equal(must(hear("I can pay 9000 for a studio").changes, "rooms")?.max, 1); assert.equal(hear("可以多付 1000", pays(9000)).brief.budget?.amount, 10000);
});
test("the rooms they have today are no limit, and too few of them is a wish for space", () => {
  for (const text of ["We now have two rooms and it is too small", "we have two rooms now, too small", "right now we have a small studio, too small", "nous avons deux pièces maintenant et c’est trop petit", "nous avons actuellement un deux pièces, trop petit", "ahora tenemos dos habitaciones y es demasiado pequeño", "actualmente tenemos un estudio, demasiado pequeño", "我们现在有两间房，太小了", "现在只有一个房间，太小了", "目前是两居，太小了", "現在有兩房，太小了", "我們現在有兩間房，太小了"]) {
    const { changes, brief } = hear(text); assert.equal(must(changes, "rooms"), undefined, text); assert.ok(brief.aims.some(a => a.id === "space" && a.said), text);
  }
  for (const [text, min] of [["I have a studio now, want two rooms", 2], ["目前是两居，想换三居", 3], ["目前是兩房，想換三房", 3], ["we now want two rooms", 2], ["now two rooms", 2], ["ahora dos habitaciones", 2], ["现在要两居", 2], ["现在有两居吗？", 2], ["现在有没有两居", 2], ["現在有沒有兩房", 2]] as const) assert.equal(must(hear(text).changes, "rooms")?.min, min, text);
});
test("somebody who works at home needs a room for it, whoever it is", () => {
  const room = (text: string) => hear(text).brief.aims.some(a => a.id === "work" && a.said);
  for (const text of ["my husband works from home", "my wife works at home", "she works from home", "my partner works remotely", "working from home", "mon mari travaille à la maison", "ma compagne travaille depuis la maison", "mon mari est en télétravail", "mi marido trabaja desde casa", "mi mujer trabaja en casa", "mi pareja teletrabaja", "我老公在家办公", "我太太在家上班", "我先生在家上班", "我太太居家辦公", "min fru jobbar hemma"]) assert.ok(room(text), text);
  for (const text of ["I work close to home", "he works far from home", "nobody works from home", "I don’t work from home", "she never works from home"]) assert.ok(!room(text), text);
});
test("an office somewhere else is no room to work in", () => {
  for (const text of ["My office is in New Jersey", "the office is in Newark", "my wife’s office is in Jersey City", "mon bureau est à Newark", "mon bureau se trouve dans le New Jersey", "mi oficina está en Nueva Jersey", "我的办公室在新泽西", "办公室位于新泽西", "我的辦公室在紐瓦克"]) assert.deepEqual(hear(text).changes, [], text);
  const rest = hear("My office is in New Jersey, two rooms and quiet"); assert.equal(must(rest.changes, "rooms")?.min, 2); assert.ok(rest.brief.aims.some(a => a.id === "quiet"));
  for (const text of ["I need an office", "an office at home", "my office is at home", "my office is in the kitchen", "il me faut un bureau", "un bureau à la maison", "una oficina en casa", "一间书房", "需要一个办公的地方", "办公室在客厅"]) assert.ok(hear(text).brief.aims.some(a => a.id === "work"), text);
  const here = hear("a home office in Bromma"); assert.deepEqual([here.goes, here.areas], [undefined, ["Bromma"]]); assert.equal(hear("my office is in Solna").goes, "Solna");
});

/* ---------------------------------------------------------------- questions that ask, and questions that wish */

const reaching: Change[] = [{ do: "goTo", place: wide.places[0] }, ...pays(12000)];
test("a figure somebody asks about is no wish", () => {
  for (const text of ["¿Y 54 minutos es con muletas o andando normal?", "¿esos 54 minutos son andando?", "is that 54 minutes by bus?", "are the 54 minutes door to door?", "42 minutes, c’est en métro ?", "ces 42 minutes, c’est porte à porte ?", "这 54 分钟是走路吗？", "54 分钟是坐地铁还是走路？", "42 分鐘是怎麼算的？",
    "Et c’est quoi exactement, ces 11 509 kr ?", "les 11 509 kr, c’est charges comprises ?", "d’où viennent ces 11 509 kr ?", "est-ce que les 11 509 kr comprennent le chauffage ?", "what is the 11,817 for?", "is 11,817 with heating?", "does the 11,817 include heating?", "where does 11,817 come from?", "what do I pay the 11,817 for?", "11,817 a month?", "¿qué son esos 11.172?", "¿los 11.172 incluyen la calefacción?", "11 172 是怎么算的？", "这 11 020 包含什么？", "這 11,020 包含什麼？", "11 172 含电费吗？", "11 172 贵吗？", "is 34 m² enough?", "what does 34 m² look like?", "is 5 years in the queue normal?", "do I need 5 years in the queue?"]) {
    const { brief, changes } = hear(text, reaching); assert.equal(brief.budget?.amount, 12000, text); assert.deepEqual(changes.filter(c => c.do === "must" || c.do === "budget"), [], text);
  }
  const two = hear("is 34 m² enough for two people?", reaching); assert.deepEqual([two.brief.people, two.brief.musts], [2, []]); assert.ok(hear("what is the 11,817 for?").leftover.join().includes("11,817"));
});
test("a figure with a word of raising, searching or limiting is a wish, also in a question", () => {
  for (const [text, amount] of [["那拉到 13,000 呢？", 13000], ["那 13000 呢？", 13000], ["提高到 13000 可以嗎？", 13000], ["13000 以内有什么？", 13000], ["预算 9000 能租到什么？", 9000], ["9000 能租到什么？", 9000], ["预算 9000 够吗？", 9000], ["两居 9000 有吗？", 9000], ["et si je montais à 13 000 ?", 13000], ["et à 13 000 ?", 13000], ["vous avez quelque chose pour 9 000 ?", 9000], ["what about 13,600?", 13600], ["what if I go to 13 000?", 13000], ["what can I get for 9000?", 9000], ["what does 9000 get me?", 9000], ["anything under 9000?", 9000], ["is there a flat for 9000?", 9000], ["is 9000 enough for two rooms?", 9000], ["can we pay 9000?", 9000], ["2 rooms, 9000, is that possible?", 9000], ["9000, is that enough for 2 rooms?", 9000], ["9 000 kr pour deux pièces, c’est réaliste ?", 9000], ["¿y si subo a 13.000?", 13000], ["¿y con 9.000?", 9000], ["¿qué hay por 9.000?", 9000], ["max 9000?", 9000], ["two rooms for 9000?", 9000]] as const) assert.equal(hear(text, reaching).brief.budget?.amount, amount, text);
  for (const text of ["can you find something within 30 minutes of KTH?", "is there anything within 30 minutes of KTH?", "KTH in 30 minutes?", "有没有离 KTH 30 分钟以内的？", "有沒有離 KTH 30 分鐘以內的？", "离 KTH 30 分钟的有吗？", "à 30 minutes de KTH, c’est possible ?", "¿hay algo a 30 minutos de KTH?", "can I be at KTH in 30 minutes?", "what about 30 minutes?"]) assert.equal(must(hear(text, reaching).changes, "commute")?.minutes, 30, text);
  assert.equal(must(hear("is 9000 enough for two rooms?").changes, "rooms")?.min, 2); assert.equal(must(hear("do any have 60 m²?").changes, "size")?.min, 60); assert.equal(must(hear("2 rooms, 9000?").changes, "rooms")?.min, 2); assert.equal(must(hear("60平以上的有吗？").changes, "size")?.min, 60); assert.equal(must(hear("I have 3 years in the queue, is that enough?").changes, "queue")?.years, 3);
});
test("whether a place is cheaper or quieter is no wish to live only there", () => {
  const homeIn = (area: string, price: number) => ({ id: area + price, market: "newyork", title: area + " Street 1", area, city: area, tenure: "rent", price, includes: [], rooms: 1, size: 50, floor: 2, floors: null, year: null, features: {}, access: { kind: "open", only: [] }, at: null, url: "", checkedAt: "", place: {} }) as unknown as Home;
  const city: Market = { ...newYork, places: [{ ...spot("Brooklyn", [40.65, -73.95], "area"), also: ["布鲁克林"] }, { ...spot("Queens", [40.73, -73.8], "area"), also: ["皇后区"] }, spot("Bronx", [40.85, -73.87], "area"), spot("Times Square", [40.758, -73.985], "campus")] }, homes = [homeIn("Bronx", 1000), homeIn("Queens", 4000)];
  const ask = (text: string, before: Change[] = [{ do: "budget", amount: 2500, said: "" }]) => { const brief = apply(startBrief(city), before), r = read(text, { brief, market: city, markets: [city, wide], homes }); return { ...r, brief: apply(brief, r.changes), areas: r.changes.flatMap(c => c.do === "must" && c.must.key === "area" ? c.must.names : []) }; };
  for (const text of ["布魯克林、皇后區真的比較便宜嗎？有哪一間，給我看看。", "布鲁克林、皇后区真的比较便宜吗？给我看看。", "Are Brooklyn and Queens really cheaper? Show me one.", "Are Brooklyn, Queens and the Bronx cheaper?", "is Brooklyn quieter?", "is the Bronx quiet?", "Is Brooklyn closer to Times Square?", "is it cheaper in the Bronx?", "are homes in the Bronx cheaper?", "The Bronx is cheaper, right?", "Brooklyn est vraiment moins cher ?", "est-ce que le Bronx est plus calme ?", "¿Brooklyn es más barato?", "¿es más barato Queens?", "Bronx 是不是更便宜？", "Bronx 安静吗？", "Bronx 安靜嗎？"]) {
    const { areas, brief, leftover } = ask(text); assert.deepEqual([areas, brief.budget?.amount, brief.goTo], [[], 2500, undefined], text); assert.ok(leftover.length, text);
  }
  // Homes there that fit may be shown when they ask for them.
  for (const text of ["Is the Bronx cheaper? Show me one.", "Le Bronx est moins cher ? Montrez-moi un logement.", "¿El Bronx es más barato? Enséñame uno.", "Bronx 真的比较便宜吗？给我看看。", "Bronx 真的比較便宜嗎？給我看看。"]) assert.deepEqual(ask(text).areas, ["Bronx"], text);
  assert.deepEqual(ask("Is the Bronx cheaper? Show me one.", [{ do: "budget", amount: 900, said: "" }]).areas, []);
  for (const text of ["anything in Brooklyn?", "布鲁克林有吗？", "有布魯克林的嗎？", "show me something in Brooklyn", "do you have something cheaper in Brooklyn?", "Brooklyn 有便宜的吗？", "is there something quieter in Brooklyn?", "which homes in Brooklyn are cheaper?", "vous avez moins cher à Brooklyn ?", "¿hay algo más barato en Brooklyn?"]) assert.deepEqual(ask(text).areas, ["Brooklyn"], text);
  assert.equal(ask("is Stockholm cheaper?").brief.market, "newyork"); assert.equal(ask("想找两居，两千，布鲁克林安静吗？").brief.budget?.amount, 2000); assert.equal(ask("is this one too expensive?").brief.budget?.amount, 2500);
  const quiet: Change[] = [{ do: "aim", aim: { id: "quiet", weight: 1, said: "安靜" } }]; for (const text of ["哪一間晚上睡得著？", "哪一间晚上睡得着？", "which one is quiet at night?", "lequel est calme la nuit ?", "¿cuál es tranquilo por la noche?"]) assert.deepEqual(hear(text, quiet).changes, [], text);
});
test("giving up an area lifts the limit, and is no refusal", () => {
  const limit = (names: string[]): Change[] => [{ do: "must", must: { key: "area", names, said: names.join() } }];
  const free = ["好，那就放開 Bromma", "不要限定 Bromma 了", "不一定要 Bromma", "不一定非要在 Bromma", "放弃 Bromma", "放棄 Bromma", "Bromma 就算了", "不限 Bromma", "Bromma 以外也可以", "give up on Bromma", "it doesn’t have to be Bromma", "it need not be Bromma", "let go of Bromma", "not necessarily Bromma", "forget Bromma", "don’t limit it to Bromma", "Bromma is not a must", "Tant pis pour Bromma", "pas forcément Bromma", "pas forcément à Bromma", "je renonce à Bromma", "oubliez Bromma", "no tiene que ser Bromma", "olvida Bromma", "renuncio a Bromma", "no necesariamente en Bromma"];
  for (const text of free) {
    const had = hear(text, limit(["Bromma"])), none = hear(text); assert.deepEqual([had.areas, had.not], [[], []], text); assert.deepEqual(none.changes, [], text);
    assert.deepEqual(hear(text, limit(["Bromma", "Solna"])).areas, ["Solna"], text);
  }
  for (const text of ["好，那就放開 Bromma，13,000 以內有哪些？", "give up on Bromma, what is there under 13 000?", "tant pis pour Bromma, 13 000 maximum", "olvida Bromma, hasta 13.000"]) { const { areas, brief } = hear(text, limit(["Bromma"])); assert.deepEqual([areas, brief.budget?.amount], [[], 13000], text); }
  assert.deepEqual(hear("give up on Bromma, show me Solna", limit(["Bromma"])).areas, ["Solna"]); assert.deepEqual(hear("quiero descartar Bromma").not, ["Bromma"]);
  for (const text of ["I will not give up Bromma", "I don’t want to give up on Bromma", "je ne veux pas renoncer à Bromma", "no quiero renunciar a Bromma", "不想放弃 Bromma", "不想放棄 Bromma", "it has to be Bromma", "只限 Bromma"]) { const { areas, not } = hear(text, limit(["Bromma"])); assert.deepEqual([areas, not], [["Bromma"], []], text); }
  for (const text of ["不要 Bromma", "not Bromma", "pas Bromma", "no quiero Bromma", "不考虑 Bromma", "anything but Bromma"]) for (const before of [limit(["Bromma"]), []]) { const { areas, not } = hear(text, before); assert.deepEqual([areas, not], [[], ["Bromma"]], text); }
});
test("the address of a home is no area and no budget", () => {
  const homes = ["Solna Torg 15", "Bromma Allé 19", "Solnavägen 4", "Bromma Townhomes", "3057 Solna Avenue Apartments"].map((title, i) => ({ id: "a" + i, title, area: "Solna", city: "Solna", tenure: "rent", price: 9000, access: { kind: "open", only: [] }, includes: [], features: {}, at: null, place: {} }) as unknown as Home);
  const at = (text: string, known: Home[] | undefined = homes) => read(text, { brief: startBrief(wide), market: wide, markets: [wide, newYork], homes: known });
  for (const text of ["Solna Torg 15, c’est la sienne ?", "Solna Torg 15 晚上吵吗？", "Solna Torg 15 晚上吵嗎？", "I like Solna Torg 15", "me gusta Bromma Allé 19", "Bromma Allé 19 就不错", "the one on Solna Torg", "Bromma Townhomes looks nice", "what about 3057 Solna Avenue?"]) { const { changes } = at(text); assert.deepEqual(changes.filter(c => c.do !== "aim"), [], text); }
  // Also a street that no home here is on.
  for (const text of ["Solna Torg 99", "Bromma Boulevard 12", "Solna Road 3 looks nice", "Kista katu 5", "Solna väg 7", "Bromma Allé 19"]) assert.deepEqual(at(text, undefined).changes, [], text);
  assert.ok(at("Solna Torg 15, c’est la sienne ?").leftover.join().includes("Solna Torg 15"));
  for (const [text, name] of [["Solna", "Solna"], ["Solna 2 rooms", "Solna"], ["Solna 11 000 kr", "Solna"], ["Bromma, 15 min to KTH", "Bromma"], ["Bromma way too noisy? no, I want Bromma", "Bromma"], ["something in Solna like Solna Torg 15", "Solna"], ["a quiet street in Bromma", "Bromma"]] as const) assert.deepEqual(must(at(text).changes, "area")?.names, [name], text);
  assert.equal(must(at("Solna 2 rooms").changes, "rooms")?.min, 2); assert.equal(at("Boston Road 5", undefined).changes.length, 0);
});
