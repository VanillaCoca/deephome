/**
 * Where the sun is, and what it reaches between real buildings. The market data and the drawings use this same file,
 * so a number and a picture can never disagree. Angles are in degrees, azimuth clockwise from north. Plans are in
 * decimetres, x east and y north (see src/engine/types.ts).
 */
import type { LatLon, Plan, Sun } from "../engine/types";
import type { Lang } from "../i18n";

const rad = Math.PI / 180;
const FLOOR = 30; // decimetres from one floor to the next
const EYE = 15; // the middle of a window above its floor
const LOWEST = 3; // below this the sun is lost in haze and terrain

export interface SunPosition { azimuth: number; altitude: number }

/** Position from latitude, declination and the hour angle, where 0 is solar noon and 15 degrees is an hour. */
function position(latitude: number, declination: number, hourAngle: number): SunPosition {
  const [lat, dec, angle] = [latitude * rad, declination * rad, hourAngle * rad];
  const altitude = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(angle));
  const azimuth = Math.atan2(-Math.sin(angle) * Math.cos(dec), Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(angle));
  return { azimuth: (azimuth / rad + 360) % 360, altitude: altitude / rad };
}
const dayOfYear = (date: Date) => (Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - Date.UTC(date.getUTCFullYear(), 0, 0)) / 864e5;
/** Declination and the equation of time (minutes) for a day of the year, after Spencer. */
function season(day: number) {
  const g = 2 * Math.PI * (day - 1) / 365;
  const declination = (0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g)) / rad;
  const equation = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  return { declination, equation };
}
/** The sun over a place at a moment. */
export function sunAt([lat, lon]: LatLon, when: Date): SunPosition {
  const { declination, equation } = season(dayOfYear(when));
  const minutes = when.getUTCHours() * 60 + when.getUTCMinutes() + when.getUTCSeconds() / 60 + equation + 4 * lon;
  return position(lat, declination, minutes / 4 - 180);
}

export type Point = [x: number, y: number];
export const corners = (outline: number[]): Point[] => Array.from({ length: outline.length / 2 }, (_, i) => [outline[2 * i], outline[2 * i + 1]]);
const heading = (azimuth: number): Point => [Math.sin(azimuth * rad), Math.cos(azimuth * rad)];
const turn = (a: number, b: number) => Math.abs((a - b + 540) % 360 - 180);
const area = (points: Point[]) => points.reduce((sum, [x, y], i) => { const [u, v] = points[(i + 1) % points.length]; return sum + x * v - u * y; }, 0) / 2;

const within = (p: number[], x: number, y: number) => {
  let inside = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) inside = !inside;
  return inside;
};
export interface Side { azimuth: number; length: number; at: Point[] }
/** The sides of the home's building that windows look out from, longest first, each with a few points to look from. */
export function sidesOf(plan: Plan): Side[] {
  let points = corners(plan.buildings[plan.home].p);
  if (area(points) < 0) points = points.reverse(); // counter-clockwise, so the outside is to the right of every wall
  const walls = points.map(([x, y], i) => {
    const [u, v] = points[(i + 1) % points.length], length = Math.hypot(u - x, v - y);
    return { azimuth: (Math.atan2(v - y, -(u - x)) / rad + 360) % 360, length, from: [x, y] as Point, to: [u, v] as Point };
  }).filter(({ azimuth, length, from, to }) => {
    // A wall shared with the house next door has no windows.
    const [dx, dy] = heading(azimuth), shared = [.2, .5, .8].filter(k => plan.buildings.some((b, i) => i !== plan.home && within(b.p, from[0] + (to[0] - from[0]) * k + dx * 12, from[1] + (to[1] - from[1]) * k + dy * 12)));
    return length > 8 && shared.length < 2;
  });
  const sides: { azimuth: number; walls: typeof walls }[] = [];
  for (const wall of [...walls].sort((a, b) => b.length - a.length)) {
    const same = sides.find(side => turn(side.azimuth, wall.azimuth) < 30);
    if (same) same.walls.push(wall); else sides.push({ azimuth: wall.azimuth, walls: [wall] });
  }
  const around = walls.reduce((sum, wall) => sum + wall.length, 0);
  return sides.map(side => {
    const length = side.walls.reduce((sum, wall) => sum + wall.length, 0), [dx, dy] = heading(side.azimuth);
    const at = side.walls.slice(0, 3).flatMap(({ from, to }) => [.2, .5, .8].map((k): Point => [from[0] + (to[0] - from[0]) * k + dx * 3, from[1] + (to[1] - from[1]) * k + dy * 3]));
    return { azimuth: Math.round(side.azimuth), length, at };
  }).filter(side => side.length > around * .12).sort((a, b) => b.length - a.length).slice(0, 4);
}

