/**
 * Cities to try the search in before there is a contract with a listing board: every one that Repliers' data holds. Lists
 * and homes come from Repliers when somebody asks for them and stay in the memory of this server for at most ten minutes.
 * Both SAMPLE_MARKETS=true and the key have to be set. The key alone switches nothing on, because it was already there for
 * something else.
 */
import { within } from "../../lib/supabase/within";
import { stateCode, stateNames } from "../engine/states";
import type { Home, Market } from "../engine/types";
import type { MarketData } from "./checks";
import { fields, homesFrom, listingsOf, placeName, type Query } from "./repliers";
import { sampleCities } from "./sampleCities";
import { cityOfId, marketsOf, mortgage, nameKey, sampleId, sampleMarket, surroundings, type SampleList } from "./sampleMarket";

const KEEP = 10 * 60_000, PAGE = 100, PAGES = 2;
/** With fewer homes than this there is nothing to search in. */
export const ENOUGH = 10;
const keyOf = () => process.env.REPLIERS_API_KEY?.trim() ?? "";
export const samplesOn = () => process.env.SAMPLE_MARKETS === "true" && keyOf() !== "";
export const isSampleId = (id: unknown): id is string => samplesOn() && cityOfId(id) !== undefined;

interface Kept { until: number; value: Promise<unknown> }
/** Pages and routes are built apart from each other, so what they share belongs to the whole server. */
const kept: Map<string, Kept> = (globalThis as any).repliersKept ??= new Map();
export const forget = () => kept.clear();
/** Asked once and then kept for a while. A failure is kept for `failed`, so that nobody waits for it again and again. */
function once<T>(name: string, make: () => Promise<T>, failed = 0): Promise<T> {
  const old = kept.get(name); if (old && Date.now() < old.until) return old.value as Promise<T>;
  const mine: Kept = { until: Date.now() + KEEP, value: make() }, drop = () => { if (kept.get(name) === mine) kept.delete(name); }, later = (ms: number) => { const timer = setTimeout(drop, ms); (timer as { unref?: () => void }).unref?.(); };
  kept.set(name, mine); later(KEEP); mine.value.catch(() => failed ? later(failed) : drop());
  return mine.value as Promise<T>;
}

/* ---------------------------------------------------------------- which cities there are */

/** What is asked for everywhere: open homes that may be shown to anybody and have photographs. */
const wanted: Query = { status: "A", class: ["condo", "residential"], displayPublic: "Y", hasImages: true };
type Counts = Record<string, number>;
const countBy = async (aggregates: string, query: Query = {}): Promise<{ city?: Counts; state?: Counts }> => (await listingsOf(keyOf(), { ...wanted, ...query, listings: false, aggregates })).aggregates?.address ?? {};

interface City { id: string; state: string; name: string; homes: number; /** As the listings spell it. */ written: string[] }
const close = (a: number, b: number) => Math.abs(a - b) <= 3;
/**
 * Repliers counts homes by city or by state and not by both, and to ask for one state after the other would take half a
 * minute. So each state gets a number, and one question for each binary digit asks for the states that have it. The digits
 * in which a city turns up are the number of its state. A name that two states share splits its homes between two numbers.
 */
