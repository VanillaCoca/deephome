import test from "node:test";
import assert from "node:assert/strict";
import { startBrief, type ChatEvent, type Home, type Market } from "../src/engine";
import { sentences } from "../src/web/adviser";
import { framesOf, piecesOf, type Block, type Piece } from "../src/web/bedrock";
import { briefFrom, changesFrom, numbersIn, sound } from "../src/web/checks";
import { allowed, converse, type Chat, type Deps } from "../src/web/engineModel";

const market: Market = {
  id: "town", country: "SE", name: "Town", region: "Town", currency: "SEK", locale: "sv-SE", timeZone: "Europe/Stockholm", sizeUnit: "m2", counts: "rooms", centre: { name: "Centre", at: [59.33, 18.06] },
  places: [{ name: "KTH", at: [59.35, 18.07], kind: "campus" }], living: {}, source: { name: "", url: "" }, checkedAt: "2026-12-22T12:00:00Z", homes: 6, measures: ["noise"],
};
const homes = Array.from({ length: 6 }, (_, i) => ({ id: "h" + i, market: "town", title: "Street " + i, area: "North", city: "Town", tenure: "rent", price: 8000 + i * 500, includes: [], rooms: 2, size: 40 + i, floor: 1, floors: 3, year: null, features: i === 0 ? { balcony: true, lift: false } : {}, access: { kind: "queue", only: [] }, at: [59.33, 18.06], url: "", checkedAt: "", place: { noise: { level: i / 6 } } })) as unknown as Home[];
let people = 0;
const deps = (chat?: Chat, more: Partial<Deps> = {}): Deps => { const id = "person" + ++people; return { markets: async () => [market], load: async () => ({ market, homes }), person: async () => id, chat, now: new Date("2026-12-22T12:00:00Z"), wait: 200, ...more }; };
/** Stands in for Bedrock and answers with one message after the other: words, tool calls or both. Nothing leaves this machine. */
type Told = string | { say?: string; use?: [name: string, input: unknown][] };
const fake = (told: Told[], calls: any[] = []): Chat => async function* (input) {
  const next = told[Math.min(calls.length, told.length - 1)], { say = "", use = [] } = typeof next === "string" ? { say: next } : next; calls.push(structuredClone(input));
  for (const part of say.match(/.{1,7}/gsu) ?? []) yield { type: "text", text: part };
  yield { type: "message", content: [...(say ? [{ type: "text", text: say }] : []), ...use.map(([name, input], i): Block => ({ type: "tool_use", id: "t" + i, name, input }))], stop: use.length ? "tool_use" : "end_turn" };
};
const run = async (text: string, d: Deps, more = {}) => { const events: ChatEvent[] = []; for await (const e of converse({ text, brief: startBrief(market), ...more }, d)) events.push(e); return { events, text: events.flatMap(e => e.type === "text" ? [e.delta] : []).join(""), by: events.flatMap(e => e.type === "done" ? [e.by] : [])[0], changes: events.flatMap(e => e.type === "changes" ? [e.changes] : []), advice: events.flatMap(e => e.type === "advice" ? [e] : [])[0] }; };
const light = { do: "aim", aim: { id: "quiet", weight: .7, said: "feng shui" } };
const calm = "So the evenings should be calm. What wakes you up now?";

