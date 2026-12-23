/** Every market the daily job builds: what it is, where its homes come from and what is known about living there. */
import type { Market, Place } from "../../src/engine/types";
import type { Names } from "./geometry";
import type { Adapter } from "./sources/adapter";
import { stockholm } from "./sources/stockholm";
import { helsinki } from "./sources/helsinki";
import { newyork } from "./sources/newyork";
import { uppsala } from "./sources/uppsala";
import { gothenburg } from "./sources/gothenburg";
import { edmonton } from "./sources/edmonton";
import stockholmPlaces from "./places/stockholm";
import helsinkiPlaces from "./places/helsinki";
import newyorkPlaces from "./places/newyork";
import uppsalaPlaces from "./places/uppsala";
import gothenburgPlaces from "./places/gothenburg";
import edmontonPlaces from "./places/edmonton";

export type Rows = Partial<Record<Place["kind"], [name: string, lat: number, lon: number, ...also: string[]][]>>;
const placesFrom = (rows: Rows): Place[] => Object.entries(rows).flatMap(([kind, list]) => list.map(([name, lat, lon, ...also]) => ({ name, ...(also.length ? { also } : {}), at: [lat, lon] as [number, number], kind: kind as Place["kind"] })));

export interface MarketPlan extends Omit<Market, "checkedAt" | "homes" | "measures"> {
  read: Adapter;
  /** South, west, north, east. A home outside it is a mistake. */
  box: [number, number, number, number];
  rent: [least: number, most: number]; // plausible monthly rent
  /** Storeys in metres where nothing better is known: a detached or row house, and a larger building. */
  usual: { house: number; block: number };
  /** The names of shops for a weekly shop, and of schools for children. */
  names: Names;
  /** Share of homes that must have a plan, 0.7 when absent. */
  planned?: number;
  /** How far a home's building may be from its coordinate, 25 metres when absent. */
  within?: number;
  timetableDay?: string; // an ordinary Tuesday covered by the feeds
  feeds?: { name: string; url: string; licence: string }[];
}

