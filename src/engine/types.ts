/**
 * The contract between the market data, the decision engine and the interface. docs/product.md explains the ideas.
 * Everything here is plain JSON, so a brief or a decision can be stored, sent or replayed.
 */

/* ------------------------------------------------------------------ markets and homes: public/markets/*.json */

export type Tenure = "rent" | "buy";
export type LatLon = [lat: number, lon: number];

export interface Market {
  id: string; // "stockholm"
  country: string; // ISO 3166-1 alpha-2, "SE"
  name: string; // "Stockholm"
  region: string; // what it covers, "Stockholm region"
  currency: string; // ISO 4217
  locale: string; // for numbers and dates, "sv-SE"
  timeZone: string;
  sizeUnit: "m2" | "sqft"; // what people there use; homes always store square metres
  /** How homes are counted there: every room, or bedrooms only. `rooms` in a home follows it. */
  counts: "rooms" | "bedrooms";
  centre: { name: string; at: LatLon };
  /** Places people name: stations, districts, campuses, big employers. */
  places: Place[];
  /** Typical monthly costs that a rent usually leaves out, with a source, so the total is honest. */
  living: { transitPass?: Cost; electricityPerM2?: Cost; mortgageRate?: number };
  source: { name: string; url: string; terms?: string };
  checkedAt: string; // ISO date and time of the last successful fetch
  homes: number;
  /** How many of them close at which moment, in ms, earliest first. So a count stays right between two checks. */
  closes?: [at: number, homes: number][];
  /** Which measures exist here. The interface never promises what a market cannot show. */
  measures: MeasureId[];
  /** Listings for trying the search, with the state or province. Nobody can rent or buy these homes, and every page that shows one says so. */
  sample?: { state: string; /** How many there are in the city, when only a part of them is here. */ all?: Partial<Record<Tenure, number>> };
}
export interface Cost { amount: number; source: string }
export interface Place { name: string; also?: string[]; at: LatLon; kind: "station" | "area" | "campus" | "work" | "landmark" }

export interface Home {
  id: string;
  market: string;
  title: string; // street address, or the building's name
  area: string; // neighbourhood or municipality
  city: string;
  tenure: Tenure;
  price: number | null; // monthly rent, or asking price
  /** Fees the publisher states on top of the price, per month. */
  fees?: number;
  /** What the publisher says the rent already covers. */
  includes: Included[];
  rooms: number | null; // in the market's own way of counting
  size: number | null; // square metres
  floor: number | null; // 0 is street level
  floors: number | null; // in the building
  year: number | null;
  /** true and false are published facts; a missing key means the publisher does not say. */
  features: Partial<Record<Feature, boolean>>;
  /** Who may have it and how it is given out. */
  access: Access;
  at: LatLon | null;
  /** Key into <market>-plans.json: the buildings around this home. */
  plan?: string;
  /** Authorized photograph of the home or its street, with credit and licence. */
  photo?: { url: string; kind: "listing" | "street"; date?: string; credit?: string; creditUrl?: string; license?: string; licenseUrl?: string };
  /** Verified Google Street View metadata (only ID, heading and capture date — never cached images). */
  streetView?: { panoId: string; heading?: number; date?: string };
  url: string;
  listedAt?: string;
  checkedAt: string;
  expiresAt?: string;
  place: Measures;
  /** Minutes by public transport, door to door on a weekday morning: to the centre, then to each of market.places in order. -1 is not known. Joined from <market>-addresses.json when a market is loaded. */
  travel?: number[];
}
/** <market>-addresses.json. `at` is keyed by a home's position with five decimals, "59.22192,17.94057". */
export interface Travel { to: string[]; at: Record<string, { minutes: number[] }> }
export type Included = "heat" | "water" | "electricity" | "internet";
export type Feature =
  | "balcony" | "lift" | "newBuild" | "renovated" | "pets" | "laundry" | "dishwasher" | "parking" | "storage" | "yard" | "furnished" | "accessible" | "airConditioning";
export interface Access {
  kind: "open" | "queue" | "lottery" | "application";
  /** Only for these people. Empty means any adult can apply. */
  only: ("students" | "youth" | "seniors" | "income" | "shortTerm")[];
  /** Years of queueing that similar homes went for: lower and upper quartile. */
  queueYears?: [number, number];
  /** Given to whoever answers first or with little queueing. */
  quick?: boolean;
  applyBy?: string;
  /** Gross household income the publisher asks for, by number of people. It says who can apply and never ranks. */
  income?: { people: number; least?: number; most?: number; per: "month" | "year" }[];
}