test("the adviser answers every sentence, also one the engine understood", async () => {
  const calls: any[] = [], r = await run("quiet, under 10 000 kr", deps(fake([calm], calls))); assert.equal(r.by, "model"); assert.equal(r.text, calm); assert.equal(calls.length, 1); assert.equal(r.changes.length, 1);
  assert.match(calls[0].messages.at(-1).content, /<search>.*"Street 0"/s); assert.match(calls[0].messages.at(-1).content, /<said>quiet, under 10 000 kr<\/said>/); assert.match(calls[0].system[0].text, /Ask one question at a time/);
});
test("it changes the search first, hears what that did, and then speaks", async () => {
  const calls: any[] = [], r = await run("feng shui", deps(fake([{ use: [["change_search", { changes: [light] }]] }, { say: calm, use: [["show", { answers: ["The street", "The neighbours"], homes: [{ id: "h0", why: "Farthest from the road" }, { id: "nowhere", why: "x" }], learned: { priorities: "Calm evenings", secret: "x" } }]] }], calls)));
  assert.equal(r.by, "model"); assert.deepEqual(r.changes[1], [light]); assert.equal(r.text, calm); assert.equal(calls.length, 2);
  assert.equal(calls[1].messages.at(-1).content[0].type, "tool_result"); assert.match(calls[1].messages.at(-1).content[0].content, /homesThatFit/);
  assert.deepEqual(r.advice, { type: "advice", homes: [{ id: "h0", why: "Farthest from the road" }], answers: ["The street", "The neighbours"], profile: { priorities: "Calm evenings" } });
});
test("trying something leaves the search alone", async () => { const r = await run("feng shui", deps(fake([{ use: [["what_if", { changes: [light] }]] }, calm]))); assert.equal(r.changes.length, 1); assert.equal(r.text, calm); });
test("a change that is not possible comes back as an error, and the talk goes on", async () => { const calls: any[] = [], r = await run("feng shui", deps(fake([{ use: [["change_search", { changes: [{ do: "goTo", place: "Atlantis" }] }]] }, calm], calls))); assert.equal(calls[1].messages.at(-1).content[0].is_error, true); assert.equal(r.changes.length, 1); assert.equal(r.text, calm); });
test("what is known about somebody and what was said go along", async () => {
  const calls: any[] = []; await run("and a balcony", deps(fake([calm], calls)), { profile: { daily: "Works nights", evil: "x" }, history: [{ role: "assistant", text: "Hello" }, { role: "user", text: "I work nights" }, { role: "assistant", text: "Then daytime noise matters." }, { role: "user", text: "I earn 45 000 a month" }] });
  const { messages } = calls[0]; assert.deepEqual(messages.map((m: any) => m.role), ["user", "assistant", "user"]); assert.match(messages[2].content, /<known_about_them>{"daily":"Works nights"}</); assert.doesNotMatch(JSON.stringify(messages), /45 000|evil/);
});
test("nobody it is meant for means the engine answers", async () => { const calls: any[] = [], r = await run("feng shui", deps(fake([calm], calls), { person: async () => undefined })); assert.equal(calls.length, 0); assert.equal(r.by, "engine"); assert.match(r.text, /feng shui/); });
test("a sentence with an invented number or name is left out, the rest stays", async () => {
  for (const words of ["There are 4321 calm homes.", "Look at Kungsgatan first, or maybe Birgittagatan.", "这里有三百套安静的房子。"]) { assert.equal((await run("feng shui", deps(fake([words])))).by, "engine", words); assert.equal((await run("feng shui", deps(fake([words + " " + calm])))).text.trim(), calm); }
});
test("nothing it says judges who lives somewhere", async () => assert.equal((await run("feng shui", deps(fake(["It is a safe neighbourhood. " + calm])))).text.trim(), calm));
test("a slow or broken model does not hold the answer", async () => {
  const slow: Chat = (_, signal) => ({ async *[Symbol.asyncIterator]() { await new Promise((_, no) => signal!.addEventListener("abort", () => no(new Error("aborted")))); yield { type: "text", text: "" } as Piece; } });
  const start = Date.now(), r = await run("feng shui", deps(slow, { wait: 60 })); assert.equal(r.by, "engine"); assert.ok(r.text); assert.ok(Date.now() - start < 1500);
  assert.equal((await run("feng shui", deps(async function* () { throw new Error("Bedrock 403"); }))).by, "engine");
  assert.equal((await run("feng shui", deps(async function* () { yield { type: "text", text: calm + " " }; throw new Error("gone"); }))).text.trim(), calm);
});
test("it cannot go on for ever", async () => { const calls: any[] = []; await run("feng shui", deps(fake([{ use: [["what_if", { changes: [light] }]] }], calls))); assert.equal(calls.length, 4); });
test("unfair wishes and an income never reach the model, in any language", async () => {
  for (const text of ["feng shui and no immigrants", "feng shui, je gagne 45 000 kr par mois", "feng shui, gano 45.000 coronas al mes", "風水好，月薪 45000", "风水好，我年收入60万", "feng shui, I earn 45 000 a month"]) { const calls: any[] = []; await run(text, deps(fake([calm], calls))); assert.equal(calls.length, 0, text); }
  assert.match((await run("feng shui and no immigrants", deps())).text, /do not rank homes by crime/);
});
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
  assert.ok(sound("It costs 12 000 kr.", "12\u00a0000 kr")); assert.ok(!sound("It costs 12 500 kr.", "12 000 kr")); assert.ok(sound("One question: does Monday work?", ""));
});
test("numbers are recognised as each language writes them", () => {
  assert.deepEqual(numbersIn("doce mil coronas"), [12000]); assert.deepEqual(numbersIn("deux cent cinquante logements"), [250]); assert.deepEqual(numbersIn("12.000 kr al mes"), [12000]); assert.deepEqual(numbersIn("3,8 h de soleil"), [3.8]); assert.deepEqual(numbersIn("一萬二，三十分鐘"), [12000, 30]);
  assert.ok(!sound("Il y a trois cents logements calmes.", "6")); assert.ok(!sound("Hay trescientas viviendas.", "6")); assert.ok(sound("Con 12.000 kr llegas a dos.", "12\u00a0000 kr"));
});
test("one person cannot ask without end", () => { let yes = 0; for (let i = 0; i < 20; i++) if (allowed("busy", 1e12 + i)) yes++; assert.equal(yes, 8); assert.ok(allowed("busy", 1e12 + 70_000)); });
test("a text that arrives in pieces is cut into whole sentences", () => {
  const cut = sentences(), out: string[] = []; for (const part of ["It is 3.", "8 h of sun. Is ", "that enough? 好的", "。你呢", "？ok"]) out.push(...cut.push(part)); assert.deepEqual([...out, ...cut.flush()], ["It is 3.8 h of sun. ", "Is that enough? ", "好的。", "你呢？", "ok"]);
});
test("a stream from Bedrock is read, however it is cut", async () => {
  const frame = (event: unknown) => { const payload = Buffer.from(JSON.stringify({ bytes: Buffer.from(JSON.stringify(event)).toString("base64"), p: "abc" })), head = Buffer.from("headers"), out = Buffer.alloc(16 + head.length + payload.length); out.writeUInt32BE(out.length, 0); out.writeUInt32BE(head.length, 4); head.copy(out, 12); payload.copy(out, 12 + head.length); return out; };
  const all = Buffer.concat([{ type: "message_start", message: { usage: { input_tokens: 5 } } }, { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } }, { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "你好" } }, { type: "content_block_stop", index: 0 }, { type: "content_block_start", index: 1, content_block: { type: "tool_use", id: "a", name: "show", input: {} } }, { type: "content_block_delta", index: 1, delta: { type: "input_json_delta", partial_json: '{"answers":' } }, { type: "content_block_delta", index: 1, delta: { type: "input_json_delta", partial_json: '["x"]}' } }, { type: "content_block_stop", index: 1 }, { type: "message_delta", delta: { stop_reason: "tool_use" }, usage: { output_tokens: 7 } }].map(frame));
  for (const size of [1, 13, 4096]) { const pieces: Piece[] = []; for await (const piece of piecesOf(framesOf((async function* () { for (let i = 0; i < all.length; i += size) yield all.subarray(i, i + size); })()))) pieces.push(piece); assert.deepEqual(pieces, [{ type: "text", text: "你好" }, { type: "tool", name: "show" }, { type: "message", content: [{ type: "text", text: "你好" }, { type: "tool_use", id: "a", name: "show", input: { answers: ["x"] } }], stop: "tool_use", usage: { input_tokens: 5, output_tokens: 7 } }]); }
  const broken = Buffer.from(JSON.stringify({ message: "Too many requests" })), out = Buffer.alloc(16 + broken.length); out.writeUInt32BE(out.length, 0); broken.copy(out, 12); await assert.rejects(async () => { for await (const _ of framesOf((async function* () { yield out; })())); }, /Too many requests/);
});

