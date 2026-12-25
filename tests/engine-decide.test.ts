import test from "node:test";
import assert from "node:assert/strict";
import { apply, chips, compare, decide, read, speak, startBrief, type Brief, type Change, type Home, type Market, type Measures } from "../src/engine";

const market: Market = {
  id: "town", country: "SE", name: "Town", region: "Town", currency: "SEK", locale: "sv-SE", timeZone: "Europe/Stockholm", sizeUnit: "m2", counts: "rooms", centre: { name: "Centre", at: [59.33, 18.06] },
  places: [{ name: "KTH", at: [59.35, 18.07], kind: "campus" }], living: {}, source: { name: "", url: "" }, checkedAt: "2026-12-22T12:00:00Z", homes: 0, measures: ["sun", "sky", "noise", "transit", "park"],
};
const now = new Date("2026-12-22T12:00:00Z");
const sun = (...march: number[]): Measures["sun"] => ({ assumed: false, sides: march.map((h, i) => ({ azimuth: 180 * i, december: h / 3, march: h, june: h * 1.5, morning: h / 3, evening: h / 3 })) });
let count = 0;
const home = (more: Partial<Home> = {}): Home => ({
  id: "h" + ++count, market: "town", title: "Street " + count, area: "North", city: "Town", tenure: "rent", price: 10000, includes: ["heat", "water"], rooms: 2, size: 50, floor: 2, floors: 5, year: 1970, features: {}, access: { kind: "queue", only: [] },
  at: [59.33 + count / 1e4, 18.06], url: "", checkedAt: "2026-12-22T12:00:00Z", place: {}, travel: [20, 30], ...more,
});
const brief = (text = "", m = market): Brief => { const b = startBrief(m); return text ? apply(b, read(text, { brief: b, market: m, markets: [m] }).changes) : b; };
const talk = (text: string, homes: Home[], before?: Brief, m = market) => {
  const start = before ?? startBrief(m), r = read(text, { brief: start, market: m, markets: [m], homes }), after = decide(apply(start, r.changes), homes, m, now);
  return { ...speak({ said: text, lang: r.lang, changes: r.changes, before: before && decide(before, homes, m, now), after, market: m, homes, leftover: r.leftover }), after };
};

test("sun at the window beats a high floor that faces a wall", () => {
  const dark = home({ floor: 9, place: { sun: sun(.2, 0) } }), bright = home({ floor: 1, place: { sun: sun(6, 4) } }), d = decide(brief("big windows"), [dark, bright], market, now);
  assert.equal(d.ranked[0].id, bright.id); assert.match(d.ranked[0].reasons[0].fact, /5\u00a0h of sun in March on average, 6\u00a0h on the north side/); assert.match(d.ranked[0].reasons[0].ask!, /Which way/);
});
test("an unknown measure is neutral and says so", () => {
  const unknown = home(), good = home({ place: { noise: { level: .1 } } }), bad = home({ place: { noise: { level: .9 } } }), d = decide(brief("quiet"), [bad, unknown, good], market, now);
  assert.deepEqual(d.ranked.map(r => r.id), [good.id, unknown.id, bad.id]); assert.equal(d.ranked[1].reasons.find(r => r.aim === "quiet")!.basis, "unknown");
});
test("without sun or sky a street level home is never a perfect one for light", () => {
  const d = decide(apply(brief(), [{ do: "dropAim", id: "space" }, { do: "dropAim", id: "commute" }, { do: "aim", aim: { id: "light", weight: 1, said: "bright" } }]), [home({ floor: 0 }), home({ floor: 12 })], market, now);
  assert.ok(d.ranked[0].fit <= 65 && d.ranked[1].fit < 45);
});
test("the budget is held against everything a month costs", () => {
  const m = { ...market, living: { electricityPerM2: { amount: 6, source: "" }, transitPass: { amount: 1000, source: "" } } }, far = home({ price: 11800, at: [59.5, 18.06] }), d = decide(brief("under 12 000 kr", m), [far, home({ price: 9000 })], m, now);
  assert.equal(d.ranked.length, 1); assert.ok(d.ranked[0].cost.parts.filter(p => p.label !== "Rent").every(p => p.estimate)); assert.equal(d.ranked[0].cost.total, 9300);
});
test("every condition knows how many homes it hides, and a must what it costs", () => {
  const homes = [...Array.from({ length: 5 }, () => home({ features: { balcony: true }, price: 11000 })), ...Array.from({ length: 4 }, () => home({ price: 9000 }))];
  const d = decide(brief("balcony, under 12 000 kr"), homes, market, now), f = d.filters.find(x => x.id === "must:feature:balcony")!;
  assert.equal(f.rulesOut, 4); assert.equal(f.saves, 2000); assert.deepEqual(d.funnel.map(x => x.left), [9, 5, 5]); assert.ok(d.filters.filter(x => x.kind !== "must").every(x => x.saves == null));
});
test("reserved homes are hidden, counted, and shown to those who belong", () => {
  const homes = [home(), home({ access: { kind: "queue", only: ["students"] } })], d = decide(brief(), homes, market, now);
  assert.equal(d.ranked.length, 1); assert.deepEqual([d.filters.find(f => f.kind === "scope")!.label, d.filters.find(f => f.kind === "scope")!.rulesOut], ["Homes only for students", 1]);
  assert.equal(decide(brief("I'm a student"), homes, market, now).ranked.length, 2);
});
test("homes past their last day are not offered", () => assert.equal(decide(brief(), [home({ expiresAt: "2026-12-20T00:00:00Z" }), home()], market, now).ranked.length, 1));
test("best, value and stretch are honest", () => {
  const homes = [home({ price: 6000, size: 20 }), home({ price: 7000, size: 48 }), home({ price: 11500, size: 52 }), home({ price: 13000, size: 95 })], d = decide(brief("spacious, under 12 000 kr"), homes, market, now);
  assert.deepEqual(d.picks.map(p => [p.kind, p.id]), [["best", homes[2].id], ["value", homes[1].id], ["stretch", homes[3].id]]); assert.ok(d.ranked.find(r => r.id === homes[1].id)!.frontier);
});
test("a home that misses by a little and would win is named", () => {
  const winner = home({ size: 48, place: { noise: { level: 0 } } }), d = decide(brief("quiet, at least 50 m2, under 12 000 kr"), [home({ size: 55, place: { noise: { level: .8 } } }), winner], market, now);
  assert.equal(d.nearly[0].id, winner.id); assert.match(d.nearly[0].misses, /2\u00a0m² smaller/);
});
test("travel uses the timetable, and an estimate says it is one", () => {
  const timed = home({ travel: [20, 27] }), guessed = home({ travel: undefined }), d = decide(brief("near KTH"), [timed, guessed], market, now), fact = (h: Home) => d.ranked.find(r => r.id === h.id)!.reasons.find(r => r.aim === "commute")!.fact;
  assert.equal(fact(timed), "27\u00a0min to KTH on a weekday morning"); assert.match(fact(guessed), /estimated from distance/);
});

