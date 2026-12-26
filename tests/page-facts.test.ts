import assert from "node:assert/strict";
import { test } from "node:test";
import { checkedLabel, isClosed, monthOf, openIn } from "../components/pages/facts";
import type { Home, Market } from "../src/engine/types";

const market = { timeZone: "America/Edmonton", homes: 10, closes: [[1_000, 2], [2_000, 3]] } as unknown as Market;

test("a source that only tells the day is shown without an hour, and on that day", () => {
  for (const checkedAt of ["2026-12-21", "2026-12-21T00:00:00.000Z"]) assert.equal(checkedLabel({ checkedAt, timeZone: market.timeZone }, "en"), "21 December");
  assert.match(checkedLabel({ checkedAt: "2026-12-22T13:59:52.636Z", timeZone: "Europe/Stockholm" }, "en"), /22 December.*14:59/);
});
test("homes that closed since the last check are not counted", () => {
  assert.deepEqual([500, 1_500, 2_500].map(now => openIn(market, now)), [10, 8, 5]);
  assert.equal(openIn({ ...market, closes: undefined }, 2_500), 10);
});
test("a month that is more than the rent says what is in it", () => {
  const place = { currency: "USD", locale: "en-US", timeZone: "America/New_York" } as unknown as Market, home = (tenure: string) => ({ tenure, price: 1962 }) as unknown as Home;
  const rent = { id: "rent", label: "房租", amount: 1962 } as const, pass = { id: "transit", label: "交通月票", amount: 152, estimate: true } as const;
  assert.deepEqual(monthOf(home("rent"), { total: 2114, parts: [rent, pass] }, place, "zh-Hans"), ["房租 $1,962", "交通月票 $152（估算）"]);
  assert.deepEqual(monthOf(home("rent"), { total: 1962, parts: [rent] }, place, "zh-Hans"), []); assert.deepEqual(monthOf(home("buy"), { total: 2114, parts: [rent, pass] }, place, "en"), []);
});
test("the last day to apply counts to its end, in the time of the place", () => {
  const home = (applyBy: string) => ({ access: { kind: "queue", only: [], applyBy } }) as unknown as Home, day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  assert.equal(isClosed(home(day(Date.now() - 3 * 864e5)), market), true);
  assert.equal(isClosed(home(day(Date.now() + 2 * 864e5)), market), false);
});