/* the language of the page and of the sentence */
test("the engine answers in the language of the page, or in the sentence's own", async () => {
  const said = async (text: string, lang?: string) => (await run(text, deps(), { lang })).text;
  assert.match(await said("feng shui", "fr"), /^Je ne sais pas encore relier «\u00a0feng shui\u00a0»/); assert.match(await said("feng shui", "es"), /^Todavía no sé relacionar «feng shui»/); assert.match(await said("feng shui", "zh-Hant"), /^「feng shui」我還對應不到/);
  assert.match(await said("calme, moins de 10 000 kr", "en"), /^Le bruit vient du côté rue/); assert.match(await said("quiet, under 10 000 kr", "zh-Hans"), /^Noise comes from the street side/); assert.match(await said("安靜，一萬以內", "zh-Hans"), /^噪音來自臨街/);
});
test("without the adviser, words that mean nothing yet lead to the question behind them", async () => {
  assert.match((await run("你好", deps(), { lang: "zh-Hans" })).text, /是什么让你想换个地方住/); assert.match((await run("直接给我推荐", deps(), { lang: "zh-Hans" })).text, /^Street \d 排在最前/); assert.match((await run("just show me something", deps())).text, /^Street \d comes first/);
  assert.equal((await run("I just got divorced and I want to start over", deps())).changes[0].length, 0);
});
test("the model is asked for the language, with the script, and gets the facts in it", async () => {
  const calls: any[] = []; await run("安靜", deps(fake([calm], calls)), { lang: "zh-Hant" });
  assert.match(calls[0].system[1].text, /Write in Traditional Chinese \(繁體中文\) and never a Simplified character/); assert.match(calls[0].messages.at(-1).content, /噪音來自臨街/);
  for (const [lang, name] of [["en", "English"], ["fr", "French"], ["es", "Spanish"], ["zh-Hans", "Simplified Chinese"]]) { calls.length = 0; await run("feng shui", deps(fake([calm], calls)), { lang }); assert.match(calls[0].system[1].text, new RegExp(`Write in ${name}`)); }
});
test("a reply in the other script is thrown away", async () => {
  assert.equal((await run("feng shui", deps(fake(["我按离大路的远近来排，安静的在前。"])), { lang: "zh-Hant" })).by, "engine"); assert.equal((await run("feng shui", deps(fake(["我按離大馬路的遠近來排，安靜的在前。"])), { lang: "zh-Hant" })).by, "model");
});
test("published features reach the adviser and card notes are typeset", async () => {
  const calls: any[] = [], r = await run("quiet", deps(fake([{ say: calm, use: [["show", { homes: [{ id: "h0", why: "40 m2, no lift" }] }]] }], calls)));
  assert.match(calls[0].messages.at(-1).content, /"has":\["balcony"\],"no":\["lift"\]/);
  assert.equal(r.advice?.homes[0].why, "40\u00a0m², no lift");
});
test("words spoken before a search tool call are never shown to the user", async () => {
  const calls: any[] = [], r = await run("feng shui", deps(fake([{ say: "Let me check that first. ", use: [["change_search", { changes: [light] }]] }, { say: calm, use: [["show", { answers: ["The street"] }]] }], calls)));
  assert.equal(r.text, calm);
  assert.equal(calls[1].messages[1].content.every((b: any) => b.type === "tool_use"), true);
});
