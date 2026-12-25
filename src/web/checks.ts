/** Everything that comes from outside is checked here: a brief from a browser, changes and words from the model. Nothing is trusted and what does not hold is left out. */
import { knowledge, startBrief } from "../engine";
import { numbersInWords } from "../engine/language";
import { numberOf } from "../engine/numbers";
import type { Access, AimId, Brief, Change, Feature, Home, LatLon, Market, Must, Place } from "../engine/types";
import { isChinese, type Lang } from "../i18n";
import { hasChinese, scriptOf, toSimplified } from "../i18n/chinese";

export interface MarketData { market: Market; homes: Home[] }

const FEATURES: Feature[] = ["balcony", "lift", "newBuild", "renovated", "pets", "laundry", "dishwasher", "parking", "storage", "yard", "furnished", "accessible", "airConditioning"];
const GROUPS: Access["only"] = ["students", "youth", "seniors", "income", "shortTerm"];
const AIMS = Object.keys(knowledge) as AimId[];
const between = (value: unknown, low: number, high: number): value is number => typeof value === "number" && Number.isFinite(value) && value >= low && value <= high;
const words = (value: unknown, most = 120) => typeof value === "string" ? value.slice(0, most) : "";
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** A place by name, so nobody has to be trusted with coordinates. */
const placeNamed = (name: unknown, market: Market): Place | undefined => typeof name !== "string" ? undefined : market.places.find(p => same(p.name, name) || p.also?.some(a => same(a, name))) ?? (same(name, market.centre.name) ? { ...market.centre, kind: "station" } : undefined);
function placeFrom(raw: any, market: Market): Place | undefined {
  if (!raw || typeof raw.name !== "string" || !Array.isArray(raw.at) || !between(raw.at[0], -90, 90) || !between(raw.at[1], -180, 180)) return undefined;
  return placeNamed(raw.name, market) ?? { name: raw.name.slice(0, 80), at: [raw.at[0], raw.at[1]] as LatLon, kind: "area" };
}
function mustFrom(raw: any, market: Market, place: (raw: any) => Place | undefined, areas?: Set<string>): Must | undefined {
  const said = words(raw?.said);
  switch (raw?.key) {
    case "rooms": { const min = between(raw.min, 0, 12) ? raw.min : undefined, max = between(raw.max, 0, 12) ? raw.max : undefined; return min == null && max == null ? undefined : { key: "rooms", ...(min == null ? {} : { min }), ...(max == null ? {} : { max }), said }; }
    case "size": return between(raw.min, 5, 1000) ? { key: "size", min: raw.min, said } : undefined;
    case "floor": return between(raw.min, 0, 80) ? { key: "floor", min: Math.round(raw.min), said } : undefined;
    case "area": case "notArea": { const names = (Array.isArray(raw.names) ? raw.names : []).filter((n: unknown) => typeof n === "string" && n.length < 80 && (!areas || areas.has(n.toLowerCase()))).slice(0, 12); return names.length ? { key: raw.key as "area" | "notArea", names, said } : undefined; }
    case "queue": return between(raw.years, 0, 60) ? { key: "queue", years: raw.years, said } : undefined;
    case "feature": return FEATURES.includes(raw.feature) && typeof raw.want === "boolean" ? { key: "feature", feature: raw.feature, want: raw.want, said } : undefined;
    case "commute": { const to = place(raw.to); return to && between(raw.minutes, 1, 240) ? { key: "commute", to, minutes: Math.round(raw.minutes), said } : undefined; }
    default: return undefined;
  }
}
const aimFrom = (raw: any) => AIMS.includes(raw?.id) && between(raw.weight, 0, 1) ? { id: raw.id as AimId, weight: raw.weight, said: words(raw.said), ...(raw.mode === "literal" || knowledge[raw.id as AimId].modes?.[raw.mode] ? { mode: raw.mode as string } : {}) } : undefined;

