import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import type { Home, Market, Plan, Plans, Travel } from "../src/engine/types";
import { build, light } from "../scripts/markets/build";
import { noiseOf } from "../scripts/markets/geometry";
import { MARKETS, type MarketPlan } from "../scripts/markets/markets";
import { includedIn } from "../scripts/markets/sources/uppsala";
import { incomeOf } from "../scripts/markets/sources/newyork";
import { dayOf } from "../scripts/markets/sources/gothenburg";
import { endOfDay } from "../scripts/markets/sources/time";
import { areaOf, clipLine, clipRing, inside, metresBetween, simplifyRing, withCourtyards } from "../scripts/markets/space";
import { journeys, timesTo, travel, type Network } from "../scripts/markets/travel";
import { check } from "../scripts/markets/validate";
import type { Point } from "../src/sun";

const read = <T>(name: string): T => JSON.parse(readFileSync(`public/markets/${name}.json`, "utf8"));
const index = read<Market[]>("index"), files = index.map(({ id }) => ({ id, ...read<{ market: Market; homes: Home[] }>(id), plans: read<Plans>(`${id}-plans`), travel: read<Travel>(`${id}-addresses`) }));

/* ------------------------------------------------------------------ the published files */

test("every market passes its own checks and agrees with the index", () => {
  assert.ok(files.length >= 1);
  for (const { id, market, homes, plans } of files) {
    assert.deepEqual(check(MARKETS[id], market, homes, plans), [], id);
    assert.deepEqual(index.find(entry => entry.id === id), market);
    assert.ok(market.places.length >= 40, `${id} has ${market.places.length} places`);
    assert.equal(new Set(market.places.map(place => place.name)).size, market.places.length, `${id} names a place twice`);
    for (const home of homes) if (home.expiresAt) assert.ok(Date.parse(home.expiresAt) > Date.parse(market.checkedAt), `${home.id} had expired`);
    for (const measure of market.measures) assert.ok(homes.filter(home => home.place[measure] !== undefined).length >= homes.length / 2, `${id} promises ${measure}`);
  }
});

test("files stay small enough to load", () => {
  for (const { id } of files) {
    assert.ok(readFileSync(`public/markets/${id}-plans.json`).length < 1.6e6, `${id} plans`);
    assert.ok(readFileSync(`public/markets/${id}.json`).length < 9e5, id);
  }
});

test("travel times line up with the places of the market", () => {
  for (const { id, market, homes, travel } of files) {
    if (!travel.to.length) continue;
    assert.deepEqual(travel.to, [market.centre, ...market.places].map(place => place.name), id);
    for (const { minutes } of Object.values(travel.at)) assert.equal(minutes.length, travel.to.length);
    for (const home of homes) if (home.at && home.place.transit) assert.equal(travel.at[home.at.map(v => v.toFixed(5)).join()].minutes[0], home.place.transit.toCentre, home.id);
  }
});

test("a higher floor sees more sky and at least as much sun", () => {
  let better = 0, plans = 0;
  for (const plan of files.flatMap(file => Object.values(file.plans)).slice(0, 60)) {
    if (plan.buildings[plan.home].h < 150) continue;
    const [low, high] = [light(0, plan), light(4, plan)], sum = (place: typeof low) => place.sun!.sides.reduce((total, side) => total + side.march, 0);
    if (!low.sun || !high.sun) continue;
    plans++; assert.ok(high.sky! >= low.sky!); assert.ok(sum(high) >= sum(low) - .01); if (sum(high) > sum(low) + .3) better++;
  }
  assert.ok(plans > 5 && better > plans / 3, `${better} of ${plans}`);
});

test("the side that faces south gets more winter sun than the side that faces north", () => {
  const sides = files.flatMap(file => file.homes).flatMap(home => home.place.sun?.sides ?? []), mean = (list: typeof sides) => list.reduce((sum, side) => sum + side.december, 0) / list.length;
  assert.ok(mean(sides.filter(side => Math.abs(side.azimuth - 180) < 45)) > 5 * mean(sides.filter(side => side.azimuth < 45 || side.azimuth > 315)));
});

/* ------------------------------------------------------------------ one day after another */

const square = (x: number, y: number, half: number) => [x - half, y - half, x + half, y - half, x + half, y + half, x - half, y + half];
const clip: Plan = { at: [59.3, 18], home: 0, buildings: [{ h: 150, p: square(0, 0, 80) }], roads: [], green: [], water: [] };

test("homes that ended leave, the others keep their id and their measures, and a source that fails takes nothing away", async () => {
  const out = mkdtempSync(join(tmpdir(), "market-")), later = new Date(Date.now() + 864e5).toISOString(), over = new Date(Date.now() - 1000).toISOString();
  const home = (id: string, expiresAt: string): Home => ({ id, market: "test", title: id, area: "A", city: "B", tenure: "rent", price: 9000, includes: [], rooms: 2, size: 50, floor: 2, floors: null, year: null, features: {}, access: { kind: "queue", only: [] }, at: [59.3, 18], url: "https://example.org/", checkedAt: "2026-01-01T00:00:00.000Z", expiresAt, place: { noise: { level: .3 }, grocery: { name: "Shop", metres: 200 } } });
  let answer = () => [home("a", later), home("b", over), home("c", later)];
  const plan = { ...MARKETS.stockholm, id: "test", places: [], read: async () => answer().map(({ place: _, market: __, checkedAt: ___, ...listed }) => listed) } satisfies MarketPlan;
  const market = { id: "test", checkedAt: "2026-01-01T00:00:00.000Z" };
  try {
    writeFileSync(join(out, "test.json"), JSON.stringify({ market, homes: [home("a", later), home("b", over)] }));
    writeFileSync(join(out, "test-plans.json"), JSON.stringify({ "59.30000,18.00000": clip }));
    const first = await build(plan, { out }), saved = () => JSON.parse(readFileSync(join(out, "test.json"), "utf8")) as { market: Market; homes: Home[] };
    assert.equal(first.failed, undefined);
    assert.deepEqual(saved().homes.map(h => h.id), ["a", "c"]);
    assert.ok(saved().homes.every(h => h.place.noise?.level === .3 && h.place.grocery?.name === "Shop" && h.place.sun && h.plan));
    const checked = saved().market.checkedAt;
    answer = () => { throw new Error("answered 403"); };
    const second = await build(plan, { out });
    assert.match(second.failed!, /403/); assert.equal(saved().market.checkedAt, checked); assert.deepEqual(saved().homes.map(h => h.id), ["a", "c"]);
  } finally { rmSync(out, { recursive: true, force: true }); }
});

