import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { apply, commonTo, decide, read, startBrief, type Home, type Market } from "../src/engine";
import { ENOUGH, examples } from "../src/engine/examples";
import { langs } from "../src/i18n";
import { messages } from "../src/messages";

const json = (name: string) => JSON.parse(readFileSync(`public/markets/${name}.json`, "utf8")), index = json("index") as Market[];
test("every example on the start page finds homes, in every city and language", () => {
  for (const { id } of index) {
    const { market, homes } = json(id) as { market: Market; homes: Home[] }, now = new Date(market.checkedAt);
    if (existsSync(`public/markets/${id}-addresses.json`)) { const travel = json(`${id}-addresses`); for (const home of homes) if (home.at) home.travel = travel.at[home.at.map(n => n.toFixed(5)).join()]?.minutes; }
    const prices = homes.flatMap(h => h.tenure === "rent" && h.price ? [h.price] : []).sort((a, b) => a - b), limits = commonTo(homes).includes("income") && homes.some(h => h.access.income?.length);
    for (const lang of langs) {
      const offered = examples(messages[lang], lang, market, homes, prices[prices.length >> 1], limits, now);
      assert.equal(new Set(offered).size, offered.length); assert.ok(offered.length >= 2, `${id} ${lang}: ${offered}`);
      for (const text of offered) {
        const brief = startBrief(market), heard = read(text, { brief, market, markets: index, homes, lang });
        assert.deepEqual(heard.leftover, [], text); assert.ok(!heard.changes.some(c => c.do === "market"), text);
        assert.ok(decide(apply(brief, heard.changes), homes, market, now, lang).ranked.length >= ENOUGH, `${id}: ${text}`);
      }
    }
  }
});