/** A brief as a browser sends it. Everything unknown is dropped, nothing is trusted. */
export function briefFrom(raw: any, market: Market): Brief {
  if (!raw || typeof raw !== "object") return startBrief(market);
  const place = (p: any) => placeFrom(p, market), list = (value: unknown) => Array.isArray(value) ? value.slice(0, 30) : [], goTo = place(raw.goTo);
  return {
    market: market.id, tenure: raw.tenure === "buy" ? "buy" : "rent",
    ...(between(raw.budget?.amount, 1, 1e9) ? { budget: { amount: raw.budget.amount, said: words(raw.budget.said) } } : {}),
    musts: list(raw.musts).map(m => mustFrom(m, market, place)).filter(Boolean) as Must[],
    aims: list(raw.aims).map(aimFrom).filter(Boolean) as Brief["aims"],
    ...(goTo ? { goTo } : {}), ...(between(raw.people, 1, 12) ? { people: Math.round(raw.people) } : {}),
    belongsTo: list(raw.belongsTo).filter(g => GROUPS.includes(g)),
  };
}

const MUSTS: Must["key"][] = ["rooms", "size", "floor", "area", "notArea", "queue", "feature", "commute"];
const said = { type: "string", description: "The person's own words for this" };
const of = (kind: string, properties: Record<string, unknown>, required = Object.keys(properties)) => ({ type: "object", additionalProperties: false, properties: { do: { const: kind }, ...properties }, required: ["do", ...required] });
const must = (key: string, properties: Record<string, unknown>, required = Object.keys(properties)) => of("must", { must: { type: "object", additionalProperties: false, properties: { key: { const: key }, ...properties, said }, required: ["key", ...required, "said"] } });
const number = (minimum: number, maximum: number) => ({ type: "number", minimum, maximum });
/** What the model may ask for. The market, the tenure and an income are the person's alone to say. */
export const changeList = { type: "array", maxItems: 8, items: { anyOf: [
      of("budget", { amount: number(1, 1e9), said }),
      must("rooms", { min: number(0, 12), max: number(0, 12) }, []), must("size", { min: number(5, 1000) }), must("floor", { min: number(0, 80) }),
      must("area", { names: { type: "array", items: { type: "string" }, maxItems: 12 } }), must("notArea", { names: { type: "array", items: { type: "string" }, maxItems: 12 } }), must("queue", { years: number(0, 60) }), must("feature", { feature: { enum: FEATURES }, want: { type: "boolean" } }),
      must("commute", { to: { type: "string", description: "The exact name of a listed place" }, minutes: number(1, 240) }),
      of("dropMust", { key: { enum: MUSTS }, feature: { enum: FEATURES } }, ["key"]),
      of("aim", { aim: { type: "object", additionalProperties: false, properties: { id: { enum: AIMS }, weight: number(0, 1), mode: { type: "string" }, said }, required: ["id", "weight", "said"] } }),
      of("dropAim", { id: { enum: AIMS } }), of("goTo", { place: { type: "string", description: "The exact name of a listed place" } }), of("people", { count: number(1, 12) }),
    ] } } as const;
/** The model's changes, checked one by one in code. What does not hold is left out. */
export function changesFrom(raw: any, { market, homes }: MarketData): Change[] {
  const areas = new Set([...homes.flatMap(h => [h.area, h.city]), ...market.places.map(p => p.name)].map(n => n.toLowerCase()));
  return (Array.isArray(raw?.changes) ? raw.changes.slice(0, 8) : []).flatMap((c: any): Change[] => {
    switch (c?.do) {
      case "budget": return between(c.amount, 1, 1e9) ? [{ do: "budget", amount: Math.round(c.amount), said: words(c.said) }] : [];
      case "must": { const checked = mustFrom(c.must, market, name => placeNamed(name, market), areas); return checked ? [{ do: "must", must: checked }] : []; }
      case "dropMust": return MUSTS.includes(c.key) && (c.key !== "feature" || FEATURES.includes(c.feature)) ? [{ do: "dropMust", key: c.key, ...(c.key === "feature" ? { feature: c.feature } : {}) }] : [];
      case "aim": { const checked = aimFrom(c.aim); return checked ? [{ do: "aim", aim: checked }] : []; }
      case "dropAim": return AIMS.includes(c.id) ? [{ do: "dropAim", id: c.id }] : [];
      case "goTo": { const place = placeNamed(c.place, market); return place ? [{ do: "goTo", place }] : []; }
      case "people": return between(c.count, 1, 12) ? [{ do: "people", count: Math.round(c.count) }] : [];
      default: return [];
    }
  });
}