/* prices */
const rents = (n: number, more: (i: number) => Partial<Home> = () => ({})) => Array.from({ length: n }, (_, i) => home({ at: [59.3 + (i % 40) / 1000, 18 + (i % 7) / 1000], size: 30 + (i * 7) % 50, price: 4000 + 100 * (30 + (i * 7) % 50) + (i % 3 ? 900 : 0) + ((i * 37) % 11) * 30, features: i % 3 ? { balcony: true } : {}, travel: undefined, ...more(i) }));
test("a balcony's price comes from today's rents, with its range", () => {
  const p = decide(brief(), rents(200), market, now).prices.find(x => x.what === "A balcony")!; assert.ok(p.low <= 900 && p.high >= 900 && p.perMonth > 700 && p.perMonth < 1100, JSON.stringify(p));
});
test("a thin market makes no price claims", () => {
  const alberta: Market = { ...market, id: "edmonton", country: "CA", currency: "CAD", locale: "en-CA", sizeUnit: "sqft", counts: "bedrooms", places: [], measures: [] }, few = rents(23, i => ({ price: 1300 + i * 20, access: { kind: "open", only: [] } }));
  const d = decide(brief("cheap, under $1,700", alberta), few, alberta, now); assert.deepEqual(d.prices, []); assert.ok(d.ranked.length && d.ranked.every(r => r.against == null));
  assert.match(talk("what does a balcony cost?", few, brief("under $1,700", alberta), alberta).text, /I will not guess/);
});
test("without sizes nothing is said about size or its price", () => {
  const ny: Market = { ...market, id: "newyork", country: "US", currency: "USD", locale: "en-US", sizeUnit: "sqft", counts: "bedrooms", places: [], measures: [] }, homes = rents(60, i => ({ size: null, floor: null, price: 1500 + i * 25, access: { kind: "lottery", only: [] } }));
  const d = decide(brief("spacious and bright, under $2,500", ny), homes, ny, now); assert.deepEqual(d.prices, []); assert.ok(d.ranked.length);
  assert.ok(d.ranked.every(r => r.reasons.filter(x => x.aim === "space" || x.aim === "light").every(x => x.basis === "unknown"))); assert.ok(!/NaN|null|undefined/.test(JSON.stringify(d.ranked.slice(0, 5)) + JSON.stringify(d.picks)));
  assert.match(talk("bright, under $2,500", homes, undefined, ny).text, /not measured here/);
});

