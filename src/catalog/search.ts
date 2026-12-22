import listings from "./properties.json";
import places from "./places.json";
import { concepts, interpret, normalize, tokens, traceQuery, type Concept } from "./interpret";
import { inOrder, type Span } from "./trace";
import type { Layout, PropertyRecord } from "./types";
import { isCurrentProperty } from "./freshness";
import { currencyOf, incomeLimits, isAvailable, isWaitlist, layoutsOf } from "./offer";

type Place = [name: string, lat: number, lon: number];
type Nearby = { name: string; distance: number };
type Proximity = Partial<Record<"transit" | "park", Nearby>>;
const locations = places as unknown as Record<string, Record<"transit" | "park", Place[]>>;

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
  if (home.incomeRestricted && !flags.has("affordable")) flags.set("affordable", incomeLimits);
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
type Document = ReturnType<typeof index>;

const placeNames = Object.entries(locations).flatMap(([city, categories]) =>
  Object.entries(categories).flatMap(([category, points]) => points.flatMap(point => {
    const name = normalize(point[0]);
    const aliases = category === "transit" && !name.endsWith(" station") ? [name + " station", name] : [name];
    return aliases.map(alias => ({city, alias, point}));
  }))
).sort((a,b) => b.alias.length - a.alias.length);

function namedPlace(params: URLSearchParams) {
  const typed = traceQuery(params);
  const query = typed.text;
  const anchors = query.matchAll(/(?:\bnear(?:by)?\s+|\bclose to\s+|\bby\s+|\bnext to\s+|靠近\s*)/g);
  for (const anchor of anchors) {
    const start = anchor.index + anchor[0].length;
    const suffix = query.slice(start);
    const location = placeNames.find(entry => suffix.startsWith(entry.alias)
      && !/[a-z0-9]/.test(suffix[entry.alias.length] ?? "")
      && (!params.get("city") || normalize(params.get("city")!) === normalize(entry.city)));
    if (location) {
      const end = start + location.alias.length;
      const spans = typed.ranges(anchor.index, end).map(([from, to]): Span => ({ start: from, end: to, label: "Within 1 km of " + location.point[0], key: "near" }));
      return { location, spans, query: typed.cut(anchor.index, end) };
    }
  }
  return { location: undefined, spans: [], query: typed };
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

type Intent = ReturnType<typeof interpret> & { near?: typeof placeNames[number] };
/** The sizes that answer the search, set when that is not every size the record offers. */
export type Matched = Pick<PropertyRecord, "bedrooms" | "price" | "priceQualifier">;
type Match = { home: PropertyRecord; score: number; reasons: string[]; evidence: string[]; prices: number[]; matched?: Matched };

/** One size has to meet both the bedroom condition and the budget. `currency` is what the budget was said in. */
function fitting(home: PropertyRecord, { beds, exact, minPrice, maxPrice }: Intent, currency?: string) {
  const budget = minPrice != null || maxPrice != null;
  return layoutsOf(home).filter(({ bedrooms, price }) =>
    (beds == null || bedrooms != null && (exact ? bedrooms === beds : bedrooms >= beds))
    && (!budget || price != null && (!currency || currencyOf(home) === currency) && price <= (maxPrice ?? Infinity) && price >= (minPrice ?? 0)));
}
const published = (layouts: Pick<Layout, "price">[]) => layouts.map(layout => layout.price).filter(price => price != null).sort((a,b) => a - b);

function matchedOf(home: PropertyRecord, fits: ReturnType<typeof fitting>): Matched | undefined {
  if (!home.layouts || fits.length === home.layouts.length) return;
  const prices = published(fits);
  return { bedrooms: fits.map(layout => layout.bedrooms!), price: prices[0] ?? null, priceQualifier: new Set(prices).size > 1 ? "from" : undefined };
}

const kindOf = (home: PropertyRecord) => isAvailable(home) ? "available " + home.status : isWaitlist(home) ? "waitlist" : "directory";
const byTitle = new Intl.Collator("en-CA", {numeric:true});
function arrange(matches: Match[], intent: Intent, sort: string | null) {
  const priceSort = sort === "price-asc" || sort === "price-desc";
  const priceOf = ({home, matched}: Match) => (matched ?? home).price;
  const ranked = [...matches].sort((a,b) => {
    const waiting = Number(isWaitlist(a.home)) - Number(isWaitlist(b.home));
    if (waiting) return waiting;
    if (priceSort) {
      const left = priceOf(a), right = priceOf(b);
      if ((left == null) !== (right == null)) return left == null ? 1 : -1;
      const difference = (left ?? 0) - (right ?? 0);
      if (difference) return sort === "price-asc" ? difference : -difference;
    }
    return b.score - a.score || Number(!!b.home.imageUrl) - Number(!!a.home.imageUrl)
      || byTitle.compare(a.home.title, b.home.title) || a.home.id.localeCompare(b.home.id);
  });
  // An unfiltered browse page samples each city so a large registry cannot bury active listings.
  if (priceSort || intent.near || intent.city || intent.status || intent.terms.length || intent.wanted.length || intent.preferred.length || intent.excluded.length || intent.beds != null || intent.maxPrice != null || intent.minPrice != null) return ranked;
  const groups = new Map<string, Match[]>();
  for (const row of ranked) {
    const key = kindOf(row.home) + "/" + row.home.city;
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  const buckets = [...groups.values()].sort((a,b) => Number(!!b[0].home.imageUrl) - Number(!!a[0].home.imageUrl) || a[0].home.city.localeCompare(b[0].home.city));
  const ordered: Match[] = [];
  for (const kind of ["available", "waitlist", "directory"]) {
    const batch = buckets.filter(group => kindOf(group[0].home).startsWith(kind));
    const longest = Math.max(0, ...batch.map(group => group.length));
    for (let i=0; i<longest; i++) {
      for (const group of batch) if (i < group.length) ordered.push(group[i]);
    }
  }
  return ordered;
}

function page(ordered: Match[], requestedOffset: number, limit: number) {
  const total = ordered.length;
  const offset = Math.min(requestedOffset, Math.max(0, (Math.ceil(total/limit)-1)*limit));
  return {results:ordered.slice(offset,offset+limit).map(({home,reasons,evidence,matched}) => ({...home,matchReasons:reasons,evidence,...(matched ? {matched} : {})})),total,offset,limit};
}
const pageSize = (params: URLSearchParams) => integer(params.get("limit") || params.get("topK"), 24, 1, 100);
const pageStart = (params: URLSearchParams) => integer(params.get("offset"), 0, 0, 1000000);
/** Leftover words count as understood once the records shown contain them. */
const spansFor = (intent: Intent, found: boolean) => found ? inOrder([...intent.spans, ...intent.termSpans]) : intent.spans;

const PREVIEW = 5;
function integer(raw: string | null, fallback: number, min: number, max: number) {
  if (!raw || !/^\d+$/.test(raw)) return fallback;
  return Math.min(max,Math.max(min,Number(raw)));
}

/** Every record the search can return, and the ways of asking for them. */
export function catalog(homes: PropertyRecord[]) {
  const byId = new Map(homes.map(home => [home.id, home]));
  const documents = homes.map(index);
  const knownCities = [...new Set(homes.map(home => home.city))];
  const cityCurrency = new Map(knownCities.map(city => {
    const money = homes.filter(home => home.price != null && normalize(home.city) === normalize(city)).map(currencyOf);
    const uses = (currency: string) => money.filter(other => other === currency).length;
    return [normalize(city), money.sort((a,b) => uses(b) - uses(a))[0]];
  }));
  /** A budget said about a city is in that city's money. Without a city the numbers are compared as they stand. */
  const budgetCurrency = (intent: Intent) => cityCurrency.get(normalize(intent.near?.city ?? intent.city));

  function findProperty(id: string) {
    const property = byId.get(id);
    return property && isCurrentProperty(property) ? property : undefined;
  }

  /** What a search asks for, before any home is looked at. */
  function understand(params: URLSearchParams) {
    const near = namedPlace(params);
    const intent = interpret(params, knownCities, near.query);
    if (near.location) intent.interpreted.push("Within 1 km of " + near.location.point[0]);
    return { ...intent, near: near.location, spans: inOrder([...near.spans, ...intent.spans]) };
  }

  /** Every current record that satisfies the search, before its status is considered. */
  function match(intent: Intent) {
    const { near } = intent;
    const statusCounts = {"for-sale":0, "for-rent":0, "housing-directory":0};
    const counts = new Map<string,{ city: string; province: string; count: number; available: number }>();
    const now = Date.now();
    const currency = budgetCurrency(intent);
    const matches: Match[] = [];
    for (const record of documents) {
      const {home} = record;
      if (!isCurrentProperty(home,now)) continue;
      const cityCount = counts.get(home.city) ?? {city:home.city,province:home.province,count:0,available:0};
      cityCount.count++;
      if (isAvailable(home)) cityCount.available++;
      counts.set(home.city,cityCount);
      let namedMatch: Nearby | undefined;
      if (near) {
        if (home.city !== near.city || home.latitude == null || home.longitude == null) continue;
        namedMatch = nearest(home.latitude, home.longitude, [near.point]);
        if (!namedMatch || namedMatch.distance > 1000) continue;
      }
      if (intent.city && normalize(intent.city) !== normalize(home.city)) continue;
      const fits = fitting(home,intent,currency);
      if (!fits.length) continue;
      if (intent.excluded.some(c => evidence(record,c))) continue;
      const found = intent.wanted.map(c => evidence(record,c));
      if (found.some(m => !m)) continue;
      for (const concept of intent.preferred) {
        const extra = evidence(record,concept);
        if (extra) found.push(extra);
      }
      if (!intent.terms.every(term => record.searchable.has(term))) continue;
      statusCounts[home.status]++;
      const proof = found.map(m => m!.text);
      let score = found.reduce((n,m) => n + m!.score,0);
      if (namedMatch) {
        proof.unshift(namedMatch.name + " · " + Math.max(10, Math.round(namedMatch.distance/10)*10) + " m straight-line");
        score += 3 - namedMatch.distance / 1000;
      }
      for (const term of intent.terms) score += record.place.includes(term) ? 2 : 1;
      const reasons = [...proof];
      if (intent.beds != null) reasons.push(home.bedrooms.filter(n => intent.exact ? n === intent.beds : n >= intent.beds!).join(" / ") + " bed layout");
      if (intent.maxPrice != null || intent.minPrice != null) reasons.push("Within your budget");
      matches.push({home,score,reasons,evidence:[...new Set(proof)],prices:published(fits),matched:matchedOf(home,fits)});
    }
    const coverage = [...counts.values()].sort((a,b)=>a.city.localeCompare(b.city));
    return { matches, statusCounts, coverage };
  }

  /** The sizes of one home that a search was about, and their price. */
  function matchedLayout(home: PropertyRecord, params: URLSearchParams) {
    const intent = understand(params);
    const fits = fitting(home,intent,budgetCurrency(intent));
    return fits.length ? matchedOf(home,fits) : undefined;
  }

  /** The published prices of every available home, and every size of it, that a search returns. */
  function pricesFor(params: URLSearchParams) {
    const intent = understand(params);
    return match(intent).matches.filter(({home}) => isAvailable(home) && (!intent.status || home.status === intent.status)).flatMap(row => row.prices);
  }

  /** The public API: one ranked list, with waiting lists after the homes someone can move into. */
  function searchProperties(params: URLSearchParams) {
    const intent = understand(params);
    const { matches, statusCounts, coverage } = match(intent);
    const inStatus = matches.filter(({home}) => !intent.status || (intent.status === "waitlist" ? isWaitlist(home) : intent.status === home.status));
    return {
      ...page(arrange(inStatus,intent,params.get("sort")),pageStart(params),pageSize(params)),
      /** How many of the total are vacancies, and how many are places in a queue. The rest are directory buildings. */
      availableCount: inStatus.filter(({home}) => isAvailable(home)).length,
      waitlistCount: inStatus.filter(({home}) => isWaitlist(home)).length,
      cities: coverage.map(row=>row.city), coverage, statusCounts, interpreted: intent.interpreted, spans: spansFor(intent,inStatus.length>0),
    };
  }

  /**
   * The pages: homes a publisher says are available today, waiting lists and directory buildings, never in one
   * list. The one that was asked for fills the page and the others show their first few rows.
   */
  function searchHomes(params: URLSearchParams) {
    const intent = understand(params);
    const { matches, coverage } = match(intent);
    const asked = intent.status === "housing-directory" ? "directory" : intent.status === "waitlist" ? "waitlist" : "available";
    const vacancies = matches.filter(({home}) => isAvailable(home));
    const offered = ({home}: Match) => asked !== "available" || !intent.status || home.status === intent.status;
    const groups = {
      available: asked === "available" ? vacancies.filter(offered) : [],
      waitlist: matches.filter(row => isWaitlist(row.home) && offered(row)),
      directory: matches.filter(({home}) => home.status === "housing-directory"),
    };
    const list = (name: keyof typeof groups) => {
      const rows = arrange(groups[name],intent,params.get("sort"));
      return name === asked ? page(rows,pageStart(params),pageSize(params)) : page(rows,0,PREVIEW);
    };
    const offers = (status: PropertyRecord["status"]) => vacancies.filter(({home}) => home.status === status).length;
    const checked = groups[asked].map(({home}) => home.updatedAt).sort();
    const currencies = new Set([...groups.available, ...groups.waitlist].filter(row => row.prices.length).map(({home}) => currencyOf(home)));
    return {
      asked, available: list("available"), waitlist: list("waitlist"), directory: list("directory"),
      /** Vacancies by offer, before the offer itself is considered. */
      offers: { "for-rent": offers("for-rent"), "for-sale": offers("for-sale") },
      coverage,
      /** The oldest and newest check among everything listed. */
      checked: checked.length ? { from: checked[0], to: checked[checked.length-1] } : null,
      /** Prices in more than one currency, so each has to name its own. */
      mixed: currencies.size > 1,
      status: intent.status,
      city: intent.city && (knownCities.find(name => normalize(name) === normalize(intent.city)) ?? intent.city),
      near: intent.near?.point[0] ?? null,
      /** How many separate things the search asks for. */
      conditions: intent.interpreted.length + (intent.terms.length ? 1 : 0),
      spans: spansFor(intent, Object.values(groups).some(group => group.length)),
    };
  }

  return { publishers: new Set(homes.map(home => home.source)), findProperty, understand, searchProperties, searchHomes, matchedLayout, pricesFor };
}
export type Catalog = ReturnType<typeof catalog>;
export type HomeSearch = ReturnType<Catalog["searchHomes"]>;
export type FoundHome = HomeSearch["available"]["results"][number];

export const today = catalog(listings as PropertyRecord[]);
export const { publishers, findProperty, understand, searchProperties, searchHomes, matchedLayout } = today;
