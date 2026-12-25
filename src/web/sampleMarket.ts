/** A sample city as a market: its id, its name and what can be worked out from its homes. Used by the server and by the page. */
import { countryOfState, stateCode, timeZoneOf } from "../engine/states";
import type { Home, LatLon, Market, Place } from "../engine/types";

export const SOURCE = "Repliers sample data";
const bare = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** One key for "St. Cloud", "ST CLOUD" and "Saint Cloud". */
export const nameKey = (name: string) => bare(name).replace(/\bsainte?\b/g, "st").replace(/\bmount\b/g, "mt").replace(/\bfort\b/g, "ft").replace(/[^a-z0-9]/g, "");
/** "us-nc-charlotte": the same for the same city, so links and searches keep working. */
export const sampleId = (state: string, name: string) => `${countryOfState(state)}-${state}-${bare(name).replace(/['’.]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`.toLowerCase();
/** What an id says about its city, or nothing when it is no such id. */
export function cityOfId(id: unknown): { state: string; name: string } | undefined {
  const [, country, code, slug] = typeof id === "string" && id.length < 60 ? /^(us|ca)-([a-z]{2})-([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(id) ?? [] : [], state = code && stateCode(code);
  return state && countryOfState(state).toLowerCase() === country ? { state, name: slug.split("-").map(word => word[0].toUpperCase() + word.slice(1)).join(" ") } : undefined;
}

/** The average rate for 30 years in the United States on 24 December 2026, Freddie Mac: https://www.freddiemac.com/pmms. Elsewhere none was looked up, and homes for sale are left out there. */
export const mortgage: Partial<Record<Market["country"], number>> = { US: .0721 };
export function sampleMarket({ id, state, name, homes, at, centre, places = [], timeZone, all }: { id: string; state: string; name: string; homes: number; at?: string; centre?: Market["centre"]; places?: Place[]; timeZone?: string; all?: NonNullable<Market["sample"]>["all"] }): Market {
  const country = countryOfState(state), middle = centre ?? { name: `Central ${name}`, at: [0, 0] as LatLon };
  return {
    id, country, name, region: name, currency: country === "US" ? "USD" : "CAD", locale: `en-${country}`, timeZone: timeZone ?? timeZoneOf(state, middle.at), sizeUnit: "sqft", counts: "bedrooms", centre: middle, places, living: mortgage[country] ? { mortgageRate: mortgage[country] } : {},
    source: { name: SOURCE, url: "https://help.repliers.com/en/article/accessing-our-sample-data-for-prototyping-purposes-14ddh9z/" }, checkedAt: at ?? new Date().toISOString(), homes, measures: [], sample: { state, ...(all ? { all } : {}) },
  };
}
/** The list as it travels to a page: short, because there are hundreds of cities. */
export interface SampleList { at: string; cities: [state: string, name: string, homes: number][] }
export const marketsOf = ({ at, cities }: SampleList) => cities.map(([state, name, homes]) => sampleMarket({ id: sampleId(state, name), state, name, homes, at }));

const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1];
const middleOf = (homes: Home[]): LatLon => [0, 1].map(k => median(homes.map(h => h.at![k]))) as LatLon;
/**
 * What nobody has written down for a city, from its homes: the middle of them, and its neighbourhoods with theirs. A home
 * much further away than the others has a wrong position and is left out.
 */
export function surroundings(all: Home[], name: string) {
  const placed = all.filter(h => h.at); if (!placed.length) return { homes: all, centre: undefined, places: [] as Place[] };
  const at = middleOf(placed), off = (h: Home) => Math.hypot(h.at![0] - at[0], (h.at![1] - at[1]) * Math.cos(at[0] * Math.PI / 180)), reach = Math.max(.25, 4 * placed.map(off).sort((a, b) => a - b)[Math.floor(placed.length * .8)]);
  const homes = all.filter(h => !h.at || off(h) <= reach), areas = new Map<string, Home[]>();
  for (const home of homes) if (home.at && home.area !== name) areas.set(home.area, [...areas.get(home.area) ?? [], home]);
  const places = [...areas].filter(([, list]) => list.length > 2).sort((a, b) => b[1].length - a[1].length).slice(0, 40).map(([name, list]): Place => ({ name, at: middleOf(list), kind: "area" }));
  return { homes, centre: { name: `Central ${name}`, at }, places };
}