/** How steeply one has to look up, as a tangent, to see over everything in one direction. */
function horizon(plan: Plan, [x, y]: Point, height: number, azimuth: number) {
  const [dx, dy] = heading(azimuth); let steepest = 0;
  for (const building of plan.buildings) {
    const above = building.h - height; if (above <= 0) continue;
    const p = building.p; let nearest = Infinity;
    for (let i = 0, n = p.length; i < n; i += 2) {
      const ax = p[i] - x, ay = p[i + 1] - y, bx = p[(i + 2) % n] - x, by = p[(i + 3) % n] - y;
      const left = ax * dy - ay * dx, right = bx * dy - by * dx; // on which side of the line of sight each corner lies
      if (left > 0 === right > 0) continue;
      const k = left / (left - right), along = (ax + (bx - ax) * k) * dx + (ay + (by - ay) * k) * dy;
      if (along > .5 && along < nearest) nearest = along;
    }
    if (nearest < Infinity) steepest = Math.max(steepest, above / nearest);
  }
  return steepest;
}
const heightOf = (floor: number) => Math.max(0, floor) * FLOOR + EYE;

const STEP = 2.5; // degrees of hour angle: ten minutes
/** Hours of direct sun on a clear day, and how many of them fall before 11 and after 15 solar time. */
export function hoursOn(plan: Plan, side: Side, floor: number, day: number) {
  const { declination } = season(day), height = heightOf(floor); let all = 0, morning = 0, evening = 0;
  for (let angle = -180; angle < 180; angle += STEP) {
    const sun = position(plan.at[0], declination, angle);
    if (sun.altitude < LOWEST || turn(sun.azimuth, side.azimuth) > 87) continue;
    const slope = Math.tan(sun.altitude * rad), seen = side.at.filter(point => horizon(plan, point, height, sun.azimuth) < slope).length / side.at.length;
    const hours = seen * STEP / 15; all += hours;
    if (angle < -15) morning += hours; else if (angle > 45) evening += hours;
  }
  return { all, morning, evening };
}
const tenth = (value: number) => Math.round(value * 10) / 10;
export const DAYS = { december: 355, march: 79, june: 172 };

/** Everything the engine needs to know about light in a home on this floor. */
export function measureSun(plan: Plan, floor: number): Sun {
  return {
    sides: sidesOf(plan).map(side => {
      const march = hoursOn(plan, side, floor, DAYS.march);
      return { azimuth: side.azimuth, december: tenth(hoursOn(plan, side, floor, DAYS.december).all), march: tenth(march.all), june: tenth(hoursOn(plan, side, floor, DAYS.june).all), morning: tenth(march.morning), evening: tenth(march.evening) };
    }),
    assumed: plan.buildings.some(building => building.a),
  };
}
/** Share of the sky a window sees above the roofs, averaged over the building's sides. 1 is an open field. */
export function measureSky(plan: Plan, floor: number) {
  const sides = sidesOf(plan), height = heightOf(floor); let sum = 0, count = 0;
  for (const side of sides) for (const point of side.at) for (let turnBy = -75; turnBy <= 75; turnBy += 15) { sum += 1 - Math.sin(Math.atan(horizon(plan, point, height, side.azimuth + turnBy))); count++; }
  return count ? Math.round(sum / count * 100) / 100 : undefined;
}

/** The shadows a sun throws, as four-cornered patches to fill together with the buildings. */
export function shadowsOf(plan: Plan, sun: SunPosition, longest = 2600): Point[][] {
  if (sun.altitude <= .5) return [];
  const reach = 1 / Math.tan(sun.altitude * rad), [dx, dy] = heading(sun.azimuth + 180);
  return plan.buildings.flatMap(building => {
    const length = Math.min(longest, building.h * reach), points = corners(building.p);
    return points.map(([x, y], i): Point[] => {
      const [u, v] = points[(i + 1) % points.length], patch: Point[] = [[x, y], [u, v], [u + dx * length, v + dy * length], [x + dx * length, y + dy * length]];
      return area(patch) < 0 ? patch.reverse() : patch; // all turn the same way, so patches that overlap never cancel out
    });
  });
}
/** Which sides of the home are in the sun at this moment, seen from a floor. */
export const litSides = (plan: Plan, floor: number, sun: SunPosition) => sidesOf(plan).filter(side => sun.altitude > LOWEST && turn(sun.azimuth, side.azimuth) < 87
  && side.at.filter(point => horizon(plan, point, heightOf(floor), sun.azimuth) < Math.tan(sun.altitude * rad)).length * 2 > side.at.length);

const directions: Record<Lang, string[]> = {
  en: ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"],
  "zh-Hans": ["北", "东北", "东", "东南", "南", "西南", "西", "西北"],
  "zh-Hant": ["北", "東北", "東", "東南", "南", "西南", "西", "西北"],
  fr: ["nord", "nord-est", "est", "sud-est", "sud", "sud-ouest", "ouest", "nord-ouest"],
  es: ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"],
};
/** The bare word, "south-west". For "the south-west side" see sideName in engine/words. */
export const direction = (azimuth: number, lang: Lang = "en") => directions[lang][Math.round(azimuth / 45) % 8];
