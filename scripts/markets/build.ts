/**
 * The daily build of public/markets. README.md explains the steps and every formula.
 *
 *     npx tsx scripts/markets/build.ts [market …] [--again] [--saved=folder] [--raw=folder]
 *
 * --again   work out every address again, for example after a new Overture release or a changed formula
 * --saved   keep the publisher's answers in this folder and read them from there the next time (one market only)
 * --raw     read map features from this folder instead of asking Overture Maps (one market only)
 */
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { Home, LatLon, Market, MeasureId, Measures, Plan, Plans, Travel } from "../../src/engine/types";
import { closesAt } from "../../src/engine/words";
import { measureSky, measureSun } from "../../src/sun";
import { clipOf, Heights, nearbyOf, noiseOf, readRaw, sourcesOf } from "./geometry";
import { MARKETS, type MarketPlan } from "./markets";
import { overpass } from "./overpass";
import { journeys, timetableOf, WALK } from "./travel";
import { facts, Source } from "./sources/adapter";
import { check, within, wrong } from "./validate";

export const OUT = "public/markets";
const keyOf = (at: LatLon) => at.map(value => value.toFixed(5)).join(",");
/** Some timetables write their stops in capitals: "PROSPECT AV/BOSTON RD". */
const stopName = (name: string) => name !== name.toUpperCase() || !/\p{Lu}{3}/u.test(name) ? name : name.toLowerCase().replaceAll("/", " & ").replace(/(^|[\s&-])\p{Ll}/gu, letter => letter.toUpperCase());
const read = <T>(file: string): T | undefined => existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined;
function write(file: string, value: unknown) { writeFileSync(file + ".tmp", JSON.stringify(value)); renameSync(file + ".tmp", file); }

/** Map features near these coordinates: Overture Maps first, Overpass when it does not answer. */
async function features(points: LatLon[], folder: string) {
  writeFileSync(join(folder, "points.json"), JSON.stringify(points));
  const python = process.env.PYTHON ?? "python", run = spawnSync(python, ["scripts/markets/overture.py", join(folder, "points.json"), folder], { stdio: ["ignore", "inherit", "inherit"], timeout: 40 * 60000 });
  if (run.status === 0) return;
  if (points.length > 60) throw new Error("Overture Maps did not answer, and this many addresses would be too much to ask of Overpass");
  console.warn("Overture Maps did not answer. Asking Overpass.");
  await overpass(points, folder);
}

type Nearby = Pick<Measures, "grocery" | "park" | "water" | "school" | "gym">;
const nearbyIn = ({ grocery, park, water, school, gym }: Measures): Nearby => facts({ grocery, park, water, school, gym });
/** Without a published floor the measures are for the middle of the building, and marked as assumed. */
const storeyOf = (floor: number | null, plan?: Plan) => floor ?? (plan ? Math.max(0, Math.floor(plan.buildings[plan.home].h / 30 / 2)) : 1);
export function light(floor: number | null, plan?: Plan): Pick<Measures, "sun" | "sky"> {
  if (!plan) return {};
  const storey = storeyOf(floor, plan), sun = measureSun(plan, storey);
  return sun.sides.length ? facts({ sun: floor === null ? { ...sun, assumed: true } : sun, sky: measureSky(plan, storey) }) : {};
}