/* ---------------------------------------------------------------- the words of the model */

const some: Record<string, number> = { dozen: 12, half: .5, twice: 2, double: 2, triple: 3, douzaine: 12, moitie: .5, demi: .5, docena: 12, mitad: .5, medio: .5, media: .5, doble: 2, million: 1e6, millions: 1e6, millones: 1e6 };
/** Every number in a text, whether in digits, in Chinese or in the words of one of the other languages. */
export function numbersIn(text: string): number[] {
  // "12 000", "12,000" and "12.000" are one number, and "3,8" is 3.8.
  const plain = text.normalize("NFKC").replace(/(?<=\d)[\s\u00a0\u202f,.](?=\d{3}(?!\d))/g, "").replace(/(?<=\d),(?=\d)/g, ".").replace(/\b(?:k?m)2\b/gi, "").toLowerCase();
  const digits = [...plain.matchAll(/\d+(?:\.\d+)?(?:\s*(?:k\b|[万千]))?/g)].map(m => /k$/.test(m[0]) ? parseFloat(m[0]) * 1000 : numberOf(m[0]) ?? parseFloat(m[0]));
  const bare = plain.normalize("NFD").replace(/[\u0300-\u036f]/g, ""), written = [...numbersInWords(bare), ...[...bare.matchAll(/\b[a-z]+\b/g)].flatMap(m => some[m[0]] ?? [])];
  const chinese = [...toSimplified(plain).matchAll(/(?<![\d第])[二两三四五六七八九十百千万][一二两三四五六七八九十百千万]*(?=\s*(?:套|个|元|克朗|分钟|小时|平|公里|米|年|成|倍|%|层|楼|间|百|千|万))|一[百千万][一二两三四五六七八九十百千万]*/g)].flatMap(m => numberOf(m[0]) ?? []);
  return [...digits, ...written, ...chinese];
}
/** Capital letters that are no claim about a home: days, months, and what we call ourselves. */
const harmless = /^(?:DeepHome|OK|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|Christmas|Easter|English|French|Spanish|Chinese|Swedish|Finnish|Canadian|American)$/;
/** Somebody who talks says "about 25 000" for 24 738, and that is true enough. */
const near = (said: number, given: number) => Math.abs(given - said) < 1e-6 || said >= 1000 && said % 100 === 0 && Math.abs(given - said) <= given * .015;
/** One sentence of the model holds when each number and each name in it was given to it. One, two and three may count what it just said, and a question claims nothing. */
export function sound(text: string, given: string, lang?: Lang) {
  // Chinese in the other script reads like somebody else's product.
  if (lang && isChinese(lang) && hasChinese(text) && (scriptOf(text) ?? lang) !== lang) return false;
  if (/[?？]["”’」』»)）]*\s*$/.test(text)) return true;
  const allowed = [1, 2, 3, ...numbersIn(given)]; if (numbersIn(text).some(n => !allowed.some(a => near(n, a)))) return false;
  const known = given.toLowerCase();
  return [...text.matchAll(/(?<=[\p{L}\d,’')]\s)\p{Lu}[\p{L}]{2,}/gu)].every(m => harmless.test(m[0]) || known.includes(m[0].toLowerCase()));
}
