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