/** Facts computed from open maps. Every one can be missing. */
export interface Measures {
  sun?: Sun;
  /** Share of the sky a window on this floor sees above the roofs around it, 0 to 1, averaged over the sides. */
  sky?: number;
  noise?: { level: number; road?: { name: string; metres: number }; rail?: { metres: number } }; // level 0 calm to 1 loud
  transit?: { name: string; mode: "metro" | "rail" | "tram" | "bus" | "ferry"; metres: number; toCentre: number }; // minutes door to door
  grocery?: Near;
  park?: Near;
  water?: Near;
  school?: Near;
  gym?: Near;
}
export interface Near { name: string; metres: number }
/**
 * Direct sun at the window, in hours on a clear day, for each side of the building. Publishers rarely say which side a
 * home faces, so the engine works with the whole range and tells people what to ask.
 */
export interface Sun {
  sides: { azimuth: number; december: number; march: number; june: number; morning: number; evening: number }[]; // morning and evening are March hours before 11 and after 15
  /** True when heights around it were partly assumed. */
  assumed: boolean;
}
export type MeasureId = "sun" | "sky" | "noise" | "transit" | "grocery" | "park" | "water" | "school" | "gym";

/** <market>-plans.json: a 220 m wide clip of the city around a home, in decimetres from its centre, x east and y north. */
export interface Plan {
  at: LatLon;
  home: number; // index of the home's building
  buildings: { h: number; p: number[]; a?: 1 }[]; // height in decimetres, outline as x,y pairs, a = assumed height
  roads: { k: "major" | "minor" | "rail"; p: number[] }[];
  green: number[][];
  water: number[][];
}
export type Plans = Record<string, Plan>;

/* ------------------------------------------------------------------ what the person wants */

/** Why someone wants something. The words they use are often a stand-in for one of these. */
export type AimId =
  | "light" | "quiet" | "commute" | "space" | "outdoors" | "view" | "daily" | "work" | "family" | "pets" | "ease" | "condition" | "storage" | "soon" | "value";

export interface Aim {
  id: AimId;
  weight: number; // 0 to 1
  /** A narrower version of the aim, such as "morning" or "evening" sun. */
  mode?: string;
  said: string; // the person's own words
}
/** A condition a home has to meet. */
export type Must =
  | { key: "rooms"; min?: number; max?: number; said: string }
  | { key: "size"; min: number; said: string } // square metres
  | { key: "floor"; min: number; said: string }
  | { key: "area"; names: string[]; said: string }
  | { key: "notArea"; names: string[]; said: string } // the places to leave out. Its own key, so that wanted and unwanted places stand side by side
  | { key: "feature"; feature: Feature; want: boolean; said: string }
  | { key: "commute"; to: Place; minutes: number; said: string }
  | { key: "queue"; years: number; said: string }; // the years they have in the public queue: homes that similar ones needed more for are left out

export interface Brief {
  market: string;
  tenure: Tenure;
  /** The centre of every decision. Without it the engine says so and asks. */
  budget?: { amount: number; said: string };
  musts: Must[];
  aims: Aim[];
  /** Where they go most days. Commutes are measured to here instead of the centre. */
  goTo?: Place;
  people?: number;
  /** Gross household income a year. Only decides which income limits they meet. It never leaves the page: no link and no model gets it. */
  income?: number;
  /** Restricted homes stay hidden unless the person belongs to the group. */
  belongsTo: Access["only"];
}
/** One change to a brief. Everything the interface or a sentence does to a search is a list of these. */
export type Change =
  | { do: "market"; market: string }
  | { do: "tenure"; tenure: Tenure }
  | { do: "budget"; amount: number | null; said: string }
  | { do: "must"; must: Must } // replaces a must with the same key (and feature)
  | { do: "dropMust"; key: Must["key"]; feature?: Feature }
  | { do: "aim"; aim: Aim } // replaces the aim with the same id
  | { do: "dropAim"; id: AimId }
  | { do: "goTo"; place: Place | null }
  | { do: "people"; count: number | null }
  | { do: "income"; year: number | null }
  | { do: "belongsTo"; groups: Access["only"] };

/* ------------------------------------------------------------------ what the engine decides */

