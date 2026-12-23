import test from "node:test";
import assert from "node:assert/strict";
import type { Plan } from "../src/engine/types";
import { direction, hoursOn, litSides, measureSky, measureSun, shadowsOf, sidesOf, sunAt, DAYS } from "../src/sun";

const near = (actual: number, expected: number, within: number, what?: string) => assert.ok(Math.abs(actual - expected) <= within, `${what ?? ""} ${actual} is not within ${within} of ${expected}`);
const box = (x: number, y: number, w: number, d: number) => [x - w, y - d, x + w, y - d, x + w, y + d, x - w, y + d];
const home = { h: 150, p: box(0, 0, 100, 60) };
const open: Plan = { at: [59.33, 18.07], home: 0, buildings: [home], roads: [], green: [], water: [] };
const side = (plan: Plan, azimuth: number) => sidesOf(plan).find(s => s.azimuth === azimuth)!;

test("the sun stands where almanacs say", () => {
  // Solar noon in Stockholm: 90 - 59.33 +- 23.44 degrees high, due south.
  const june = sunAt([59.33, 18.07], new Date("2026-06-21T10:49:00Z")), december = sunAt([59.33, 18.07], new Date("2026-12-21T10:46:00Z"));
  near(june.altitude, 54.1, .3); near(june.azimuth, 180, 1.5); near(december.altitude, 7.2, .3); near(december.azimuth, 180, 1.5);
  // Boston, 21 March 2026 at 16:49 UTC, close to solar noon.
  near(sunAt([42.36, -71.06], new Date("2026-03-21T16:51:00Z")).altitude, 48, .6);
  assert.ok(sunAt([59.33, 18.07], new Date("2026-12-21T20:00:00Z")).altitude < 0);
});

test("a building has a side for each way its walls face", () => {
  assert.deepEqual(sidesOf(open).map(s => s.azimuth).sort((a, b) => a - b), [0, 90, 180, 270]);
  const reversed = { ...open, buildings: [{ h: 150, p: [-100, 60, 100, 60, 100, -60, -100, -60] }] };
  assert.deepEqual(sidesOf(reversed).map(s => s.azimuth).sort((a, b) => a - b), [0, 90, 180, 270], "whichever way the outline was drawn");
  assert.deepEqual([0, 44, 135, 180, 250, 350].map(a => direction(a)), ["north", "north-east", "south-east", "south", "west", "north"]);
});

test("a wall shared with the house next door is not a side", () => {
  const row: Plan = { ...open, buildings: [home, { h: 150, p: box(203, 0, 100, 60) }, { h: 150, p: box(-260, 0, 100, 60) }] };
  assert.deepEqual(sidesOf(row).map(s => s.azimuth).sort((a, b) => a - b), [0, 180, 270], "30 cm away is the same row, 6 m away is a street");
});

test("open ground gets the whole day in the south and almost nothing in the north", () => {
  const sun = measureSun(open, 2), of = (azimuth: number) => sun.sides.find(s => s.azimuth === azimuth)!;
  near(of(180).march, 11, .8); near(of(180).december, 4, .9); assert.ok(of(0).march < .5 && of(0).december === 0);
  assert.ok(of(0).june > 3, "midsummer mornings and evenings reach the north side this far up");
  near(of(90).morning, 4.5, .5, "sunrise to 11"); near(of(270).evening, 2.6, .5, "15 to sunset"); assert.ok(of(90).evening < .3 && of(270).morning < .3);
  assert.equal(measureSky(open, 2), 1); assert.equal(sun.assumed, false);
});

test("what stands in front matters, and climbing above it helps", () => {
  const shaded: Plan = { ...open, buildings: [home, { h: 240, p: box(0, -260, 300, 60), a: 1 }] };
  const low = hoursOn(shaded, side(shaded, 180), 0, DAYS.march).all, high = hoursOn(shaded, side(shaded, 180), 7, DAYS.march).all;
  assert.ok(low < 5 && high > 10, `${low} and ${high}`);
  assert.ok(measureSky(shaded, 0)! < measureSky(shaded, 7)!); assert.equal(measureSun(shaded, 0).assumed, true);
  assert.ok(measureSun(shaded, 0).sides.find(s => s.azimuth === 0)!.june > 3, "a tower in the south does not touch the north side");
});

test("the wings of the same building shade its own courtyard", () => {
  // A U open to the north: the inner wall faces north, the wings stand east and west of the yard.
  const u: Plan = { ...open, buildings: [{ h: 200, p: [-200, -200, 200, -200, 200, 200, 120, 200, 120, -100, -120, -100, -120, 200, -200, 200] }] };
  const inner = sidesOf(u).find(s => s.azimuth === 90)!; // walls facing east: the outer one and the one inside the yard
  assert.ok(hoursOn(u, inner, 0, DAYS.march).all < hoursOn(open, side(open, 90), 0, DAYS.march).all);
});

test("shadows point away from the sun and grow as it sinks", () => {
  const patches = shadowsOf(open, { azimuth: 180, altitude: 45 }), tops = patches.flat().map(p => p[1]);
  near(Math.max(...tops), 60 + 150, .01, "north of the building by its own height"); assert.equal(Math.min(...tops), -60);
  const turns = patches.map(p => p.reduce((sum, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return sum + x * v - u * y; }, 0)); assert.ok(turns.every(t => t >= 0), "every patch turns the same way");
  assert.equal(shadowsOf(open, { azimuth: 180, altitude: -2 }).length, 0);
  assert.ok(Math.hypot(...shadowsOf(open, { azimuth: 90, altitude: 1 })[0][2]) < 3000, "low suns do not draw to infinity");
  assert.deepEqual(litSides(open, 1, { azimuth: 135, altitude: 20 }).map(s => s.azimuth).sort((a, b) => a - b), [90, 180]);
});
