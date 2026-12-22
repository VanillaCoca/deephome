/**
 * From raw map features (overture.py) to the plan around a home and the facts of its address. README.md explains every
 * formula in plain words.
 */
import { createReadStream, existsSync } from "node:fs";
import { createInterface } from "node:readline";
import type { LatLon, Measures, Near, Plan } from "../../src/engine/types";
import type { Point } from "../../src/sun";
import { areaOf, around, clipLine, clipRing, crosses, degree, inside, metresBetween, nearestOf, simplify, simplifyRing, withCourtyards } from "./space";

export const HALF = 110; // metres from the middle of a plan to its edge
const STOREY = 3;

export interface Feature {
  id: string; type: string; at: any; name?: string; subtype?: string; class?: string; category?: string; brand?: string; status?: string; confidence?: number;
  height?: number; floors?: number; flags?: string | { values?: string[]; between?: [number, number] }[] | null;
  box: [west: number, south: number, east: number, north: number];
}
export type Theme = "building" | "building_part" | "segment" | "place" | "land_use" | "land" | "water";
export type Raw = Record<Theme, Feature[]>;
const THEMES: Theme[] = ["building", "building_part", "segment", "place", "land_use", "land", "water"];

function boxOf(at: any, box: Feature["box"] = [Infinity, Infinity, -Infinity, -Infinity]): Feature["box"] {
  if (typeof at[0] === "number") { box[0] = Math.min(box[0], at[0]); box[1] = Math.min(box[1], at[1]); box[2] = Math.max(box[2], at[0]); box[3] = Math.max(box[3], at[1]); } else for (const part of at) boxOf(part, box);
  return box;
}
export async function readRaw(folder: string): Promise<Raw> {
  const raw = Object.fromEntries(THEMES.map(theme => [theme, []])) as unknown as Raw;
  for (const theme of THEMES) {
    if (!existsSync(`${folder}/${theme}.jsonl`)) throw new Error(`${folder}/${theme}.jsonl is missing`);
    for await (const line of createInterface({ input: createReadStream(`${folder}/${theme}.jsonl`) })) { const feature = JSON.parse(line); if (feature.at) raw[theme].push({ ...feature, box: boxOf(feature.at) }); }
  }
  return raw;
}
const close = (features: Feature[], at: LatLon, metres: number) => {
  const [north, east] = degree(at[0]), dy = metres / north, dx = metres / east;
  return features.filter(({ box }) => box[0] < at[1] + dx && box[2] > at[1] - dx && box[1] < at[0] + dy && box[3] > at[0] - dy);
};
const rings = (feature: Feature): number[][][][] => feature.type === "Polygon" ? [feature.at] : feature.type === "MultiPolygon" ? feature.at : [];
const lines = (feature: Feature): number[][][] => feature.type === "LineString" ? [feature.at] : feature.type === "MultiLineString" ? feature.at : [];
const open = (ring: Point[]) => ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring.slice(0, -1) : ring;

interface Block { id: string; outline: Point[]; plain: Point[]; area: number; height?: number }
const LEAST_ROOM = 40; // square metres of building that one home takes at the very least
const SMALL = 60, LARGE = 250; // square metres: below is a shed or a garage, above is more than a house
/** Published height, or published floors at three metres each. */
const known = (feature: Feature) => feature.height && feature.height > 2 && feature.height < 400 ? feature.height : feature.floors && feature.floors < 120 ? feature.floors * STOREY : undefined;

/** What heights are usual here, for buildings nobody has measured. */
export class Heights {
  private blocks: { at: LatLon; area: number; height: number }[] = [];
  constructor(raw: Raw, private usual: { house: number; block: number }) {
    for (const feature of raw.building) {
      const height = known(feature); if (!height) continue;
      const at: LatLon = [(feature.box[1] + feature.box[3]) / 2, (feature.box[0] + feature.box[2]) / 2], plane = around(at);
      this.blocks.push({ at, height, area: rings(feature).reduce((sum, [outer]) => sum + Math.abs(areaOf(open(outer.map(plane)))), 0) });
    }
  }
  /** The median of at least three known buildings of the same kind, first in the same clip, then in the district. */
  guess(at: LatLon, area: number) {
    if (area < SMALL) return STOREY;
    const alike = this.blocks.filter(block => area < LARGE ? block.area >= SMALL && block.area < LARGE : block.area >= LARGE);
    for (const reach of [150, 600]) {
      const near = alike.filter(block => metresBetween(block.at, at) < reach).map(block => block.height).sort((a, b) => a - b);
      if (near.length >= 3) return near[near.length >> 1];
    }
    return area < LARGE ? this.usual.house : this.usual.block;
  }
}