/* ------------------------------------------------------------------ the parts */

test("noise falls with distance, with floors above a barrier it rises, and calm is calm", () => {
  const road = (metres: number, behind = 0) => noiseOf([{ level: 75, metres, behind, name: "Road" }], 1)!.level;
  assert.ok(road(10) > road(100) && road(100) > road(400)); assert.ok(road(50) > road(50, 15));
  const behind = [{ level: 78, metres: 80, behind: 12 }]; assert.ok(noiseOf(behind, 7)!.level > noiseOf(behind, 1)!.level);
  assert.equal(noiseOf([], 1)!.level, 0);
});

test("only a plain statement about the rent counts as included", () => {
  assert.deepEqual(includedIn("Inkl värme och vatten"), ["heat", "water"]);
  assert.deepEqual(includedIn("Värme och kallvatten ingår. Varmvatten och el debiteras efter förbrukning."), ["heat"]);
  assert.deepEqual(includedIn("El, värme och vatten ingår ej."), []);
  assert.deepEqual(includedIn("Exkl; Varmvatten & El"), []);
  assert.deepEqual(includedIn(null), []);
});

test("income bands, deadlines and closing times are read exactly", () => {
  assert.deepEqual(incomeOf("<table><tr><td>1 people<hr></td></tr><tr><tr><td>2 people<hr></td></tr></table>", "<table><tr><td>$32,263.00-$47,520.00<hr></td></tr><tr><td>$32,263.00-$54,280.00<hr></td></tr></table>"),
    [{ people: 1, least: 32263, most: 47520, per: "year" }, { people: 2, least: 32263, most: 54280, per: "year" }]);
  assert.equal(incomeOf("<td>1 people</td>", ""), undefined);
  assert.equal(dayOf("4 januari", "2026-12-22"), "2027-01-04"); assert.equal(dayOf("23 december", "2026-12-22"), "2026-12-23"); assert.equal(dayOf("snarast", "2026-12-22"), undefined);
  assert.equal(endOfDay("2027-01-03", "Europe/Stockholm"), "2027-01-03T22:59:59Z"); assert.equal(endOfDay("2027-07-03", "Europe/Stockholm"), "2027-07-03T21:59:59Z"); assert.equal(endOfDay("2026-12-22", "America/New_York"), "2026-12-23T04:59:59Z");
});

test("outlines are clipped, simplified and joined with their courtyards", () => {
  const box: Point[] = [[0, 0], [20, 0], [20, 20], [0, 20]], yard: Point[] = [[5, 5], [15, 5], [15, 15], [5, 15]];
  assert.equal(areaOf(clipRing(box, 10)), 100);
  assert.equal(areaOf(withCourtyards(box, [yard])), 300); assert.equal(inside(withCourtyards(box, [yard]), [10, 10]), false); assert.equal(inside(withCourtyards(box, [yard]), [2, 10]), true);
  assert.equal(simplifyRing([[0, 0], [10, .1], [20, 0], [20, 20], [0, 20]], .5).length, 4);
  assert.deepEqual(clipLine([[-20, 0], [20, 0]], 10), [[[-10, 0], [10, 0]]]);
  assert.ok(Math.abs(metresBetween([59.3308, 18.0592], [59.3498, 18.0707]) - 2215) < 20);
});

test("a journey is the walk, the wait, the ride and the walk at the end", () => {
  // One line every ten minutes from A to B, 20 minutes, and a walk of about 220 metres at each end.
  const stops = [{ name: "A", at: [59.302, 18] as [number, number], area: "a" }, { name: "B", at: [59.4, 18] as [number, number], area: "b" }], rides: number[][] = [];
  for (let t = 7 * 3600; t < 9 * 3600; t += 600) rides.push([0, 1, t, t + 1200, rides.length]);
  rides.reverse(); const column = (i: number) => Int32Array.from(rides, r => r[i]);
  const net: Network = { stops, trips: rides.length, rides: { from: column(0), to: column(1), leave: column(2), arrive: column(3), trip: column(4), mode: new Uint8Array(rides.length) } };
  const to = [{ name: "Centre", at: [59.402, 18] as [number, number] }], table = { day: "", feeds: [], to, ...travel(net, to) }, [way] = journeys(table, [59.3, 18]);
  assert.equal(table.stops[way.stop][0], "A"); assert.ok(way.minutes >= 30 && way.minutes <= 44, String(way.minutes));
  assert.ok(timesTo(net, [[], []], to[0].at).results[0][0] > 0);
  const [near] = journeys(table, [59.4015, 18]); assert.ok(near.minutes <= 2); // walking all the way
});
