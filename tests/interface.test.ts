/** What the search page decides without a browser: what leaves it, and how a home's page writes facts, months and names. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { monthLabel, unbroken, underName } from "../components/pages/facts";
import { historyOf, type Turn } from "../components/search/store";
import { apply, decide, startBrief } from "../src/engine";
import type { Home, Market } from "../src/engine/types";
import { langs } from "../src/i18n";
import { messages } from "../src/messages";

const said = (text: string): Turn => ({ id: text, kind: "said", text }), reply = (text: string): Turn => ({ id: text, kind: "reply", draft: 0, reply: { text, offers: [] }, steps: [] });

test("an income or an unfair wish from an earlier turn stays in the browser", () => {
  const turns = [said("Quiet, under 12 000"), reply("Two homes fit."), said("We earn 45 000 a month"), said("No immigrants nearby"), { id: "r", kind: "result", version: "v" } as Turn, said("With a lift")];
  assert.deepEqual(historyOf(turns), [{ role: "user", text: "Quiet, under 12 000" }, { role: "assistant", text: "Two homes fit." }, { role: "user", text: "With a lift" }]);
  assert.equal(historyOf(Array.from({ length: 30 }, (_, i) => said(`Floor ${i}`))).length, 12);
});
test("the month of a picture is written out in every language", () => {
  assert.deepEqual(langs.map(lang => monthLabel("2025-07", lang)), ["July 2025", "2025 年 7 月", "2025 年 7 月", "juillet 2025", "julio de 2025"]);
  assert.equal(monthLabel("2025-12-31", "en"), "December 2025");
  for (const lang of langs) assert.doesNotMatch(messages[lang].home.streetNotice(monthLabel("2025-07", lang)), /2025-07|undefined/);
});
test("a fact does not repeat the name it stands under", () => {
  assert.equal(underName("安静", "安静，离铁轨 280 米"), "离铁轨 280 米");
  assert.equal(underName("Calme", "Calme, à 280 m de la voie ferrée"), "à 280 m de la voie ferrée");
  for (const [name, fact] of [["Quiet", "Calm, 280 m from the railway"], ["安静", "安静"], ["空间", "33 m²"], ["Space", "Spacious, 90 m²"]]) assert.equal(underName(name, fact), fact);
});
test("a name with a hyphen stays on one line and reads the same", () => {
  assert.equal(unbroken("T-Centralen").replaceAll("\u2060", ""), "T-Centralen");
  assert.ok(unbroken("T-Centralen").includes("-\u2060C"));
});
test("wishes go along to a home in another city, and its score comes from there", () => {
  const { homes, market } = JSON.parse(readFileSync("public/markets/helsinki.json", "utf8")) as { homes: Home[]; market: Market }, stockholm = { id: "stockholm" } as Market;
  const here = apply(startBrief(stockholm), [{ do: "budget", amount: 12_000, said: "12 000" }, { do: "aim", aim: { id: "quiet", weight: .7, said: "quiet" } }]), there = apply(here, [{ do: "market", market: market.id }]);
  const { ranked } = decide(there, homes, market, new Date(market.checkedAt));
  assert.equal(there.budget, undefined);
  assert.ok(ranked.length && ranked.every(r => r.reasons.some(reason => reason.aim === "quiet")));
});