/** The stretches of a road or a railway that are above ground. */
function surface(feature: Feature): number[][][] {
  const flags = typeof feature.flags === "string" ? JSON.parse(feature.flags) : feature.flags;
  const hidden = (flags ?? []).filter((flag: any) => flag?.values?.some((v: string) => ["is_tunnel", "is_covered", "is_abandoned", "is_disused", "is_under_construction"].includes(v))).map((flag: any) => flag.between ?? [0, 1]) as [number, number][];
  if (!hidden.length) return lines(feature);
  return lines(feature).flatMap(line => {
    const lengths = line.map((p, i) => i ? Math.hypot((p[0] - line[i - 1][0]) * .5, p[1] - line[i - 1][1]) : 0), whole = lengths.reduce((a, b) => a + b, 0) || 1;
    const parts: number[][][] = []; let part: number[][] = [], along = 0;
    line.forEach((p, i) => { const before = along; along += lengths[i]; const middle = (before + along) / 2 / whole; if (i && hidden.some(([a, b]) => middle > a && middle < b)) { if (part.length > 1) parts.push(part); part = []; } part.push(p); });
    if (part.length > 1) parts.push(part);
    return parts;
  });
}

const flat = (points: Point[]) => points.flatMap(([x, y]) => [Math.round(x * 10), Math.round(y * 10)]);

export interface Hints {
  /** The highest floor on offer. */
  floor?: number;
  /** Homes on offer in one building. A cottage on the map cannot hold them, so the map still shows what stood there before. */
  units?: number;
  /** Metres from the published coordinate to the wall of the building it means. */
  within?: number;
}
export interface Clip { buildings: Plan["buildings"]; home: number; plan?: Plan }
/**
 * The buildings around a coordinate, and the plan when one of them can be the home's. A new house that the map does not
 * have yet gets no plan, because light measured from its neighbour would be made up.
 */
export function clipOf(raw: Raw, heights: Heights, at: LatLon, { floor = 0, units = 0, within = 25 }: Hints = {}): Clip {
  const plane = around(at);
  const parts = close(raw.building_part, at, HALF + 60).filter(part => known(part));
  const blocks: Block[] = close(raw.building, at, HALF + 60).flatMap(feature => rings(feature).map(([outer, ...yards]) => {
    const plain = open(outer.map(plane)), holes = yards.map(yard => open(yard.map(plane))).filter(yard => Math.abs(areaOf(yard)) > 40 && yard.length > 2);
    // A tower on a low base is stored as parts. The tallest part that covers a good share speaks for the whole.
    const own = known(feature) ?? parts.filter(part => part.name === feature.id).map(part => [known(part)!, Math.abs(areaOf(open(rings(part)[0]?.[0]?.map(plane) ?? [[0, 0]])))]).filter(([, area]) => area > Math.abs(areaOf(plain)) * .3).sort((a, b) => b[0] - a[0])[0]?.[0];
    return { id: feature.id, plain, outline: withCourtyards(simplifyRing(plain, .5), holes.map(yard => simplifyRing(yard, .5))), area: Math.abs(areaOf(plain)), height: own };
  })).filter(block => block.plain.length > 2);

  const distance = (block: Block) => inside(block.plain) ? 0 : nearestOf(block.plain, [0, 0], true).metres;
  const tall = (block: Block) => block.height === undefined || block.height >= floor * STOREY;
  const candidates = blocks.map(block => ({ block, off: distance(block) })).filter(({ block, off }) => off <= within && block.area >= SMALL).sort((a, b) => a.off - b.off);
  // The nearest building, unless it is too low for the floor on offer or no more than a kiosk beside a real house.
  const nearest = candidates.find(({ block, off }) => tall(block) && (block.area >= 90 || off === 0)) ?? candidates.find(({ block }) => tall(block)) ?? candidates[0];
  const room = (block: Block) => block.area * .85 * (block.height ?? heights.guess(at, block.area)) / STOREY;
  const home = nearest && room(nearest.block) >= units * LEAST_ROOM ? nearest.block : undefined;

  const buildings: Plan["buildings"] = []; let index = -1;
  for (const block of blocks) {
    const mine = block === home, outline = mine ? block.outline : clipRing(block.outline, HALF), area = Math.abs(areaOf(outline));
    if (outline.length < 3 || !mine && area < 8) continue;
    let height = block.height ?? heights.guess(at, block.area), assumed = block.height === undefined;
    if (mine && height < (floor + 1) * STOREY) { height = (floor + 1) * STOREY; assumed = true; }
    if (mine) index = buildings.length;
    buildings.push({ h: Math.round(height * 10), p: flat(outline), ...(assumed ? { a: 1 as const } : {}) });
  }
  if (index < 0) return { buildings, home: -1 };
  const patches = (features: Feature[], smallest: number) => close(features, at, HALF).flatMap(feature => rings(feature).flatMap(([outer, ...holes]) => {
    const part = (ring: number[][]) => clipRing(open(ring.map(plane)), HALF), ring = part(outer), size = Math.abs(areaOf(ring));
    // Islands in a lake and clearings in a wood are holes. When one fills the clip, nothing is left to draw.
    const islands = size < smallest ? [] : holes.map(part).filter(hole => hole.length > 2 && Math.abs(areaOf(hole)) > 40);
    if (size - islands.reduce((sum, hole) => sum + Math.abs(areaOf(hole)), 0) < smallest) return [];
    return [flat(withCourtyards(simplifyRing(ring, 1.2), islands.map(hole => simplifyRing(hole, 1.2))))];
  }));
  const roads = close(raw.segment, at, HALF).flatMap(feature => {
    const k = feature.subtype === "rail" ? "rail" as const : BIG.includes(feature.class!) ? "major" as const : "minor" as const;
    return surface(feature).flatMap(line => clipLine(line.map(plane), HALF)).map(line => simplify(line, .8)).filter(line => line.length > 1).map(line => ({ k, p: flat(line) }));
  });
  const green = [...raw.land_use.filter(feature => feature.subtype !== "education" && feature.class !== "school"), ...raw.land];
  return { buildings, home: index, plan: { at, home: index, buildings, roads, green: patches(green, 60), water: patches(raw.water, 30) } };
}
const BIG = ["motorway", "trunk", "primary", "secondary"];