export async function build(plan: MarketPlan, options: { again?: boolean; saved?: string; raw?: string; out?: string } = {}): Promise<{ market: Market; failed?: string }> {
  const out = options.out ?? OUT, file = (part = "") => `${out}/${plan.id}${part}.json`, now = Date.now();
  const before = read<{ market: Market; homes: Home[] }>(file()), plansBefore = read<Plans>(file("-plans")) ?? {};
  const alive = (home: { expiresAt?: string; checkedAt?: string }) => home.expiresAt ? Date.parse(home.expiresAt) > now : !home.checkedAt || now - Date.parse(home.checkedAt) < 7 * 864e5;

  let failed: string | undefined, checkedAt = before?.market.checkedAt ?? new Date().toISOString(), homes: Omit<Home, "place">[]; const units = new Map<string, number>();
  try {
    const source = new Source(options.saved), current = (await plan.read(source, before?.homes ?? [])).filter(alive), had = before?.homes.filter(alive).length ?? 0;
    if (!current.length) throw new Error("the source returned no current homes");
    if (had > 40 && current.length < had / 4) throw new Error(`the source returned ${current.length} homes where ${had} are still open`);
    const asked = new Date(source.asOf).toISOString();
    homes = current.map(({ units: many, ...home }) => { if (many && home.at) units.set(keyOf(home.at), many); return { ...home, market: plan.id, checkedAt: home.checkedAt ?? asked }; });
    checkedAt = homes.reduce((latest, home) => home.checkedAt > latest ? home.checkedAt : latest, "");
  } catch (error) {
    failed = error instanceof Error ? error.message : String(error);
    if (!before) throw new Error(`${plan.name}: ${failed}`);
    console.warn(`${plan.name}: ${failed}. Keeping yesterday's homes that are still open.`);
    homes = before.homes.filter(alive).map(({ place, plan: _, ...home }) => { void place; return home; });
  }
  // A publisher's slip in one advert is no reason to hide the others: a position in another city is no position, and a home
  // with an impossible fact is left out. When one in ten is wrong, the adapter is.
  const listed = [...new Map(homes.map(home => [home.id, home])).values()].map(home => home.at && !within(plan, home.at) ? { ...home, at: null } : home);
  homes = listed.filter(home => { const faults = wrong(plan, home); if (faults.length) console.warn(`${plan.name}: left out ${home.id}, it ${faults.join(", ")}`); return !faults.length; });
  if (homes.length < listed.length * .9) throw new Error(`${plan.name}: ${listed.length - homes.length} of ${listed.length} homes have impossible facts`);

  // Only an address nobody has looked at, or a floor nobody has listened from, needs the map again. The rest is in
  // yesterday's files, and light and travel are always worked out afresh because they need nothing from outside.
  const plans: Plans = {}, highest = new Map<string, number>(), points = new Map<string, LatLon>(), nearby = new Map<string, Nearby>(), noise = new Map<string, Measures["noise"]>();
  const window = (home: Pick<Home, "at" | "floor">) => `${keyOf(home.at!)} ${home.floor}`;
  for (const home of homes) if (home.at) { const key = keyOf(home.at); points.set(key, home.at); highest.set(key, Math.max(highest.get(key) ?? 0, home.floor ?? 0)); }
  for (const home of before?.homes ?? []) if (home.at && home.place.noise) { nearby.set(keyOf(home.at), nearbyIn(home.place)); noise.set(window(home), home.place.noise); }
  const fresh = [...points].filter(([key]) => options.again || homes.some(home => home.at && keyOf(home.at) === key && !noise.has(window(home))));
  for (const [key] of points) if (plansBefore[key]) plans[key] = plansBefore[key];
  if (fresh.length) {
    const folder = options.raw ?? mkdtempSync(join(tmpdir(), "markets-"));
    try {
      console.log(`${plan.name}: ${fresh.length} addresses to look up`);
      if (!options.raw) await features(fresh.map(([, at]) => at), folder);
      const raw = await readRaw(folder), heights = new Heights(raw, plan.usual);
      for (const [key, at] of fresh) {
        const found = clipOf(raw, heights, at, { floor: highest.get(key), units: units.get(key), within: plan.within }), clip = found.plan, loud = sourcesOf(raw, at, found);
        if (clip) plans[key] = clip; else delete plans[key];
        nearby.set(key, nearbyOf(raw, at, plan.names));
        for (const home of homes) if (home.at && keyOf(home.at) === key) noise.set(window(home), noiseOf(loud, storeyOf(home.floor, clip)));
      }
    } catch (error) { failed ??= `no new geometry, ${error instanceof Error ? error.message : error}`; console.warn(`${plan.name}: ${failed}`); } finally { if (!options.raw) rmSync(folder, { recursive: true, force: true }); }
  }
  // A home on a higher floor than its building is known to have proves that the building is taller.
  for (const [key, clip] of Object.entries(plans)) { const own = clip.buildings[clip.home], least = ((highest.get(key) ?? 0) + 1) * 30; if (own.h < least) { own.h = least; own.a = 1; } }

  const timetable = timetableOf(plan.id), travel: Travel = { to: timetable?.to.map(place => place.name) ?? [], at: {} }, transit = new Map<string, Measures["transit"]>();
  if (timetable) for (const [key, at] of points) {
    const ways = journeys(timetable, at), stop = timetable.stops[ways[0].stop];
    if (stop) transit.set(key, { name: stopName(stop[0]), mode: stop[1], metres: Math.round(ways[0].metres * WALK.detour / 10) * 10, toCentre: ways[0].minutes });
    travel.at[key] = { minutes: ways.map(way => Number.isFinite(way.minutes) ? way.minutes : -1) };
  }

  const done: Home[] = homes.map(home => {
    if (!home.at) return { ...home, place: {} };
    const key = keyOf(home.at), clip = plans[key];
    return { ...home, ...(clip ? { plan: key } : {}), place: facts({ ...light(home.floor, clip), noise: noise.get(window(home)), transit: transit.get(key), ...nearby.get(key) }) };
  }).sort((a, b) => a.id < b.id ? -1 : 1);
  const measures = (["sun", "sky", "noise", "transit", "grocery", "park", "water", "school", "gym"] as MeasureId[]).filter(id => done.filter(home => home.place[id] !== undefined).length >= done.length / 2);
  const { read: _read, box, rent, usual, names, within: _within, planned, feeds, timetableDay, ...about } = plan; void [_read, box, rent, usual, names, _within, planned, feeds, timetableDay];
  const closes = new Map<number, number>();
  for (const home of done) { const at = closesAt(home, about); if (at < Infinity) closes.set(at, (closes.get(at) ?? 0) + 1); }
  const market: Market = { ...about, checkedAt, homes: done.length, closes: [...closes].sort((a, b) => a[0] - b[0]), measures };

  const problems = check(plan, market, done, plans);
  if (problems.length) throw new Error(`${plan.name} did not pass its checks:\n- ${problems.slice(0, 20).join("\n- ")}`);
  mkdirSync(out, { recursive: true });
  write(file("-plans"), plans); write(file("-addresses"), travel); write(file(), { market, homes: done });
  console.log(`${plan.name}: ${done.length} homes, ${Object.keys(plans).length} plans, ${fresh.length} addresses looked up`);
  return { market, failed };
}