/* the reply */
const town = () => [...rents(60, i => ({ price: 8000 + i * 100, travel: [15 + i % 40, 60 - i % 40], place: { sun: sun(i % 7, 0), noise: { level: (i % 10) / 10 }, sky: (i % 9) / 9 } }))];
test("the reply is short and its offers answer its question", () => {
  const { text, offers } = talk("big windows, under 12 000 kr", town()); assert.match(text, /What should big windows give you\?$/); assert.deepEqual(offers.map(o => o.label), ["Sunlight", "A view", "A feeling of space"]); assert.ok(text.length <= 170, String(text.length));
  const zh = talk("大窗户，预算一万二", town()); assert.match(zh.text, /你想要大窗户带来什么？$/); assert.deepEqual(zh.offers.map(o => o.label), ["阳光", "视野", "空间感"]);
});
test("nothing that is already in force is offered", () => {
  const before = brief("big windows, under 12 000 kr"), { offers, after } = talk("quieter please", town(), before);
  for (const o of offers) assert.notDeepEqual(apply(after.brief, o.changes), after.brief); assert.ok(!offers.some(o => /sun/i.test(o.label)));
});
test("without a budget it is the question, and answering it does not ask again", () => {
  const homes = town(), first = talk("quiet", homes); assert.match(first.text, /spend each month/); assert.ok(first.offers.length >= 2);
  assert.notEqual(decide(apply(first.after.brief, first.offers[0].changes), homes, market, now).question?.ask, first.after.question!.ask);
});
test("unfair wishes are refused in one sentence, in their language", () => {
  assert.match(talk("no immigrants please", town()).text, /^I do not rank homes by crime, ethnicity/); assert.match(talk("治安好的区", town()).text, /^我不会按治安、族裔/);
});
test("an income is not kept", () => assert.match(talk("we earn 60 000 kr a month", town()).text, /do not keep or rank by what you earn/));
test("a market where every home has an income limit still shows its homes", () => {
  const limit = (least: number, most: number): Home["access"] => ({ kind: "lottery", only: ["income"], income: [{ people: 1, least, most, per: "year" }, { people: 2, least, most: most + 10_000, per: "year" }] });
  const homes = [home({ access: limit(40_000, 60_000) }), home({ access: limit(70_000, 90_000) }), home({ access: limit(80_000, 120_000) })], ids = (b: Brief) => decide(b, homes, market, now).ranked.map(r => r.id).sort();
  assert.equal(ids(brief()).length, 3);
  assert.deepEqual(ids(apply(brief(), [{ do: "people", count: 1 }, { do: "income", year: 75_000 }])), [homes[1].id]);
  assert.deepEqual(ids(apply(brief(), [{ do: "people", count: 2 }, { do: "income", year: 95_000 }])), [homes[1].id, homes[2].id]);
  assert.equal(ids(apply(brief(), [{ do: "people", count: 3 }])).length, 0, "no home in the lottery is for three");
  const told = talk("two of us, we earn 95 000 a year", homes); assert.equal(told.after.ranked.length, 2); assert.match(told.text, /may apply for, so 1 is gone/);
  const mixed = decide(brief(), [...homes, home()], market, now); assert.equal(mixed.ranked.length, 1, "next to open homes the limited ones stay hidden");
});
test("nothing fits: the nearest number that would work is offered", () => {
  const far = [home({ travel: [20, 41], price: 9000 }), home({ travel: [20, 58], price: 8000 })], told = talk("30 min to KTH", far);
  assert.match(told.text, /The closest is 41\u00a0min from KTH/); assert.equal(told.offers[0].label, "45\u00a0min to KTH"); assert.equal(decide(apply(told.after.brief, told.offers[0].changes), far, market, now).ranked.length, 1);
  const dear = talk("under 7000 kr", far); assert.match(dear.text, /The cheapest costs 8\s000\skr a month/); assert.equal(decide(apply(dear.after.brief, dear.offers[0].changes), far, market, now).ranked.length, 1);
});
test("nothing fits: the condition that hides most is named and can go", () => {
  const { text, offers } = talk("at least 200 m2", town()); assert.match(text, /No home meets all of that today/); assert.match(offers[0].label, /^\d+\u00a0m² or more$/); assert.equal(offers[1].label, "Remove “200\u00a0m² or more”");
});
test("compare says what came, what went and why the best changed", () => {
  const homes = town(), a = decide(brief("under 12 000 kr"), homes, market, now), b = decide(brief("quiet, under 12 000 kr"), homes, market, now), c = compare(a, b);
  assert.equal(c.arrived.length + c.left.length, 0); assert.match(c.line, /^The same homes in a new order\. The best one changed: calm/);
});
test("chips put the budget first and each can be dropped", () => {
  const b = brief("quiet, 2 rooms, near KTH, under 12 000 kr"), list = chips(b, market); assert.equal(list[0].kind, "budget");
  for (const chip of list) assert.ok(chips(apply(b, chip.drop as Change[]), market).length < list.length, chip.label);
});
test("a brief that is dragged a thousand times is not changed by looking", () => { const b = brief("quiet, under 12 000 kr"), copy = JSON.stringify(b); decide(b, town(), market, now); apply(b, [{ do: "budget", amount: 1, said: "" }]); assert.equal(JSON.stringify(b), copy); });
