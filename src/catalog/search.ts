import listings from "./properties.json";
import places from "./places.json";
import { concepts, interpret, normalize, tokens, type Concept } from "./interpret";
import type { PropertyRecord } from "./types";
import { isCurrentProperty } from "./freshness";

type Place = [name: string, lat: number, lon: number];
type Nearby = { name: string; distance: number };
type Proximity = Partial<Record<"transit" | "park", Nearby>>;
const locations = places as unknown as Record<string, Record<"transit" | "park", Place[]>>;
const homes = listings as PropertyRecord[];
const byId = new Map(homes.map(home => [home.id, home]));
export function findProperty(id: string) {
  const property = byId.get(id);
  return property && isCurrentProperty(property) ? property : undefined;
}

function nearest(lat: number, lon: number, points: Place[]): Nearby | undefined {
  let best = Infinity;
  let name = "";
  const radians = Math.PI / 180;
  for (const [label, pointLat, pointLon] of points) {
    const dy = (pointLat - lat) * radians;
    const dx = (pointLon - lon) * radians * Math.cos((pointLat + lat) / 2 * radians);
    const squared = dx * dx + dy * dy;
    if (squared < best) { best = squared; name = label; }
  }
  return name ? { name, distance: Math.sqrt(best) * 6371000 } : undefined;
}

function index(home: PropertyRecord) {
  const features = [...home.features, home.kind];
  const flags = new Map<string,string>();
  for (const c of concepts) {
    const evidence = features.find(f => c.fact.test(normalize(f)) && !/^(no |without )/.test(normalize(f)));
    if (evidence) flags.set(c.key, evidence);
  }
  const position: Proximity = {};
  if (home.latitude != null && home.longitude != null && locations[home.city]) {
    for (const category of ["transit","park"] as const) {
      position[category] = nearest(home.latitude, home.longitude, locations[home.city][category]);
    }
  }
  const place = normalize([home.address, home.title, home.neighbourhood, home.city, home.province].filter(Boolean).join(" "));
  const searchable = new Set(tokens([place, home.description, home.kind, home.source, ...features].join(" ")));
  return { home, flags, position, place, searchable };
}
const documents = homes.map(index);
const knownCities = [...new Set(homes.map(home => home.city))];
type Document = typeof documents[number];

const placeNames = Object.entries(locations).flatMap(([city, categories]) =>
  Object.entries(categories).flatMap(([category, points]) => points.flatMap(point => {
    const name = normalize(point[0]);
    const aliases = category === "transit" && !name.endsWith(" station") ? [name + " station", name] : [name];
    return aliases.map(alias => ({city, alias, point}));
  }))
).sort((a,b) => b.alias.length - a.alias.length);

function namedPlace(params: URLSearchParams) {
  const query = normalize((params.get("q") || params.get("intent") || "").slice(0,350));
  const anchors = query.matchAll(/(?:\bnear(?:by)?\s+|\bclose to\s+|\bby\s+|\bnext to\s+|靠近\s*)/g);
  for (const anchor of anchors) {
    const start = anchor.index + anchor[0].length;
    const suffix = query.slice(start);
    const location = placeNames.find(entry => suffix.startsWith(entry.alias)
      && !/[a-z0-9]/.test(suffix[entry.alias.length] ?? "")
      && (!params.get("city") || normalize(params.get("city")!) === normalize(entry.city)));
    if (location) {
      const rest = new URLSearchParams(params);
      rest.set("q", query.slice(0,anchor.index) + " " + suffix.slice(location.alias.length));
      return {location,params:rest};
    }
  }
  return {location:undefined,params};
}

function evidence(record: Document, concept: Concept) {
  if (concept.key === "transit" || concept.key === "park") {
    const point = record.position[concept.key];
    if (!point || point.distance > 1000) return;
    const meters = Math.max(10, Math.round(point.distance / 10) * 10);
    return { text: point.name + " · " + meters + " m straight-line", score: 3 - point.distance / 1000 };
  }
  const label = record.flags.get(concept.key);
  if (label) return {text:label, score:2};
}

