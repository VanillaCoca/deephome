import test from "node:test";
import assert from "node:assert/strict";
import { startBrief, type ChatEvent, type Home, type Market } from "../src/engine";
import { sentences } from "../src/web/adviser";
import { framesOf, piecesOf, type Block, type Piece } from "../src/web/bedrock";
import { asksYears, briefFrom, changesFrom, comparesBlindly, doubtsSchool, ledger, numbersIn, otherSchools, saidSo, showsMachine, sound, theirSchool, withoutGuess } from "../src/web/checks";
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
  for (const [name] of use) yield { type: "tool", name };
  yield { type: "message", content: [...(say ? [{ type: "text", text: say }] : []), ...use.map(([name, input], i): Block => ({ type: "tool_use", id: "t" + i, name, input }))], stop: use.length ? "tool_use" : "end_turn" };
};
const run = async (text: string, d: Deps, more = {}) => { const events: ChatEvent[] = []; for await (const e of converse({ text, brief: startBrief(market), ...more }, d)) events.push(e); return { events, text: events.flatMap(e => e.type === "text" ? [e.delta] : []).join(""), by: events.flatMap(e => e.type === "done" ? [e.by] : [])[0], changes: events.flatMap(e => e.type === "changes" ? [e.changes] : []), advice: events.flatMap(e => e.type === "advice" ? [e] : [])[0] }; };
const light = { do: "aim", aim: { id: "quiet", weight: .7, said: "feng shui" } };
const calm = "So the evenings should be calm. What wakes you up now?";