/* ------------------------------------------------------------------ noise */

/** Day and night average level in decibels ten metres from the edge, for ordinary traffic on each kind of road or rail. */
const LOUD: Record<string, number> = { motorway: 78, trunk: 75, primary: 70, secondary: 66, tertiary: 61, unclassified: 54, residential: 52, standard_gauge: 71, narrow_gauge: 66, subway: 66, light_rail: 64, tram: 62 };
const NAMED = ["motorway", "trunk", "primary", "secondary", "tertiary"];
export interface Loud { level: number; name?: string; rail?: true; metres: number; behind: number } // behind: height in metres of the tallest building in between
/** Everything loud around an address: the nearest point of each road and railway, and what stands in between. */
export function sourcesOf(raw: Raw, at: LatLon, clip: Clip): Loud[] {
  const plane = around(at), found = new Map<string, Loud>();
  const ring = ({ p }: Plan["buildings"][number]) => Array.from({ length: p.length / 2 }, (_, k): Point => [p[2 * k] / 10, p[2 * k + 1] / 10]);
  // The house standing on the spot now, if any, is not a screen for the home that takes its place.
  const others = clip.buildings.flatMap((building, i) => { const outline = ring(building); return i === clip.home || inside(outline) ? [] : [{ h: building.h / 10, ring: outline }]; });
  const own = clip.plan ? ring(clip.buildings[clip.home]) : [[0, 0] as Point];
  for (const feature of close(raw.segment, at, 800)) {
    const level = LOUD[feature.class ?? ""] ?? (feature.subtype === "rail" ? LOUD.standard_gauge : undefined); if (!level) continue;
    for (const part of surface(feature)) {
      const line = part.map(plane); let { at: source } = nearestOf(line);
      const wall = nearestOf(own, source, own.length > 2); source = nearestOf(line, wall.at).at;
      const metres = Math.hypot(source[0] - wall.at[0], source[1] - wall.at[1]); if (metres > 700) continue;
      const behind = others.reduce((most, { h, ring }) => h > most && ring.some((p, i) => crosses(wall.at, source, p, ring[(i + 1) % ring.length])) ? h : most, 0);
      const key = feature.subtype === "rail" ? "rail" : feature.class + (feature.name ?? ""), before = found.get(key);
      if (!before || heard({ level, metres, behind }, 2) > heard(before, 2)) found.set(key, { level, metres: Math.round(metres), behind: Math.round(behind), ...(feature.subtype === "rail" ? { rail: true as const } : NAMED.includes(feature.class!) && feature.name ? { name: feature.name } : {}) });
    }
  }
  return [...found.values()].filter(source => heard(source, 5) > 40).sort((a, b) => heard(b, 2) - heard(a, 2)).slice(0, 8);
}
/** Decibels at a window. Further is quieter, a building in between takes off ten, less when the window looks over it. */
function heard({ level, metres, behind }: Loud, floor: number) {
  const height = Math.max(0, floor) * STOREY + 1.5, off = Math.hypot(Math.max(metres, 4), height);
  return level - 15 * Math.log10(Math.max(off, 5) / 10) - (behind ? behind > height ? 10 : 3 : 0);
}
export function noiseOf(sources: Loud[], floor: number): Measures["noise"] {
  const total = 10 * Math.log10(sources.reduce((sum, source) => sum + 10 ** (heard(source, floor) / 10), 0) || 1);
  const loudest = (want: (s: Loud) => unknown) => sources.filter(want).sort((a, b) => heard(b, floor) - heard(a, floor))[0], road = loudest(s => s.name), rail = loudest(s => s.rail);
  return { level: Math.round(Math.max(0, Math.min(1, (total - 45) / 30)) * 100) / 100, ...(road ? { road: { name: road.name!, metres: road.metres } } : {}), ...(rail ? { rail: { metres: rail.metres } } : {}) };
}

