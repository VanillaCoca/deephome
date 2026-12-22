import test from "node:test";
import assert from "node:assert/strict";
import { startBrief, type ChatEvent, type Home, type Market } from "../src/engine";
import { allowed, briefFrom, changesFrom, converse, grounded, numbersIn, type Chat, type Deps } from "../src/web/engineModel";

const market: Market = {
  id: "town", country: "SE", name: "Town", region: "Town", currency: "SEK", locale: "sv-SE", timeZone: "Europe/Stockholm", sizeUnit: "m2", counts: "rooms", centre: { name: "Centre", at: [59.33, 18.06] },
  places: [{ name: "KTH", at: [59.35, 18.07], kind: "campus" }], living: {}, source: { name: "", url: "" }, checkedAt: "2026-12-22T12:00:00Z", homes: 6, measures: ["noise"],
};
const homes = Array.from({ length: 6 }, (_, i) => ({ id: "h" + i, market: "town", title: "Street " + i, area: "North", city: "Town", tenure: "rent", price: 8000 + i * 500, includes: [], rooms: 2, size: 40 + i, floor: 1, floors: 3, year: null, features: {}, access: { kind: "queue", only: [] }, at: [59.33, 18.06], url: "", checkedAt: "", place: { noise: { level: i / 6 } } })) as unknown as Home[];
let people = 0;
const deps = (chat?: Chat, more: Partial<Deps> = {}): Deps => { const id = "person" + ++people; return { markets: async () => [market], load: async () => ({ market, homes }), person: async () => id, chat, now: new Date("2026-12-22T12:00:00Z"), wait: 200, ...more }; };
/** Stands in for Bedrock: first the tool, then the words. Nothing leaves this machine. */
const fake = (changes: unknown[], words: string, calls: any[] = []): Chat => async input => { calls.push(input); return input.tools ? { content: [{ type: "tool_use", id: "1", name: "change_search", input: { changes } }] } : { content: [{ type: "text", text: words }] }; };
const run = async (text: string, d: Deps, more = {}) => { const events: ChatEvent[] = []; for await (const e of converse({ text, brief: startBrief(market), ...more }, d)) events.push(e); return { events, text: events.flatMap(e => e.type === "text" ? [e.delta] : []).join(""), by: events.flatMap(e => e.type === "done" ? [e.by] : [])[0], changes: events.flatMap(e => e.type === "changes" ? [e.changes] : []) }; };
const light = { do: "aim", aim: { id: "quiet", weight: .7, said: "feng shui" } };

test("the engine answers alone when everything was understood", async () => {
  const calls: any[] = [], r = await run("quiet, under 10 000 kr", deps(fake([], "x", calls))); assert.equal(r.by, "engine"); assert.equal(calls.length, 0); assert.ok(r.text); assert.equal(r.events[0].type, "step"); assert.equal(r.changes.length, 1);
});
test("the model adds what was missed and words the reply", async () => { const r = await run("feng shui", deps(fake([light], "I read feng shui as calm, so homes away from big roads come first."))); assert.equal(r.by, "model"); assert.deepEqual(r.changes[1], [light]); assert.match(r.text, /calm/); });
test("nobody signed in means no model", async () => { const calls: any[] = [], r = await run("feng shui", deps(fake([light], "x", calls), { person: async () => undefined })); assert.equal(calls.length, 0); assert.equal(r.by, "engine"); assert.match(r.text, /feng shui/); });
test("an invented number or home is thrown away", async () => {
  for (const words of ["There are 4321 calm homes.", "Look at Kungsgatan first, or maybe Birgittagatan.", "这里有三百套安静的房子。"]) assert.equal((await run("feng shui", deps(fake([light], words)))).by, "engine", words);
});
test("a slow or broken model does not hold the answer", async () => {
  const slow: Chat = () => new Promise(() => {}), start = Date.now(), r = await run("feng shui", deps(slow, { wait: 60 })); assert.equal(r.by, "engine"); assert.ok(r.text); assert.ok(Date.now() - start < 1500);
  assert.equal((await run("feng shui", deps(async () => { throw new Error("Bedrock 403"); }))).by, "engine");
});
test("unfair wishes never reach the model", async () => { const calls: any[] = [], r = await run("feng shui and no immigrants", deps(fake([], "x", calls))); assert.equal(calls.length, 0); assert.match(r.text, /do not rank homes by crime/); });
test("model changes are checked in code", () => {
  const checked = changesFrom({ changes: [light, { do: "aim", aim: { id: "crime", weight: 1, said: "" } }, { do: "goTo", place: "Atlantis" }, { do: "goTo", place: "KTH" }, { do: "must", must: { key: "area", names: ["Nowhere"], said: "" } }, { do: "budget", amount: -5, said: "" }, { do: "market", market: "../secret" }, "x", null] }, { market, homes });
  assert.deepEqual(checked, [light, { do: "goTo", place: market.places[0] }]); assert.deepEqual(changesFrom(null, { market, homes }), []);
});
test("a brief from a browser is cleaned", () => {
  const b = briefFrom({ market: "x", budget: { amount: "1; drop", said: 3 }, musts: [{ key: "rooms", min: 2, said: "2 rooms", evil: 1 }, { key: "nope" }], aims: [{ id: "light", weight: 9 }], belongsTo: ["kings"], people: 1e9 }, market);
  assert.deepEqual(b, { market: "town", tenure: "rent", musts: [{ key: "rooms", min: 2, said: "2 rooms" }], aims: [], belongsTo: [] });
});
test("numbers are recognised in every script", () => {
  assert.deepEqual(numbersIn("12\u00a0000 kr and 45 m2"), [12000, 45]); assert.deepEqual(numbersIn("一万二，三十分钟"), [12000, 30]); assert.deepEqual(numbersIn("Twelve homes"), [12]);
  assert.ok(grounded("It costs 12 000 kr.", { a: "12\u00a0000 kr" }, "")); assert.ok(!grounded("It costs 12 500 kr.", { a: "12 000 kr" }, ""));
});
test("one person cannot call the model without end", () => { let yes = 0; for (let i = 0; i < 20; i++) if (allowed("busy", 1e12 + i)) yes++; assert.equal(yes, 8); assert.ok(allowed("busy", 1e12 + 70_000)); });