test("the adviser answers every sentence, also one the engine understood", async () => {
  const calls: any[] = [], r = await run("quiet, under 10 000 kr", deps(fake([calm], calls))); assert.equal(r.by, "model"); assert.equal(r.text, calm); assert.equal(calls.length, 1); assert.equal(r.changes.length, 1);
  assert.match(calls[0].messages.at(-1).content, /<search>.*"Street 0"/s); assert.match(calls[0].messages.at(-1).content, /<said>quiet, under 10 000 kr<\/said>/); assert.match(calls[0].system[0].text, /Ask at most one question in a turn/);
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
test("a fact of one home is never told about another", () => {
  const book = ledger(homes, "en"); book.note({ people: 2, homes: [{ id: "h0", name: "Street 0", given: "3 to 7 years", perMonth: "8 000 kr" }, { id: "h1", name: "Street 1", given: "8 to 12 years", perMonth: "8 500 kr" }] }); book.note("Street 1 has 41 m2. It costs 8 500 kr."); book.note("I have waited 5 years");
  const says = book.reader(); assert.ok(says("Street 0 costs 8 000 kr.")); assert.ok(says("Similar homes took 3 to 7 years.")); assert.ok(!says("The queue is 8 to 12 years.")); assert.ok(says("Your 5 years help.")); assert.ok(says("The other one took 8 to 12 years.")); assert.ok(says("Street 1 costs 8 500 kr.")); assert.ok(says("The queue is 8 to 12 years.")); assert.ok(!says("It costs 8 000 kr."));
  assert.ok(book.reader(homes[1])("41 m2, 8 500 kr")); assert.ok(!book.reader(homes[0])("41 m2, 8 500 kr"));
});
test("after a tool has answered, each sentence goes out while the next is still being written", async () => {
  const order: string[] = []; let round = 0;
  const chat: Chat = async function* () {
    if (!round++) { yield { type: "text", text: "Let me look. " }; yield { type: "tool", name: "change_search" }; yield { type: "message", content: [{ type: "text", text: "Let me look. " }, { type: "tool_use", id: "t", name: "change_search", input: { changes: [light] } }], stop: "tool_use" }; return; }
    for (const part of ["So the evenings should be calm. ", "What wakes you up now?"]) { order.push("written: " + part.trim()); yield { type: "text", text: part }; }
    order.push("finished"); yield { type: "message", content: [{ type: "text", text: calm }], stop: "end_turn" };
  };
  for await (const e of converse({ text: "feng shui", brief: startBrief(market) }, deps(chat))) if (e.type === "text") order.push("seen: " + e.delta.trim());
  assert.deepEqual(order, ["written: So the evenings should be calm.", "seen: So the evenings should be calm.", "written: What wakes you up now?", "seen: What wakes you up now?", "finished"]);
});
test("a home that came up before keeps its facts", async () => {
  const calls: any[] = []; await run("Is Street 5 really quiet?", deps(fake([calm], calls)), { history: [{ role: "user", text: "Hello" }, { role: "assistant", text: "Look at Street 5." }] });
  assert.match(calls[0].messages.at(-1).content, /<homes_mentioned_before>.*"Street 5"/s);
});
test("a hard limit has to come from the person, a wish may follow from their life", async () => {
  const rooms = (min: number) => ({ do: "must", must: { key: "rooms", min, said: "" } }) as const;
  for (const own of ["我们刚有孩子，现在住单间快疯了，预算 15000", "We just had a baby and our studio is driving us mad", "On est deux avec un bébé"]) for (const min of [2, 3]) assert.ok(!saidSo(rooms(min), own), own);
  for (const own of ["至少三个房间", "两室一厅", "我想要第三间卧室", "we need a third bedroom", "3 rooms or more", "il nous faut trois pièces", "tres habitaciones"]) assert.ok(saidSo(rooms(3), own), own);
  assert.ok(saidSo({ do: "budget", amount: 12000, said: "" }, "预算一万二")); assert.ok(!saidSo({ do: "budget", amount: 14000, said: "" }, "预算一万二")); assert.ok(!saidSo({ do: "must", must: { key: "floor", min: 5, said: "" } }, "a quiet place")); assert.ok(saidSo({ do: "must", must: { key: "feature", feature: "lift", want: true, said: "" } }, "I use a wheelchair"));
  const calls: any[] = [], r = await run("feng shui with a baby", deps(fake([{ use: [["change_search", { changes: [rooms(3), light] }]] }, calm], calls))); assert.deepEqual(r.changes[1], [light]); assert.match(calls[1].messages.at(-1).content[0].content, /hard limit the person did not state/);
});
test("half a sentence is never shown", async () => {
  const cutOff = (stop?: string): Chat => async function* () { yield { type: "text", text: calm + " It is quiet" }; if (!stop) throw new Error("gone"); yield { type: "message", content: [{ type: "text", text: calm + " It is quiet" }], stop }; };
  assert.equal((await run("feng shui", deps(cutOff()))).text.trim(), calm); assert.equal((await run("feng shui", deps(cutOff("max_tokens")))).text.trim(), calm);
  assert.equal((await run("feng shui", deps(async function* () { yield { type: "text", text: "Let me look. " }; throw new Error("gone"); }))).by, "engine");
});
test("when nobody listens any more the model stops", async () => {
  const gone = new AbortController(); let stopped = false;
  const chat: Chat = (_, signal) => ({ async *[Symbol.asyncIterator]() { await new Promise((_, no) => signal!.addEventListener("abort", () => { stopped = true; no(new Error("aborted")); })); yield { type: "text", text: "" } as Piece; } });
  setTimeout(() => gone.abort(), 20); await run("feng shui", deps(chat, { wait: 5000, signal: gone.signal })); assert.ok(stopped);
});
test("an amount has to be an amount in the facts, and a range has to come from one place", () => {
  const book = ledger(homes, "en"); book.note({ homes: [{ id: "h0", name: "Street 0", facts: "270 sq ft each", rent: "$1,625", given: "2 to 7 years" }, { id: "h1", name: "Street 1", rent: "$1,895", given: "8 to 21 years" }] }); book.heard("up to 1500, we are 4");
  const says = () => book.reader(); assert.ok(!says()("Street 0 is $270 less a month.")); assert.ok(says()("Street 0 has 270 sq ft in each room.")); assert.ok(says()("Nothing fits at $1,500.")); assert.ok(!says()("The usual wait here is 7 to 21 years.")); assert.ok(says()("One of them took 8 to 21 years."));
});
test("what no publisher says is told as unknown", async () => {
  const calls: any[] = []; await run("with a lift", deps(fake([calm], calls)), { brief: { ...startBrief(market), musts: [{ key: "feature", feature: "parking", want: true, said: "parking" }] } });
  const facts = calls[0].messages.at(-1).content; assert.match(facts, /none is known to/); assert.match(facts, /"publisherDoesNotSay":\["Parking"/); assert.match(facts, /"perMonthIs":\["Rent/);
});
test("a reply that broke off at a sentence that does not hold is finished", async () => {
  const calls: any[] = [], r = await run("feng shui", deps(fake([{ say: "So the evenings should be calm. There are 4321 homes. Those are the ones to see.", use: [["show", { answers: ["The street"] }]] }, { say: "What wakes you up now?", use: [["show", { answers: ["The neighbours"] }]] }], calls)));
  assert.equal(r.text.replace(/\s+/g, " ").trim(), calm); assert.deepEqual(r.advice?.answers, ["The neighbours"]); assert.equal(calls.length, 2); assert.match(calls[1].messages.at(-1).content, /4321/); assert.equal(calls[1].messages.at(-2).content[0].text, "So the evenings should be calm.");
});
test("vague numbers, dashes and a lift nobody asked for do not get through", async () => {
  assert.ok(!sound("搭地铁只要十几分钟。", "12 分钟")); assert.ok(sound("搭地铁要 12 分钟。", "12 分钟")); assert.ok(sound("你在队里十几年了吗？", ""));
  assert.equal((await run("feng shui", deps(fake(["The evenings should be calm \u2014 that matters. What wakes you up now?"])))).text, "The evenings should be calm, that matters. What wakes you up now?");
  const lift = { do: "must", must: { key: "feature", feature: "lift", want: true, said: "" } } as const; assert.ok(!saidSo(lift, "太太晚上一个人推婴儿车回家")); assert.ok(saidSo(lift, "ma mère ne peut plus monter les escaliers")); assert.ok(saidSo(lift, "uso muletas"));
  const none = { do: "must", must: { key: "queue", years: 0, said: "" } } as const; for (const own of ["zéro année d’attente", "I never registered", "没排过队"]) assert.ok(saidSo(none, own), own); assert.ok(!saidSo(none, "a quiet home"));
});
test("a wish needs the person's own words", () => {
  const wish = (said: string, id: "quiet" | "soon" = "quiet") => ({ do: "aim", aim: { id, weight: .7, said } }) as const, own = "我上夜班，白天总被吵醒，预算一万二";
  assert.ok(saidSo(wish("白天总被吵醒"), own)); assert.ok(!saidSo(wish("上夜班，白天总被吵醒，需要尽快找到安静的地方"), own)); assert.ok(!saidSo(wish(""), own));
  assert.ok(saidSo(wish("my mother cannot manage stairs"), "I move with my mother. She cannot manage stairs any more.")); assert.ok(!saidSo(wish("needs to move quickly"), "I work nights"));
});
test("floors, last days and price comparisons are held against the home", () => {
  const up = [{ ...homes[0], floor: 1, features: { lift: false } }, { ...homes[1], floor: 0 }] as Home[], left = (home: Home) => home.id === "h0" ? 4 : 1;
  const book = ledger(up, "zh-Hans", left); book.note({ homes: [{ id: "h0", name: "Street 0", closesInDays: 4, rent: "8 000 kr" }, { id: "h1", name: "Street 1", closesInDays: 1, rent: "8 500 kr" }] });
  const says = (text: string) => book.reader()(text);
  assert.ok(!says("Street 0 在一楼。")); assert.ok(says("Street 0 在地面以上第 1 层。")); assert.ok(!says("Street 0 不用爬楼梯。")); assert.ok(says("Street 1 不用爬楼梯。"));
  assert.ok(!says("Street 0 明天就截止申请。")); assert.ok(says("Street 1 明天就截止申请。")); assert.ok(says("Street 0 还有 4 天截止。"));
  for (const text of ["La candidature de Street 0 ferme ce soir.", "Street 0 今晚截止。", "Street 0 closes tonight.", "El plazo de Street 0 cierra esta noche."]) assert.ok(!says(text), text);
  assert.ok(says("Street 0 租金8 000 kr，有电梯。")); assert.ok(!says("Street 0 租金8 500 kr。")); for (const text of ["Street 0 a le loyer le moins élevé du quartier.", "Street 0, le loyer le plus avantageux.", "Street 0 是最划算的。"]) assert.ok(!says(text), text);
  assert.ok(!says("Street 0 的租金更低。")); assert.ok(says("Street 0 更便宜，8 000 kr，Street 1 是 8 500 kr。"));
});
test("homes that are only for some households are named and not denied", async () => {
  const some = homes.map((h, i) => i < 2 ? { ...h, price: 5000, access: { kind: "application", only: ["income"], income: [{ people: 1, most: 300000, per: "year" }] } } : { ...h, price: 20000 }) as unknown as Home[], calls: any[] = [];
  await run("under 10 000 kr", deps(fake([calm], calls), { load: async () => ({ market, homes: some }) })); const facts = calls[0].messages.at(-1).content;
  assert.match(facts, /"homesThatFit":0/); assert.match(facts, /"onlyForSomeHouseholds":\{"howMany":2/); assert.match(facts, /"incomeLimits":\["1 people: up to 300/);
});
test("sixty minutes are not one of anything", () => { const trip = { do: "must", must: { key: "commute", to: market.places[0], minutes: 60, said: "" } } as const; assert.ok(!saidSo(trip, "哪一間晚上睡得著？")); assert.ok(saidSo(trip, "一小时以内到 KTH")); });
test("being in a hurry has to be said", () => {
  const soon = (said: string) => ({ do: "aim", aim: { id: "soon", weight: .7, said } }) as const;
  assert.ok(!saidSo(soon("直接给我三套"), "别问了，直接给我三套。我上夜班，白天要睡觉")); assert.ok(saidSo(soon("三月要出生"), "宝宝三月要出生了")); assert.ok(saidSo(soon("avoir quitté l’appartement dans un mois"), "Je dois avoir quitté l’appartement dans un mois"));
});
test("counts and 'the only one' come from the facts", () => {
  const book = ledger(homes, "fr"); book.note({ homesThatFit: 122, homesByRooms: { "1 rooms": 77, "2 rooms": 45 }, homes: [{ id: "h0", name: "Street 0", given: "2 à 7 ans" }] }); const says = (text: string) => book.reader()(text);
  assert.ok(!says("Il y a 122 logements, dont deux avec une chambre séparée.")); assert.ok(says("Il y a 122 logements, dont 45 avec deux pièces.")); assert.ok(!says("Seul logement dans le budget avec une chambre."));
});
const twins = [{ ...homes[0], id: "t1", title: "Briggen 4", price: 5000 }, { ...homes[1], id: "t2", title: "Briggen 4", price: 9000 }, ...homes] as Home[];
test("a home is known by its card, because an address can have several flats", async () => {
  const ask = async (home?: string) => { const calls: any[] = []; await run("Where is Briggen 4?", deps(fake([calm], calls), { load: async () => ({ market, homes: twins }) }), { brief: { ...startBrief(market), budget: { amount: 100, said: "100" } }, history: [{ role: "user", text: "Hello" }, { role: "assistant", text: "Look at Briggen 4.", ...(home ? { homes: [home] } : {}) }] }); return /<homes_mentioned_before>(.*?)<\/homes_mentioned_before>/s.exec(calls[0].messages.at(-1).content)![1]; };
  const known = await ask("t1"); assert.match(known, /"id":"t1"/); assert.doesNotMatch(known, /"id":"t2"|sameAddress/);
  const unknown = await ask(); assert.match(unknown, /"id":"t1"/); assert.match(unknown, /"id":"t2"/); assert.match(unknown, /2 homes are listed at this address/);
});
test("a card always has a reason, and a hidden home has no card", async () => {
  const quiet = homes.map((h, i) => ({ ...h, place: { noise: { level: i / 6, road: { name: "Road", metres: 100 * (6 - i) } } } })) as unknown as Home[];
  const r = await run("quiet, under 9 100 kr", deps(fake([{ say: calm, use: [["show", { homes: [{ id: "h0", why: "4321 m from any road" }, { id: "h1", why: "" }, { id: "h5", why: "x" }] }]] }]), { load: async () => ({ market, homes: quiet }) }));
  assert.deepEqual(r.advice?.homes.map(h => h.id), ["h0", "h1"]); for (const h of r.advice!.homes) { assert.ok(h.why, h.id); assert.doesNotMatch(h.why, /4321/); }
});
test("what a limit hides is shown to the adviser", async () => {
  const calls: any[] = []; await run("feng shui", deps(fake([calm], calls)), { brief: { ...startBrief(market), musts: [{ key: "size", min: 44, said: "44 m²" }] } });
  assert.match(calls[0].messages.at(-1).content, /"rulesOut":4.*"forInstance":\[\{"id":"h/s);
});
test("nobody speaks of a draw where homes go by queue", () => {
  const says = (text: string, some = homes) => { const book = ledger(some, "fr"); book.note({ homes: [{ id: "h0", name: "Street 0" }] }); return book.reader()(text); };
  assert.ok(!says("Ils sont attribués par tirage parmi tous les candidats.")); assert.ok(says("Ce n’est pas un tirage, c’est une file d’attente.")); assert.ok(!says("It goes by lottery.")); assert.ok(says("Il est attribué par tirage au sort.", [{ ...homes[0], access: { kind: "lottery", only: [] } }] as unknown as Home[]));
});
test("a rent within the budget is told as such, also when a transit pass takes the month over it", async () => {
  const town = { ...market, living: { transitPass: { amount: 900, source: "" } } }, calls: any[] = []; await run("under 8 200 kr", deps(fake([calm], calls), { markets: async () => [town], load: async () => ({ market: town, homes: homes.map(h => ({ ...h, at: [59.42, 18.06] })) as unknown as Home[] }) }));
  const facts = calls[0].messages.at(-1).content; assert.match(facts, /"rentFitsButNotWithTransitPass":\{"howMany":1.*"rent":"8.000.kr".*"budget":"the rent is within their 8.200.kr, only our estimate/s); assert.match(facts, /our estimate, bought separately/);
});
test("what a new budget brings is told against the old one, and a lift means no flights", async () => {
  const calls: any[] = [], d = deps(fake([calm], calls), { load: async () => ({ market, homes: [{ ...homes[0], floor: 3, features: { lift: true }, travel: [10, 40] }, { ...homes[1], price: 9000, floor: 3, travel: [10, 20] }] as unknown as Home[] }) });
  await run("up to 9 500 kr", d, { brief: { ...startBrief(market), budget: { amount: 8200, said: "8200" }, goTo: market.places[0] } });
  const facts = calls[0].messages.at(-1).content; assert.match(facts, /<what_that_did>\{"homesThatFitBefore":1,"homesThatFitNow":2,"budgetBefore":"8.200.kr","budgetNow":"9.500.kr","shortestWayBefore":"40 min to KTH","shortestWayNow":"20 min to KTH"/);
  assert.match(facts, /"stairs":"a lift goes up to it/); assert.match(facts, /"stairs":"3 flights of stairs inside the building, and the listing does not say/);
});
test("nobody says that all homes are in one area after seeing four of them", () => {
  const spread = homes.map((h, i) => ({ ...h, area: ["Fisksätra", "Alby", "Vega"][i % 3] })) as Home[], says = (text: string, areasInAll = 3) => { const book = ledger(spread, "fr"); book.note({ areasInAll, homesByArea: ["Fisksätra", "Alby", "Vega"].map(area => ({ area, howMany: 2 })), homes: [{ id: "h0", name: "Street 0", area: "Fisksätra" }] }); return book.reader()(text); };
  for (const text of ["Avec zéro année de file, les logements disponibles sont surtout à Fisksätra.", "Tous les logements disponibles sans file sont à Fisksätra.", "不用排队的房子都在 Fisksätra。", "Most homes without a queue are in Alby.", "Todas las viviendas sin espera están en Vega."]) { assert.ok(!says(text), text); assert.ok(says(text, 1), text); }
  for (const text of ["Street 0 est à Fisksätra.", "Fisksätra a surtout une gare tout près.", "Les trois logements sont tous à Fisksätra."]) assert.ok(says(text), text);
});
test("a waiting time that is told is not called unpublished", () => {
  const queue = [{ ...homes[0], access: { kind: "queue", only: [], quick: true, queueYears: [7, 13] } }, { ...homes[1], access: { kind: "queue", only: [] } }] as unknown as Home[];
  const says = (text: string) => { const book = ledger(queue, "zh-Hans"); book.note({ homes: [{ id: "h0", name: "Street 0", given: "7 到 13 年" }, { id: "h1", name: "Street 1" }] }); return book.reader()(text); };
  for (const text of ["Street 0 类似的房子排了 7 到 13 年，等待时间没有公布，是个风险。", "Street 0 有电梯，但等待时间未公布。", "Le temps d’attente de Street 0 n’est pas publié.", "El tiempo de espera de Street 0 no está publicado."]) assert.ok(!says(text), text);
  for (const text of ["Street 1 的等待时间没有公布，是个风险。", "Street 0 几乎不用等，类似的房子排了 7 到 13 年。", "Street 0 几乎不用等，Street 1 的等待时间没有公布。"]) assert.ok(says(text), text);
});
test("where their child goes to school is settled once they said it", async () => {
  const school = (name: string, at: [number, number], i: number) => ({ ...homes[i], at, place: { school: { name, metres: 210 } } }), town = [school("Viktor Rydbergs Skola", [59.29, 18.25], 0), school("KTH Skola", [59.351, 18.071], 1)] as unknown as Home[], place = market.places[0];
  assert.equal(theirSchool("Ma fille va à l’école à KTH. 11 000 par mois.", place), place); assert.equal(theirSchool("我女儿在 KTH 上学", place), place);
  for (const own of ["Je travaille à KTH. Ma fille va à l’école.", "Is there a school near KTH?", "Ma fille va à l’école à Vega."]) assert.equal(theirSchool(own, place), undefined, own); assert.equal(theirSchool("L’école est à KTH.", undefined), undefined);
  const others = otherSchools(town, place); assert.deepEqual(others, ["Viktor Rydbergs Skola"]);
  for (const text of ["Votre fille va-t-elle déjà à Viktor Rydbergs Skola, ou son école est-elle vraiment à KTH ?", "La vraie question est de savoir si l’école de votre fille est bien Viktor Rydbergs Skola, ou un établissement à KTH même."]) assert.equal(doubtsSchool(text, place, others), "again", text);
  assert.equal(doubtsSchool("Oui : Street 0 est à 210 mètres de Viktor Rydbergs Skola.", place, others), "wrong");
  for (const text of ["Non, Viktor Rydbergs Skola est une autre école, celle de votre fille est à KTH.", "Combien de temps de trajet jusqu’à l’école à KTH serait acceptable ?", "Oui, avec 12 000 kr il y a plus de choix."]) assert.equal(doubtsSchool(text, place, others), undefined, text);
  const calls: any[] = [], r = await run("Et Street 0 ?", deps(fake([{ say: "Street 0 est calme. Votre fille va-t-elle à Viktor Rydbergs Skola ?", use: [["show", { answers: ["Oui", "Non"], homes: [{ id: "h0", why: "" }], learned: { daily: "École à KTH ou Viktor Rydbergs Skola", reason: "Séparation" } }]] }], calls), { load: async () => ({ market, homes: town }) }), { lang: "fr", brief: { ...startBrief(market), goTo: place }, history: [{ role: "user", text: "Ma fille va à l’école à KTH." }, { role: "assistant", text: "Bien." }] });
  assert.equal(r.text.trim(), "Street 0 est calme."); assert.equal(calls.length, 1); assert.deepEqual(r.advice!.answers, []); assert.deepEqual(r.advice!.profile, { reason: "Séparation" }); assert.match(calls[0].messages.at(-1).content, /<their_school>in KTH\. They said so themselves/);
});
test("cards without words wait, and the next round only speaks", async () => {
  const calls: any[] = [], r = await run("feng shui", deps(fake([{ use: [["show", { homes: [{ id: "h5", why: "" }], answers: ["The street", "The neighbours"] }]] }, calm], calls)));
  assert.equal(r.by, "model"); assert.equal(r.text, calm); assert.equal(calls.length, 2); assert.equal(calls[0].toolChoice, undefined); assert.deepEqual(calls[1].toolChoice, { type: "none" });
  assert.deepEqual(calls[1].messages.slice(-2).map((m: any) => m.content[0].type), ["tool_use", "tool_result"]); assert.deepEqual(r.advice!.homes.map(h => h.id), ["h5"]); assert.equal(r.advice!.answers.length, 2);
  const silent = await run("feng shui", deps(fake([{ use: [["show", { answers: ["The street"] }]] }, "Street 0 is calm."]))); assert.deepEqual(silent.advice?.answers ?? [], []);
});
test("somebody who asks about one home gets its card, and its last day in days from today", async () => {
  const town = homes.map((h, i) => i === 4 ? { ...h, access: { kind: "queue", only: [], applyBy: "2026-12-24" } } : h) as unknown as Home[], calls: any[] = [];
  const r = await run("How is Street 4?", deps(fake([{ say: calm, use: [["show", { homes: [{ id: "h5", why: "" }] }]] }], calls), { load: async () => ({ market, homes: town }) }));
  assert.deepEqual(r.advice!.homes.map(h => h.id), ["h4", "h5"]); assert.match(calls[0].messages.at(-1).content, /"lastDayToApply":"in 2 days, on 2026-12-24, and not today"/);
});
test("an address is no word that was not understood, and nobody hears about the machine", async () => {
  const calls: any[] = []; await run("Street 4 怎么样？", deps(fake(["Street 4 离大路远。"], calls)), { lang: "zh-Hans" }); const facts = calls[0].messages.at(-1).content;
  assert.match(facts, /<not_placed_yet>\[\]</); assert.match(facts, /<home_they_ask_about>\{"id":"h4"/);
  for (const text of ["Street 4 目前还没有对应到具体房源，系统无法显示它的卡片。", "The system cannot show it.", "Le système ne le trouve pas."]) assert.ok(showsMachine(text), text); for (const text of ["暖气系统是新的。", "The heating system is new."]) assert.ok(!showsMachine(text), text);
});
test("years in the queue are not asked for twice", async () => {
  for (const text of ["Avez-vous déjà des années de file d’attente, ou repartez-vous de zéro ?", "你们排队多少年了？", "How long have you been in the queue?", "¿Cuántos años llevas en la lista de espera?"]) assert.ok(asksYears(text), text); for (const text of ["Vous vivrez seule avec elle ?", "你们几个人住？", "Il faut 2 à 8 ans de file."]) assert.ok(!asksYears(text), text);
  const years = { key: "queue", years: 0, said: "zéro année" }, say = "Street 0 est calme. Avez-vous des années de file d’attente ?"; assert.equal((await run("feng shui", deps(fake([say])), { lang: "fr", brief: { ...startBrief(market), musts: [years] } })).text.trim(), "Street 0 est calme."); assert.match((await run("feng shui", deps(fake([say])), { lang: "fr" })).text, /file d’attente/);
});
test("cheaper stands next to the other price, and the largest needs both sizes", () => {
  assert.ok(comparesBlindly("Street 1 est légèrement moins cher.", "Street 0 coûte 10 667 kr.")); assert.ok(!comparesBlindly("Street 1 est légèrement moins cher, 10 449 kr.", "Street 0 coûte 10 667 kr.")); assert.ok(comparesBlindly("Street 1 est le moins cher, 10 449 kr.", "Street 0 coûte 10 667 kr."));
  assert.ok(comparesBlindly("Harrgatan 5 est le plus spacieux dans votre budget, 66 m².")); assert.ok(comparesBlindly("空间最大，但没有电梯")); assert.ok(!comparesBlindly("最大的问题是没有电梯。"));
});
test("rooms are those of the home, and money in Chinese is the money of the place", async () => {
  const flat = [{ ...homes[0], rooms: 4 }, ...homes.slice(1)] as Home[], says = (text: string, counting: Market["counts"] = "rooms") => { const book = ledger(flat, undefined, undefined, counting); book.note({ homes: [{ id: "h0", name: "Street 0", facts: "4 rooms" }] }); return book.reader()(text); };
  for (const text of ["Street 0 有三个房间。", "Street 0 a trois pièces.", "Street 0 has 4 bedrooms.", "Street 0 tiene tres estancias."]) assert.ok(!says(text), text);
  for (const text of ["Street 0 有四个房间，其中三个是卧室。", "Street 0，三间卧室。", "Street 0 a quatre pièces, dont trois chambres.", "Street 0 多出一个能关门的房间。"]) assert.ok(says(text), text);
  assert.ok(says("Street 0 has 4 bedrooms.", "bedrooms")); assert.ok(!says("Street 0 has 3 bedrooms.", "bedrooms"));
  const r = await run("风水", deps(fake([{ say: "Street 5 月租 10 500 元。", use: [["show", { homes: [{ id: "h5", why: "租金 10 500 元" }] }]] }])), { lang: "zh-Hans" }); assert.match(r.text, /10\D500 ?克朗/); assert.match(r.advice!.homes[0].why, /克朗/);
});
test("nobody is taken for a man or a woman who has not said so", async () => {
  assert.equal(withoutGuess("两人，男方和女朋友", "我和女朋友想租房"), "两人"); assert.equal(withoutGuess("两人，男方写信，女友在家办公", "我和女朋友，她在家办公"), "两人，女友在家办公"); assert.equal(withoutGuess("两人（男方和女友）", "我和女朋友"), "两人");
  assert.equal(withoutGuess("A man and his wife, one child", "my wife and I have a child"), "one child"); assert.equal(withoutGuess("Un homme et sa copine", "ma copine et moi"), "");
  for (const [line, own] of [["本人和女朋友", "我和女朋友"], ["一家三口，有子女", "我们有一个孩子"], ["Her husband works nights", "I am a woman and my husband works nights"], ["Manhattan, two people", "two of us"], ["两人，妻子怀孕", "我老婆怀孕了"], ["Vive con su novia", "vivo con mi novia"]]) assert.equal(withoutGuess(line, own), line);
  const shown = { use: [["show", { answers: ["安静"], learned: { household: "两人，男方和女朋友", daily: "女朋友在家办公" } }]] as [string, unknown][] }, calls: any[] = [];
  const r = await run("风水，我和女朋友", deps(fake([{ say: "白天吵不吵？", ...shown }], calls)), { lang: "zh-Hans" }); assert.deepEqual(r.advice!.profile, { household: "两人", daily: "女朋友在家办公" });
  assert.match(calls[0].system[0].text, /man or a woman/);
});