/* ------------------------------------------------------------------ what is within a walk */

const WALKED = 1.25; // streets are not straight
const FURTHEST = 2500;
const walked = (metres: number) => Math.round(metres * WALKED / 10) * 10;
const GROCERY = ["supermarket", "grocery_store", "organic_grocery_store", "discount_supermarket"], GYM = ["gym", "fitness_center", "health_club"], SCHOOL = ["elementary_school", "primary_school", "middle_school", "high_school", "public_school", "charter_school", "school"];
/** The open list of places is untidy: fish wholesalers count as groceries and hobby courses as schools. Names decide. */
export interface Names { grocery: RegExp; school: RegExp; notSchool: RegExp }
const ISGYM = /gym|fitness|friskis|\bsats\b|wellness|actic|cross ?fit|\bstc\b|training|tr\u00e4ning|\bymca\b|puls|elixia|kuntosali|crunch|equinox|blink|anytime|goodlife|orange ?theory/i;

function nearestPlace(raw: Raw, at: LatLon, categories: string[], sure: number, fits: (name: string) => boolean): Near | undefined {
  let best: Near | undefined;
  for (const place of close(raw.place, at, FURTHEST)) {
    if (!categories.includes(place.category!) || !place.name || (place.confidence ?? 0) < sure || place.status && place.status !== "open" || !fits(place.name)) continue;
    const metres = metresBetween(at, [place.at[1], place.at[0]]); if (metres < FURTHEST && (!best || metres < best.metres)) best = { name: place.name, metres };
  }
  return best && { name: best.name, metres: walked(best.metres) };
}
function nearestPatch(features: Feature[], at: LatLon, fits: (feature: Feature) => string | undefined, smallest: number): Near | undefined {
  const plane = around(at); let best: Near | undefined;
  for (const feature of close(features, at, 2000)) {
    const name = fits(feature); if (!name) continue;
    for (const [outer, ...holes] of rings(feature)) {
      const ring = open(outer.map(plane)); if (Math.abs(areaOf(ring)) < smallest) continue;
      const island = holes.map(hole => open(hole.map(plane))).find(hole => inside(hole)); // someone on an island walks to its shore
      const metres = island ? nearestOf(island, [0, 0], true).metres : inside(ring) ? 0 : nearestOf(ring, [0, 0], true).metres; if (metres < 2000 && (!best || metres < best.metres)) best = { name, metres };
    }
  }
  return best && { name: best.name, metres: walked(best.metres) };
}
export function nearbyOf(raw: Raw, at: LatLon, names: Names): Pick<Measures, "grocery" | "park" | "water" | "school" | "gym"> {
  const isSchool = (name: string) => names.school.test(name) && !names.notSchool.test(name);
  const school = nearestPlace(raw, at, SCHOOL, .6, isSchool), ground = nearestPatch(raw.land_use, at, f => f.class === "school" && f.name && isSchool(f.name) ? f.name : undefined, 0);
  const found = {
    grocery: nearestPlace(raw, at, GROCERY, .6, name => names.grocery.test(name)), gym: nearestPlace(raw, at, GYM, .6, name => ISGYM.test(name) && !/hotel|\binn\b|marriott|hilton|hyatt|apartments|school/i.test(name)),
    park: nearestPatch(raw.land_use, at, f => ["park", "nature_reserve", "recreation_ground", "garden"].includes(f.class ?? "") ? f.name : undefined, 2000),
    water: nearestPatch(raw.water, at, f => f.name ?? (f.subtype === "ocean" ? "Sea" : undefined), 10000),
    school: school && ground?.metres ? school.metres < ground.metres ? school : ground : school ?? (ground?.metres ? ground : undefined), // a home on the grounds of a school means the school is gone
  };
  return Object.fromEntries(Object.entries(found).filter(([, value]) => value));
}