const SWEDEN: Names = {
  grocery: /^(ica|(stora )?coop|x:?-?tra|willys|hemköp|lidl|city gross|tempo|netto|handlar'?n|matdax|matöppet|nära dej|matrebellerna|prisxtra|paradiset)\b/i,
  school: /skola|school|gymnasi|lyc[ée]e|montessori|vittra/i, notSchool: /förskol|folkhögskol|kultur|dans|musik|trafik|körskol|simskol|fritids|konst|kurs|preschool|driving|yrkes|resurs|rid|seglar/i,
};

export const MARKETS: Record<string, MarketPlan> = {
  stockholm: {
    id: "stockholm", country: "SE", name: "Stockholm", region: "Stockholm region", currency: "SEK", locale: "sv-SE", timeZone: "Europe/Stockholm", sizeUnit: "m2", counts: "rooms",
    centre: { name: "T-Centralen", at: [59.3317, 18.0617] }, places: placesFrom(stockholmPlaces),
    // The last ordinary price. Sold at half price until 2 December 2026; no decision for 2027 was found.
    living: { transitPass: { amount: 1060, source: "SL 30-day ticket, ordinary price 2026, reported by Dagens PS: https://www.dagensps.se/privatekonomi/manadskortet-dubbelt-sa-dyrt-2027-men-har-kan-du-behalla-rabatten-i-januari/" } },
    source: { name: "Bostadsförmedlingen i Stockholm", url: "https://bostad.stockholm.se/bostad/" },
    read: stockholm, box: [58.6, 16.5, 60.4, 19.6], rent: [1000, 60000], usual: { house: 6, block: 12 }, names: SWEDEN,
    timetableDay: "20270119",
    // Trafiklab publishes this feed with a key. The Mobility Database keeps an open copy of each day's file.
    feeds: [{ name: "GTFS Regional, SL (Samtrafiken i Sverige AB, Trafiklab)", url: "https://files.mobilitydatabase.org/mdb-3237/latest.zip", licence: "CC0 1.0" }],
  },
  helsinki: {
    id: "helsinki", country: "FI", name: "Helsinki", region: "Helsinki region", currency: "EUR", locale: "fi-FI", timeZone: "Europe/Helsinki", sizeUnit: "m2", counts: "rooms",
    centre: { name: "Helsinki Central", at: [60.1710, 24.9414] }, places: placesFrom(helsinkiPlaces),
    living: { transitPass: { amount: 75.3, source: "HSL 30-day ticket, zones AB, from 1 January 2027: https://www.sttinfo.fi/tiedote/72447894/" } },
    source: { name: "A-Kruunu", url: "https://a-kruunu-markkinointihaku.etampuuri.fi/" },
    read: helsinki, box: [59.9, 24.0, 60.8, 25.6], rent: [200, 4000], usual: { house: 6, block: 15 },
    names: { grocery: /^([ks][ -]?(market|supermarket|citymarket)|k-?citymarket|citymarket|prisma|alepa|lidl|sale|m-market|food market)\b/i, school: /koulu|school|lukio|skola|gymnasi/i, notSchool: /päiväkoti|esikoulu|autokoulu|ajokoulu|musiikki|tanssi|ratsastus|aikuis|kansalais|kesä|kieli|koulutus|preschool|driving|daycare/i },
    timetableDay: "20270119",
    feeds: [{ name: "HSL GTFS (Helsinki Region Transport)", url: "https://infopalvelut.storage.hsldev.com/gtfs/hsl.zip", licence: "CC BY 4.0" }],
  },
  newyork: {
    id: "newyork", country: "US", name: "New York City", region: "New York City", currency: "USD", locale: "en-US", timeZone: "America/New_York", sizeUnit: "sqft", counts: "bedrooms",
    centre: { name: "Times Square", at: [40.7553, -73.987] }, places: placesFrom(newyorkPlaces),
    // There is no monthly pass any more. The most a rider pays is the weekly cap of 35 dollars, 52 weeks over 12 months.
    living: { transitPass: { amount: 151.67, source: "MTA weekly fare cap of $35 from 4 January 2026, times 52 weeks over 12 months: https://www.mta.info/fares-tolls/2025-changes" } },
    source: { name: "NYC Housing Connect", url: "https://housingconnect.nyc.gov/PublicWeb/", terms: "https://www.nyc.gov/main/terms-of-use" },
    read: newyork, box: [40.47, -74.3, 40.95, -73.65], rent: [200, 9000], within: 5, planned: 0, // most lotteries are for houses still being built
    usual: { house: 8, block: 15 },
    names: { grocery: /super ?market|key food|c-?town|food ?town|food (bazaar|universe|dynasty|fair|emporium)|associated|western beef|fine fare|\baldi\b|\blidl\b|trader joe|whole foods|stop (&|and) shop|gristedes|morton williams|d.?agostino|fairway|pioneer|\bbravo\b|met ?fresh(?!ener)|cherry valley|compare foods|shop ?rite|h ?mart|costco|wegmans|citarella|westside market|price ?choice|99 ranch|ideal food|\btarget\b/i, school: /school|academy|\bP\.?S\.?\s?\d|\bM\.?S\.?\s?\d|\bI\.?S\.?\s?\d|charter|prep|elementary|yeshiva/i, notSchool: /play ?school|children|nursery|montessori|driving|dance|music|beauty|karate|martial|language|swim|cooking|bartend|preschool|pre-k|daycare|day care|barber|security|nursing|art school|after ?school|training|sunday|real estate|computer|sport|soccer/i },
    timetableDay: "20261215",
    feeds: ["gtfs_subway", "gtfs_bx", "gtfs_m", "gtfs_b", "gtfs_q", "gtfs_busco"].map(file => ({ name: `MTA ${file}`, url: `https://rrgtfsfeeds.s3.amazonaws.com/${file}.zip`, licence: "MTA data feed terms: https://www.mta.info/developers/terms-and-conditions" })),
  },
  uppsala: {
    id: "uppsala", country: "SE", name: "Uppsala", region: "Uppsala region", currency: "SEK", locale: "sv-SE", timeZone: "Europe/Stockholm", sizeUnit: "m2", counts: "rooms",
    centre: { name: "Stora torget", at: [59.8586, 17.6389] }, places: placesFrom(uppsalaPlaces),
    living: { transitPass: { amount: 1195, source: "UL 30-day ticket from 7 January 2027: https://via.tt.se/pressmeddelande/4613860/" } },
    source: { name: "Uppsala Bostadsförmedling", url: "https://bostad.uppsala.se/" },
    read: uppsala, box: [59.25, 16.6, 60.75, 18.8], rent: [1000, 60000], usual: { house: 6, block: 12 }, names: SWEDEN,
    timetableDay: "20270119",
    feeds: [{ name: "GTFS Regional, UL (Samtrafiken i Sverige AB, Trafiklab)", url: "https://files.mobilitydatabase.org/mdb-3238/latest.zip", licence: "CC0 1.0" },
      { name: "GTFS Regional, SL (Samtrafiken i Sverige AB, Trafiklab)", url: "https://files.mobilitydatabase.org/mdb-3237/latest.zip", licence: "CC0 1.0" }], // for the commuter train to Stockholm
  },
  gothenburg: {
    id: "gothenburg", country: "SE", name: "Gothenburg", region: "Gothenburg region", currency: "SEK", locale: "sv-SE", timeZone: "Europe/Stockholm", sizeUnit: "m2", counts: "rooms",
    centre: { name: "Brunnsparken", at: [57.7067, 11.968] }, places: placesFrom(gothenburgPlaces),
    living: { transitPass: { amount: 890, source: "Västtrafik 30-day ticket, one zone, from 9 June 2026: https://via.tt.se/pressmeddelande/4325982/" } },
    source: { name: "Boplats Väst", url: "https://boplats.se/" },
    read: gothenburg, box: [57.2, 11.3, 58.6, 13.2], rent: [1000, 60000], usual: { house: 6, block: 12 }, names: SWEDEN,
    timetableDay: "20270119",
    feeds: [{ name: "GTFS Regional, Västtrafik (Samtrafiken i Sverige AB, Trafiklab)", url: "https://files.mobilitydatabase.org/mdb-3248/latest.zip", licence: "CC0 1.0" }],
  },
  edmonton: {
    id: "edmonton", country: "CA", name: "Edmonton", region: "Edmonton", currency: "CAD", locale: "en-CA", timeZone: "America/Edmonton", sizeUnit: "sqft", counts: "bedrooms",
    centre: { name: "Churchill Square", at: [53.5444, -113.4903] }, places: placesFrom(edmontonPlaces),
    living: { transitPass: { amount: 102, source: "Edmonton Transit adult monthly Arc cap, reported by CTV News: https://ctvnews.ca/edmonton/article/edmonton-increasing-transit-fares-adding-new-passes" } },
    source: { name: "HomeEd", url: "https://myhomeed.ca/edmonton-rental-search/" },
    read: edmonton, box: [53.3, -113.75, 53.72, -113.2], rent: [200, 6000], usual: { house: 6, block: 11 },
    names: { grocery: /safeway|save-?on|sobeys|superstore|no frills|freshco|walmart|costco|\biga\b|co-?op|t&t|italian centre|lucky|h&w|supermarket|loblaws|wholesale club/i, school: /school|academy|coll[eè]ge|école/i, notSchool: /play ?school|children|nursery|montessori|driving|dance|music|beauty|karate|martial|language|swim|preschool|pre-school|daycare|kinder|massage|art school|training|trades|theological/i },
    timetableDay: "20270119",
    feeds: [{ name: "Edmonton Transit Service GTFS", url: "https://gtfs.edmonton.ca/TMGTFSRealTimeWebService/GTFS/GTFS.zip", licence: "City of Edmonton Open Data Terms of Use: https://data.edmonton.ca/stories/s/City-of-Edmonton-Open-Data-Terms-of-Use/msh8-if28/" }],
  },
};