/** Public result pages use the same function as the API to avoid hydration and ranking drift. */
export function searchProperties(params: URLSearchParams) {
  const anchor = namedPlace(params);
  const intent = interpret(anchor.params, knownCities);
  if (anchor.location) intent.interpreted.push("Within 1 km of " + anchor.location.point[0]);
  const limit = integer(params.get("limit") || params.get("topK"), 24, 1, 100);
  const requestedOffset = integer(params.get("offset"), 0, 0, 1000000);
  const statusCounts = {"for-sale":0, "for-rent":0, "housing-directory":0};
  const counts = new Map<string,{ city: string; province: string; count: number }>();
  const now = Date.now();
  const ranked: {home:PropertyRecord; score:number; reasons:string[]}[] = [];
  for (const record of documents) {
    const {home} = record;
    if (!isCurrentProperty(home,now)) continue;
    const cityCount = counts.get(home.city) ?? {city:home.city,province:home.province,count:0};
    cityCount.count++;
    counts.set(home.city,cityCount);
    let namedMatch: Nearby | undefined;
    if (anchor.location) {
      if (home.city !== anchor.location.city || home.latitude == null || home.longitude == null) continue;
      namedMatch = nearest(home.latitude, home.longitude, [anchor.location.point]);
      if (!namedMatch || namedMatch.distance > 1000) continue;
    }
    if (intent.city && normalize(intent.city) !== normalize(home.city)) continue;
    if (intent.maxPrice != null && (home.price == null || home.price > intent.maxPrice)) continue;
    if (intent.minPrice != null && (home.price == null || home.price < intent.minPrice)) continue;
    if (intent.beds != null && !home.bedrooms.some(n => intent.exact ? n === intent.beds : n >= intent.beds!)) continue;
    if (intent.excluded.some(c => evidence(record,c))) continue;
    const matches = intent.wanted.map(c => evidence(record,c));
    if (matches.some(m => !m)) continue;
    for (const concept of intent.preferred) {
      const match = evidence(record,concept);
      if (match) matches.push(match);
    }
    if (!intent.terms.every(term => record.searchable.has(term))) continue;
    statusCounts[home.status]++;
    if (intent.status && intent.status !== home.status) continue;
    const reasons = matches.map(m => m!.text);
    let score = matches.reduce((n,m) => n + m!.score,0);
    if (namedMatch) {
      reasons.unshift(namedMatch.name + " · " + Math.max(10, Math.round(namedMatch.distance/10)*10) + " m straight-line");
      score += 3 - namedMatch.distance / 1000;
    }
    for (const term of intent.terms) score += record.place.includes(term) ? 2 : 1;
    if (intent.beds != null) reasons.push(home.bedrooms.filter(n => intent.exact ? n === intent.beds : n >= intent.beds!).join(" / ") + " bed layout");
    if (intent.maxPrice != null || intent.minPrice != null) reasons.push("Within your budget");
    ranked.push({home,score,reasons});
  }
  const sort = params.get("sort");
  const priceSort = sort === "price-asc" || sort === "price-desc";
  ranked.sort((a,b) => {
    if (priceSort) {
      if ((a.home.price == null) !== (b.home.price == null)) return a.home.price == null ? 1 : -1;
      const difference = (a.home.price ?? 0) - (b.home.price ?? 0);
      if (difference) return sort === "price-asc" ? difference : -difference;
    }
    return b.score - a.score || Number(!!b.home.imageUrl) - Number(!!a.home.imageUrl)
      || a.home.title.localeCompare(b.home.title, "en-CA", {numeric:true}) || a.home.id.localeCompare(b.home.id);
  });
  // An unfiltered browse page samples each city so a large registry cannot bury active listings.
  let ordered = ranked;
  if (!priceSort && !anchor.location && !intent.city && !intent.status && !intent.terms.length && !intent.wanted.length && !intent.preferred.length && !intent.excluded.length && intent.beds == null && intent.maxPrice == null && intent.minPrice == null) {
    const groups = new Map<string, typeof ranked>();
    for (const row of ranked) {
      const key = row.home.status + "/" + row.home.city;
      const group = groups.get(key) ?? [];
      group.push(row);
      groups.set(key, group);
    }
    const buckets = [...groups.values()].sort((a,b) => Number(!!b[0].home.imageUrl) - Number(!!a[0].home.imageUrl) || a[0].home.city.localeCompare(b[0].home.city));
    ordered = [];
    for (const directory of [false,true]) {
      const batch = buckets.filter(group => (group[0].home.status === "housing-directory") === directory);
      const longest = Math.max(0, ...batch.map(group => group.length));
      for (let i=0; i<longest; i++) {
        for (const group of batch) if (i < group.length) ordered.push(group[i]);
      }
    }
  }
  const total = ordered.length;
  const offset = Math.min(requestedOffset, Math.max(0, (Math.ceil(total/limit)-1)*limit));
  const results = ordered.slice(offset,offset+limit).map(({home,reasons}) => ({...home,matchReasons:reasons}));
  const coverage = [...counts.values()].sort((a,b)=>a.city.localeCompare(b.city));
  const cities = coverage.map(row=>row.city);
  return {results,total,offset,limit,cities,coverage,statusCounts,interpreted:intent.interpreted};
}

function integer(raw: string | null, fallback: number, min: number, max: number) {
  if (!raw || !/^\d+$/.test(raw)) return fallback;
  return Math.min(max,Math.max(min,Number(raw)));
}