/** Every text in a decision is in the language it was asked for. What the engine or the page has to recognise again has an id. */
export interface Decision {
  brief: Brief;
  /** From every open home in the market to the ones that work, one line per condition in the order it was applied. */
  funnel: { label: string; left: number }[];
  ranked: Ranked[]; // everything that meets the musts and the budget, best first
  /** Homes that miss by a little and would beat the best one. */
  nearly: (Ranked & { misses: string })[];
  picks: Pick[];
  /** Every condition in force: what it rules out and what it costs. */
  filters: FilterCost[];
  /** What things cost in this market today, from the published rents. */
  prices: PriceOf[];
  /** Better ways to get what was asked for. At most two, best first. */
  swaps: Swap[];
  /** When nothing meets every condition: the smallest steps that bring homes back, smallest first. */
  closest?: Closest[];
  /** The one question whose answer would change the result most, or none. */
  question?: Question;
}
export interface Ranked {
  id: string;
  fit: number; // 0 to 100
  cost: { total: number; parts: CostPart[] }; // per month
  /** This rent minus what similar homes here ask, per month. Negative is cheaper. */
  against?: number;
  reasons: Reason[]; // strongest first, one per aim
  /** No other home is both cheaper and a better fit. */
  frontier: boolean;
}
export interface CostPart { id: "rent" | "interest" | "fees" | "electricity" | "transit"; label: string; amount: number; estimate?: boolean }
export interface Reason {
  aim: AimId;
  score: number; // 0 to 1
  fact: string; // "3.8 h of sun in March on the south-west side"
  /** Known from the publisher, computed from maps, or not known. */
  basis: "published" | "computed" | "unknown";
  ask?: string; // what to ask at the viewing
}
export interface Pick { kind: "best" | "value" | "stretch"; id: string; why: string; gives: string[]; costs: string[] }
export interface FilterCost {
  id: string; // stable, "budget", "must:rooms", "must:feature:balcony", "aim:light"
  kind: "budget" | "must" | "aim" | "scope";
  label: string;
  rulesOut: number; // homes that come back without it
  /** How much less the best comparable home costs without it, per month. */
  saves?: number;
  drop: Change[]; // what removing it means
  /** For an income that no home here is for: the nearest limit a year, and how far the income is under it (more than 0) or over it (less than 0). */
  limit?: { id: string; amount: number; off: number };
}
export type PriceId = "size" | "closer" | "balcony" | "newBuild" | "lift" | "floor" | "sun" | "calm";
export interface PriceOf { id: PriceId; what: string; perMonth: number; low: number; high: number; homes: number }
export interface Swap {
  id: "balcony-park" | "new-condition" | "rooms-size" | "floor-view" | "area-minutes";
  from: string; // "Big windows"
  to: string; // "Sun on your side of the building"
  why: string; // one sentence with a number from this market
  effect: { homes: number; perMonth?: number };
  accept: Change[];
}
/** `says` continues a sentence, "the closest is 38 min from KTH". `nearest` is the number in it: money, minutes or square metres. */
export interface Closest { kind: "budget" | "commute" | "size"; nearest: number; label: string; says: string; homes: number; changes: Change[] }
export interface Question { id: "budget" | "windows" | "floor" | "people" | "goTo"; ask: string; options: { label: string; changes: Change[] }[] }

/* ------------------------------------------------------------------ the conversation */

export interface Version {
  id: string;
  parent?: string;
  at: number;
  said?: string; // empty when a control was used instead of words
  brief: Brief;
  changes: Change[];
  /** What the receipt in the conversation shows. */
  summary: { homes: number; best?: string; from?: number; label: string };
}
export interface Reply {
  text: string;
  /** Buttons under the reply. Each is a ready change, never a new sentence to parse. */
  offers: { label: string; changes: Change[] }[];
}
/** What somebody told about their life, one line for each side of it. It explains the search and never ranks a home by itself. */
export const topics = ["reason", "present", "household", "daily", "priorities", "tradeoffs", "timing"] as const;
export type Topic = (typeof topics)[number];
export type Profile = Partial<Record<Topic, string>>;
/** A home that the adviser stands behind, with the reason in terms of what the person said. */
export interface Suggestion { id: string; why: string }
/** What stands under the adviser's words: homes, answers somebody can tap, and what was learned about them. */
export interface Advice { homes: Suggestion[]; answers: string[]; profile: Profile }
export type ChatEvent =
  | { type: "step"; text: string }
  | { type: "changes"; changes: Change[] }
  | { type: "text"; delta: string }
  | ({ type: "advice" } & Advice)
  | { type: "done"; by: "model" | "engine" }
  | { type: "error"; message: string };
