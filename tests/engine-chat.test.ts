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

/* the language of the page and of the sentence */
test("the engine answers in the language of the page, or in the sentence's own", async () => {
  const said = async (text: string, lang?: string) => (await run(text, deps(), { lang })).text;
  assert.match(await said("feng shui", "fr"), /^Je n’ai pas compris «\u00a0feng shui\u00a0»/); assert.match(await said("feng shui", "es"), /^No he entendido «feng shui»/); assert.match(await said("feng shui", "zh-Hant"), /^「feng shui」我沒聽懂/);
  assert.match(await said("calme, moins de 10 000 kr", "en"), /^Le bruit vient du côté rue/); assert.match(await said("quiet, under 10 000 kr", "zh-Hans"), /^Noise comes from the street side/); assert.match(await said("安靜，一萬以內", "zh-Hans"), /^噪音來自臨街/);
});
test("the model is asked for the language, with the script, and gets the facts in it", async () => {
  const calls: any[] = []; await run("feng shui", deps(fake([light], "x", calls)), { lang: "zh-Hant" });
  assert.match(calls[1].system, /Write in Traditional Chinese \(繁體中文\) and never a Simplified character/); assert.match(calls[1].system, /answered in the script it was written in/); assert.match(calls[1].messages[0].content, /離大馬路和鐵軌有多遠/);
  for (const [lang, name] of [["en", "English"], ["fr", "French"], ["es", "Spanish"], ["zh-Hans", "Simplified Chinese"]]) { calls.length = 0; await run("feng shui", deps(fake([light], "x", calls)), { lang }); assert.match(calls[1].system, new RegExp(`Write in ${name}`)); }
});
test("a reply in the other script is thrown away", async () => {
  assert.equal((await run("feng shui", deps(fake([light], "我按离大路的远近来排，安静的在前。")), { lang: "zh-Hant" })).by, "engine");
  assert.equal((await run("feng shui", deps(fake([light], "我按離大馬路的遠近來排，安靜的在前。")), { lang: "zh-Hant" })).by, "model");
});
test("an income never reaches the model, in any language", async () => {
  for (const text of ["feng shui, je gagne 45 000 kr par mois", "feng shui, gano 45.000 coronas al mes", "風水好，月薪 45000", "风水好，我年收入60万", "feng shui, I earn 45 000 a month"]) { const calls: any[] = []; await run(text, deps(fake([], "x", calls))); assert.equal(calls.length, 0, text); }
});
test("numbers are recognised as each language writes them", () => {
  assert.deepEqual(numbersIn("doce mil coronas"), [12000]); assert.deepEqual(numbersIn("deux cent cinquante logements"), [250]); assert.deepEqual(numbersIn("12.000 kr al mes"), [12000]); assert.deepEqual(numbersIn("3,8 h de soleil"), [3.8]); assert.deepEqual(numbersIn("一萬二，三十分鐘"), [12000, 30]);
  assert.ok(!grounded("Il y a trois cents logements calmes.", { a: 6 }, "")); assert.ok(!grounded("Hay trescientas viviendas.", { a: 6 }, "")); assert.ok(grounded("Con 12.000 kr llegas a dos.", { a: "12\u00a0000 kr", b: 2 }, ""));
});
