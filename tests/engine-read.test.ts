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
  const { brief, language } = say("安静，两室，预算一万二");
  assert.equal(language, "zh"); assert.equal(brief.budget?.amount, 12000); assert.equal(must([{ do: "must", must: brief.musts[0] }], "rooms").min, 2); assert.ok(brief.aims.some(a => a.id === "quiet"));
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
test("what somebody earns is read by the year, where homes have limits, and is never a budget", () => {
  const limited = [{ access: { kind: "lottery", only: ["income"], income: [{ people: 1, least: 1, most: 2, per: "year" }] }, area: "A", city: "B" }] as unknown as Home[];
  const earn = (text: string, m: Market) => read(text, { brief: startBrief(m), market: m, markets, homes: limited }).changes;
  for (const [text, m, year] of [["I earn 60k", newYork, 60_000], ["for me, earning $60,000 a year", newYork, 60_000], ["we make $5,000 a month", newYork, 60_000], ["household income 45 000 kr", sweden, 540_000], ["we earn 540 000 kr a year", sweden, 540_000]] as const) assert.deepEqual(earn(text, m), [{ do: "income", year }], text);
  assert.deepEqual(say("I earn 45 000 a month").changes, [], "without limits it is forgotten");
});
