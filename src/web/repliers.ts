/**
 * Repliers: its listings as our homes, and the one way they are asked for. What a listing does not say stays absent, and
 * what cannot be true is left out: some accounts get texts and digits in disorder ("tcKihen", "011100-05").
 * Its terms forbid copies, so nothing that comes from here may be written to a file, a table or a log.
 */
import { SQFT } from "../engine/words";
import { SOURCE } from "./sampleMarket";
import type { Feature, Home, Included, LatLon, Market, Place } from "../engine/types";

/* ---------------------------------------------------------------- words and numbers that can be believed */

type Raw = Record<string, any>;
const textOf = (value: unknown) => typeof value === "string" || typeof value === "number" ? String(value).normalize("NFC").trim() : "";
/** A number written as one, such as 3, "3" or "2800.00". Neither ".10" nor "1.00.2" is. */
const numberOf = (value: unknown, least: number, most: number) => { const text = textOf(value), n = /^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(text) ? Number(text) : NaN; return n >= least && n <= most ? n : undefined; };
const wholeOf = (value: unknown, least: number, most: number) => { const n = numberOf(value, least, most); return Number.isInteger(n) ? n : undefined; };

const prefix = /^(?:Mc|Mac|De|Du|La|Le|Les|Van|Von|Fitz|St|O|D|L)(?=\p{Lu})/u;
function isWord(word: string) {
  if (/^\d{1,4}(?:st|nd|rd|th|e|er)?$/i.test(word) || /^[A-Z]\d{1,2}$/.test(word)) return true; // "16th", "C1"
  const letters = word.replace(/[.,'’()]/g, "").replace(prefix, ""), plain = letters.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return !/[^\p{L}]/u.test(letters) && !/\p{Ll}\p{Lu}/u.test(letters) && !/(\p{L})\1\1/u.test(plain) && (plain.length < 4 || /[aeiouy]/.test(plain)) && !/[^aeiouy]{6}/.test(plain.replace("ght", ""));
}
/** Whether a name looks like the name of a street or a neighbourhood. */
export const isName = (text: string) => /^[\p{L}\d][\p{L}\d .,'’&/()–-]{1,48}$/u.test(text) && /\p{L}{2}/u.test(text) && !/\s{2}/.test(text) && text.split(/[\s/&–-]+/).filter(Boolean).every(isWord);
/** "MAITLAND CROSSING" is "Maitland Crossing". */
const cased = (name: string) => /\p{Ll}/u.test(name) ? name : name.toLowerCase().replace(/(?<=^|[\s/(.–-]|\b[od]['’])\p{L}/gu, letter => letter.toUpperCase());
/** What people write where they have no neighbourhood to name. */
const nowhere = /^(?:none|n\/?a|no|other|unknown|see remarks|(?:not|none) (?:in|on|applicable|available|assigned).*|metes.*)$/i;
/** The name of a city as people write it, or nothing for "Other" and the like. Some lists have "Lee'S Summit" and "Mc Minnville". */
export const placeName = (raw: string) => { const name = cased(raw.trim()).replace(/(['’])S\b/g, "$1s").replace(/\bMc (?=\p{Lu})/gu, "Mc"); return isName(name) && !nowhere.test(name) ? name : undefined; };
/** Letters in disorder sometimes still look like a word. Who mixes up one name mixes up all of them, so a field that fails too often is not believed anywhere. */
const believed = (names: string[]) => { const given = names.filter(Boolean); return given.length > 0 && given.filter(name => !isName(name)).length <= given.length * .4; };

const suffixes = /^(?:st|street|ave|avenue|av|rd|road|blvd|boulevard|boul|cres|crescent|dr|drive|crt|ct|court|lane|ln|way|pl|place|terr|terrace|sq|square|gate|circ|cir|circle|tr|trail|pkwy|parkway|hwy|highway|gdns|gardens|grve|grove|hts|heights|path|row|mews|quay|walk|rue|ch|chemin|common|hill|link|manor|close|bay|rise|point|pt|landing|green|park|view|trl|cv|cove|loop|run|pass|pike|xing|crossing|bend|ridge|alley|aly)$/i;
const sides: Record<string, string> = { north: "N", south: "S", east: "E", west: "W", northeast: "NE", northwest: "NW", southeast: "SE", southwest: "SW", nord: "N", sud: "S", est: "E", ouest: "O" };
const sideOf = (text: string) => /^(?:[nsew]|[ns][ew])$/i.test(text) ? text.toUpperCase() : sides[text.toLowerCase()];
/** "1204-101 Maple St W" in Canada and "101 W Maple St #1204" in the United States, as people write it there. */
function streetOf(address: Raw, american: boolean) {
  const number = textOf(address.streetNumber).toUpperCase(), name = textOf(address.streetName), suffix = textOf(address.streetSuffix), unit = /^(?:[A-Z]|[A-Z]{0,3}\d{1,5}(?:-\d{1,4})?[A-Z]?)$/.exec(textOf(address.unitNumber).replace(/^(?:#|unit|apt|suite|ste)[\s.]*/i, "").toUpperCase())?.[0];
  if (!/^[1-9]\d{0,5}[A-Z]?$/.test(number) || !isName(name)) return undefined;
  return [unit && !american ? `${unit}-${number}` : number, sideOf(textOf(address.streetDirectionPrefix)), cased(name), suffixes.test(suffix) && suffix[0].toUpperCase() + suffix.slice(1).toLowerCase(), sideOf(textOf(address.streetDirection)), unit && american && `#${unit}`].filter(Boolean).join(" ");
}

/** The lower end of "600-699", because no more than that is promised. */
function sizeOf(value: unknown): number | null {
  const [, low, high] = /^([1-9]\d{2,4})(?:\s*-\s*([1-9]\d{2,4})|\s*\+)?$/.exec(textOf(value).replaceAll(",", "").replace(/(?<=^\d{3,5})\.\d+$/, "")) ?? [];
  return low && +low >= 150 && +low <= 12_000 && (!high || +high > +low && +high <= +low * 2.5) ? Math.round(+low / SQFT * 100) / 100 : null;
}

/* ---------------------------------------------------------------- one listing */

const no = /^(?:n|no|none|false|not (?:allowed|permitted|included))$/i, yes = /^(?:y|yes|true|incl\.?|included)$/i;
/** Only words we know count. The rest is as good as silence. */
const says = (value: unknown, known: RegExp = yes) => { if (typeof value === "boolean") return value; const text = textOf(value); return no.test(text) ? false : yes.test(text) || known.test(text) ? true : undefined; };
function featuresOf({ details = {}, condominium }: Raw, year: number | undefined, now: Date): Home["features"] {
  const condo: Raw = condominium ?? {}, spaces = [details.numParkingSpaces, details.numGarageSpaces].some(n => wholeOf(n, 1, 20)), amenities: string[] = [condo.amenities, condo.ammenities].flat().map(textOf);
  const found: Partial<Record<Feature, boolean | undefined>> = {
    balcony: says(details.balcony, /^(?:open|enclosed|encl|terr)$|\b(?:balcony|terrace)\b/i),
    lift: says(details.elevator) ?? (amenities.some(a => /^elevators?$/i.test(a)) || undefined),
    newBuild: /^new$/i.test(textOf(details.yearBuilt)) || year != null && year >= now.getFullYear() - 1 || undefined,
    // One kind of animal is not every kind, and "conditional" is something to ask about.
    pets: says(condo.pets, /^(?:yes\b.*|all|allowed|permitted|cats ok, dogs ok.*)$/i),
    laundry: says(condo.ensuiteLaundry) || /^(?:main|upper|lower|in[- ]suite|ensuite)(?: level| floor)?$/i.test(textOf(details.laundryLevel)) || undefined,
    parking: spaces || says(condo.fees?.parkingIncl) || /^(?:common|surface)$|\b(?:owned|exclusive|underground|garage|carport|driveway|off street|parking lot|parking spaces?|assigned|reserved)\b/i.test(textOf(condo.parkingType)) || (no.test(textOf(condo.parkingType)) ? false : undefined),
    storage: says(condo.locker, /^(?:owned|exclusive|common|ensuite|ensuite\+(?:owned|common|exclusive))$/i),
    furnished: /^unfurnished$/i.test(textOf(details.furnished)) ? false : says(details.furnished, /^furnished$/i),
    airConditioning: says(details.airConditioning, /^(?!.*\bno\b).*\b(?:central|window unit|wall unit|wall\/window unit|heat pump|ductless)\b/i),
  };
  return Object.fromEntries(Object.entries(found).filter(([, value]) => value !== undefined));
}
const paid: [Included, string][] = [["heat", "heatIncl"], ["water", "waterIncl"], ["electricity", "hydroIncl"]];
const rents = [500, 20_000], prices = [50_000, 30_000_000], feeOf = (value: unknown) => numberOf(value, 20, 5_000);
/** A parking space or a locker can be let too, and is no home. */
const noHome = /parking|locker|\bland\b|office|commercial|industrial|store|warehouse|\broom\b/i;
export const photoOf = (path: unknown): Home["photo"] => typeof path === "string" && /^[\w-]+(?:\/[\w-]+)*(?:\.[\w-]+)*\.(?:jpe?g|png|webp)$/i.test(path) ? { url: `https://cdn.repliers.io/${path}?class=medium`, kind: "listing", credit: SOURCE } : undefined;

export interface Box { box: [south: number, west: number, north: number, east: number] }
/** The position, or null when none is published. Nothing at all when it is somewhere else: there is more than one Hamilton. */
function positionOf(map: Raw | undefined, [south, west, north, east]: Box["box"] = [-90, -180, 90, 180]): LatLon | null | undefined {
  const [lat, lon] = [map?.latitude, map?.longitude].map(value => Number.parseFloat(textOf(value)));
  if (!lat || !lon) return null;
  return lat >= south && lat <= north && lon >= west && lon <= east ? [lat, lon].map(n => Math.round(n * 1e5) / 1e5) as LatLon : undefined;
}
/** The neighbourhood on our own list that is nearest, within a walk of half an hour. */
function nearestArea(at: LatLon | null, places: Place[]) {
  if (!at) return undefined;
  const far = ({ at: [lat, lon] }: Place) => Math.hypot((lon - at[1]) * Math.cos(lat * Math.PI / 180), lat - at[0]) * 111_195;
  return places.filter(p => p.kind === "area" && far(p) < 2500).sort((a, b) => far(a) - far(b))[0]?.name;
}

/** The listings of one city as homes, without repeats and without those that may not be shown or cannot be true. A box, when there is one, says how far the city reaches. */
export function homesFrom(listings: unknown[], market: Pick<Market, "id" | "name" | "places" | "country">, { box }: Partial<Box> = {}, now = new Date()): Home[] {
  const list = listings.filter((l): l is Raw => Boolean(l) && typeof l === "object"), checkedAt = now.toISOString(), found = new Map<string, Home>();
  const field = (name: string) => list.map(l => textOf(l.address?.[name])), streets = believed(field("streetName")), quarters = believed(field("neighborhood"));
  for (const listing of list) {
    const { details = {}, condominium, address = {}, permissions = {} }: Raw = listing, mls = textOf(listing.mlsNumber), tenure = { lease: "rent", sale: "buy" }[textOf(listing.type).toLowerCase()] as Home["tenure"] | undefined;
    const [least, most] = tenure === "rent" ? rents : prices, price = numberOf(listing.listPrice, least, most), at = positionOf(listing.map, box);
    if (!/^[A-Z0-9-]{4,24}$/i.test(mls) || !tenure || price == null || at === undefined || !/^A?$/i.test(textOf(listing.status))) continue;
    // Repliers states what the board allows. Without these two nobody who is not signed in may see it.
    if ([permissions.displayPublic, permissions.displayInternetEntireListing].some(p => textOf(p) === "N") || /commercial/i.test(textOf(listing.class)) || noHome.test(textOf(details.propertyType))) continue;
    const quarter = textOf(address.neighborhood).replace(/\s+[A-Z]\d{1,2}$/, ""), area = quarters && isName(quarter) && !nowhere.test(quarter) ? cased(quarter) : nearestArea(at, market.places) ?? market.name;
    const street = streets && textOf(permissions.displayAddressOnInternet) !== "N" ? streetOf(address, market.country === "US") : undefined, year = wholeOf(details.yearBuilt, 1800, now.getFullYear() + 3), listed = Date.parse(/^20\d\d-\d\d-\d\d/.test(textOf(listing.listDate)) ? listing.listDate : "");
    // What an owner pays for the building is no cost of somebody who rents.
    const fees = tenure === "buy" ? feeOf(condominium?.fees?.maintenance) ?? feeOf(details.HOAFee) : undefined, photo = photoOf(listing.images?.[0]);
    found.set(mls, {
      id: `sample.${market.id}.${mls}`, market: market.id, title: street ?? `${area}, ${mls}`, area, city: market.name, tenure, price, ...(fees ? { fees } : {}),
      includes: paid.flatMap(([thing, key]) => says(condominium?.fees?.[key]) ? [thing] : []),
      rooms: wholeOf(details.numBedrooms, 0, 12) ?? null, size: sizeOf(details.sqft), floor: null, floors: null, year: year ?? null, features: featuresOf(listing, year, now),
      access: { kind: "application", only: [] }, at, ...(photo ? { photo } : {}), url: "https://repliers.com/", ...(listed <= now.getTime() ? { listedAt: new Date(listed).toISOString() } : {}), checkedAt, place: {},
    });
  }
  return [...found.values()];
}

/* ---------------------------------------------------------------- asking for them */

export const fields = "mlsNumber,status,class,type,listPrice,listDate,address,map,permissions,images[1],condominium,details.numBedrooms,details.sqft,details.propertyType,details.yearBuilt,details.balcony,details.elevator,details.furnished,details.airConditioning,details.numParkingSpaces,details.numGarageSpaces,details.laundryLevel,details.HOAFee";
const GAP = 1050, PATIENCE = 9000;
/** A sample account may ask once a second. Pages and routes are built apart from each other, so the line they stand in belongs to the whole server. */
const gate: { turn: Promise<unknown>; last: number } = (globalThis as any).repliersGate ??= { turn: Promise.resolve(), last: 0 };
const pause = (ms: number) => ms > 0 ? new Promise(done => setTimeout(done, ms)) : undefined;
export type Query = Record<string, string | number | boolean | string[]>;

/** One question to /listings. It throws when there is no good answer, and the error never holds the key. */
export function listingsOf(key: string, query: Query, send: typeof fetch = fetch): Promise<{ count?: number; numPages?: number; listings?: unknown[]; aggregates?: any }> {
  const url = `https://api.repliers.io/listings?${new URLSearchParams(Object.entries(query).flatMap(([name, value]) => [value].flat().map(v => [name, String(v)])))}`;
  const answer = gate.turn.then(async () => {
    for (let again = false; ; again = true) {
      await pause(gate.last + GAP - Date.now()); gate.last = Date.now();
      const got = await send(url, { headers: { "REPLIERS-API-KEY": key, Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(PATIENCE) });
      if (got.ok) return got.json();
      if (got.status !== 429 || again) throw new Error(`Repliers answered ${got.status}`); // another server may have asked in the same second
    }
  });
  gate.turn = answer.catch(() => {}); return answer;
}