async function main(args: string[]) {
  const option = (name: string) => args.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3), wanted = args.filter(arg => !arg.startsWith("--"));
  const ids = wanted.length ? wanted : Object.keys(MARKETS), index = new Map((read<Market[]>(`${OUT}/index.json`) ?? []).map(market => [market.id, market])), summary: string[] = []; let broken = 0;
  for (const id of ids) {
    if (!MARKETS[id]) throw new Error(`There is no market called ${id}. Known: ${Object.keys(MARKETS).join(", ")}`);
    try {
      const { market, failed } = await build(MARKETS[id], { again: args.includes("--again"), saved: option("saved"), raw: option("raw") });
      if (failed && !market.homes) broken++; // nothing true is left to show, so somebody has to look
      index.set(id, market); summary.push(`${failed ? "Warning" : "Fine"}: ${market.name}, ${market.homes} homes${failed ? `, ${failed}. Last good answer ${market.checkedAt}` : ""}`);
    } catch (error) { broken++; summary.push(`Failed: ${error instanceof Error ? error.message : error}`); }
  }
  const markets = Object.keys(MARKETS).flatMap(id => index.get(id) ?? []).filter(market => market.homes > 0);
  if (markets.length) write(`${OUT}/index.json`, markets);
  console.log(summary.join("\n"));
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary.map(line => `- ${line}`).join("\n") + "\n");
  if (broken) process.exitCode = 1;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main(process.argv.slice(2)).catch(error => { console.error(error); process.exitCode = 1; });