export function statesOf(total: number, digits: number[], states: number): [state: number, homes: number][][] {
  const fits = (parts: [number, number][]) => digits.every((n, k) => close(n, parts.reduce((sum, [i, homes]) => sum + ((i + 1) >> k & 1 ? homes : 0), 0)));
  const all = Array.from({ length: states }, (_, i) => i), one = all.map((i): [number, number][] => [[i, total]]).filter(fits); if (one.length) return one;
  const sizes = [...new Set(digits.flatMap(n => [n, total - n]))].filter(n => n > 0 && n < total && n * 2 >= total);
  return all.flatMap(i => all.flatMap(j => i === j ? [] : sizes.map((n): [number, number][] => [[i, n], [j, total - n]]).filter(fits)));
}
async function findCities() {
  const { state: byState = {}, city: byCity = {} } = await countBy("address.state,address.city"), at = new Date().toISOString();
  const states = Object.keys(byState).filter(name => stateCode(name)), names = Object.entries(byCity).filter(([name, n]) => n >= ENOUGH && placeName(name)), digits: Counts[] = [];
  for (let k = 0; 1 << k <= states.length; k++) digits.push((await countBy("address.city", { state: states.filter((_, i) => (i + 1) >> k & 1) })).city ?? {});
  const found = new Map<string, City>(), unclear: [string, number][] = [];
  const add = (raw: string, state: string, homes: number) => {
    const code = stateCode(state)!, key = code + nameKey(raw), old = found.get(key), name = old && old.homes >= homes ? old.name : placeName(raw)!;
    found.set(key, { id: sampleId(code, name), state: code, name, homes: homes + (old?.homes ?? 0), written: [...old?.written ?? [], raw] });
  };
  for (const [name, n] of names) {
    const ways = statesOf(n, digits.map(d => d[name] ?? 0), states.length).map(parts => parts.filter(([, homes]) => homes >= ENOUGH)), same = new Set(ways.map(parts => parts.map(([i]) => i).sort().join()));
    if (same.size === 1) for (const [i, homes] of ways[0]) add(name, states[i], homes); else unclear.push([name, n]);
  }
  // A few names are in three states, or fit more than one pair. They are asked for one by one, the largest first.
  for (const [name] of unclear.sort((a, b) => b[1] - a[1]).slice(0, 8)) for (const [state, homes] of Object.entries((await countBy("address.state", { city: name })).state ?? {})) if (stateCode(state) && homes >= ENOUGH) add(name, state, homes);
  return { at, cities: new Map([...found.values()].sort((a, b) => b.homes - a.homes).map(city => [city.id, city])) };
}
const cities = () => once("cities", findCities, 60_000);
/** The sample cities, the largest first, for whoever can wait. None when they are switched off or Repliers does not answer in time. */
export async function sampleList(wait?: number): Promise<SampleList> {
  const found = samplesOn() ? await within(cities(), wait) : undefined;
  return { at: found?.at ?? new Date().toISOString(), cities: [...found?.cities.values() ?? []].map(({ state, name, homes }) => [state, name, homes]) };
}
export const sampleMarkets = async (wait?: number): Promise<Market[]> => marketsOf(await sampleList(wait));

/* ---------------------------------------------------------------- one city */

type Asked = Pick<City, "id" | "state" | "name" | "written">;
async function load({ id, state, name, written }: Asked): Promise<MarketData> {
  const ours = sampleCities.find(city => city.id === id), country = sampleMarket({ id, state, name, homes: 0 }).country, listings: unknown[] = [], every: NonNullable<Market["sample"]>["all"] = {};
  for (const type of mortgage[country] ? ["lease", "sale"] : ["lease"]) for (let page = 1; page <= PAGES; page++) try {
    const answer = await listingsOf(keyOf(), { ...wanted, type, city: ours?.written ?? written, state: [state, ...stateNames(state).slice(0, 1)], fields, resultsPerPage: PAGE, pageNum: page });
    listings.push(...answer.listings ?? []); if (answer.numPages! > PAGES) every[type === "sale" ? "buy" : "rent"] = answer.count; if (page >= (answer.numPages ?? 1)) break;
  } catch (error) { if (!listings.length) throw error; break; } // what is there already can be searched
  const now = new Date(), all = homesFrom(listings, { id, name, country, places: ours?.places ?? [] }, ours, now), { homes, centre, places } = ours ? { ...ours, homes: all } : surroundings(all, name);
  return { market: sampleMarket({ id, state, name, homes: homes.length, at: now.toISOString(), centre, places, timeZone: ours?.timeZone, ...(Object.keys(every).length ? { all: every } : {}) }), homes };
}
/** One sample city with its homes. Nothing when there is no such city, and an error when Repliers does not answer. */
export async function sampleData(id: string): Promise<MarketData | undefined> {
  const named = samplesOn() ? cityOfId(id) : undefined; if (!named) return undefined;
  const data = await once(id, async () => {
    // The id is nearly always the name. Only where it is not, such as "Lee's Summit", the list has to say how it is written.
    const known = kept.has("cities") ? (await within(cities()))?.cities.get(id) : undefined, first = await load(known ?? { id, ...named, written: [named.name] }); if (known || first.homes.length) return first;
    const listed = (await cities()).cities.get(id); return listed ? load(listed) : first;
  });
  return data.homes.length >= ENOUGH ? data : undefined;
}
/** A sample home by its id, "sample.us-nc-charlotte.CAR123", and the market it belongs to. */
export async function sampleHome(id: string): Promise<{ home: Home; market: Market } | undefined> {
  const city = /^sample\.([a-z0-9-]+)\./.exec(id)?.[1], data = city ? await sampleData(city) : undefined, home = data?.homes.find(home => home.id === id); return home && { home, market: data!.market };
}
