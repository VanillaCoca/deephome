import type { PropertyRecord } from "@/src/catalog/types";
import { concepts } from "@/src/catalog/interpret";
import { currencyOf, incomeLimits, isAvailable, isWaitlist } from "@/src/catalog/offer";

const locale = "en-CA";
export const number = (n: number) => n.toLocaleString(locale);
export const plural = (n: number, one: string, many: string) => `${number(n)} ${n === 1 ? one : many}`;
export const priceUnknown = "Price on request from the publisher";

/** `named` tells two dollars apart: "US$1,842" and "CA$992". */
export function money(price: number, property: PropertyRecord, named = false) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: currencyOf(property), currencyDisplay: named ? "symbol" : "narrowSymbol", maximumFractionDigits: 0 }).format(price);
}
function amount(property: PropertyRecord, named = false) {
  if (property.price === null) return null;
  return (property.priceQualifier === "from" ? "From " : "") + money(property.price, property, named);
}
/** "$1,650/mo" for a row, "US$1,650/mo" where the list mixes currencies. */
export function priceLabel(property: PropertyRecord, named = false) {
  const money = amount(property, named);
  return money && money + (property.pricePeriod === "month" ? "/mo" : "");
}
/** "$1,650 CAD a month" where the price stands alone. */
export function fullPriceLabel(property: PropertyRecord) {
  const money = amount(property);
  return money && `${money} ${currencyOf(property)}${property.pricePeriod === "month" ? " a month" : ""}`;
}

export function bedroomLabel(bedrooms: number[]) {
  const beds = Array.from(new Set(bedrooms)).sort((a, b) => a - b);
  if (!beds.length) return null;
  if (!beds[0] && beds.length === 1) return "Studio";
  const counts = beds.filter(n => n > 0);
  const continuous = counts.every((n, i) => i === 0 || n === counts[i-1] + 1);
  const numbers = continuous && counts.length > 1 ? `${counts[0]}–${counts[counts.length-1]}` : new Intl.ListFormat("en-GB", { type: "disjunction" }).format(counts.map(String));
  return `${beds[0] === 0 ? "Studio, " : ""}${numbers} ${counts.length === 1 && counts[0] === 1 ? "bedroom" : "bedrooms"}`;
}

/** "2 bedrooms, townhouse for rent". The offer is left out where the page already says it. */
export function layoutLabel(property: PropertyRecord, withOffer = false) {
  const beds = bedroomLabel(property.bedrooms);
  const kind = property.kind === "Rental" ? "Home" : property.kind.replace(/\s*\/\s*/g, " or ");
  // "2 bedrooms, home" says no more than "2 bedrooms".
  const generic = kind === "Home" || kind === "Residential property";
  // Nothing on a waiting list is on offer yet, so it is a home "to rent", never "for rent".
  const offer = !withOffer || property.status === "housing-directory" ? "" : (isWaitlist(property) ? " to " : " for ") + (property.status === "for-rent" ? "rent" : isWaitlist(property) ? "buy" : "sale");
  return (!beds ? kind : generic ? beds : `${beds}, ${kind.toLowerCase()}`) + offer;
}

/** Features that decide who can have the home, or how it is given out. A price alone would hide them. */
const eligibility = /subsidi[sz]ed|geared.to.income|% of income|seniors|older adults|by lottery/i;

/** The terms to know before anything else: a queue, limits on who can apply, and the last day to do it. */
export function rowTerms(property: PropertyRecord) {
  return [
    isWaitlist(property) && "Waiting list, not a vacancy",
    property.incomeRestricted && incomeLimits,
    ...property.features.filter(feature => eligibility.test(feature)),
    property.applyBy && `Apply by ${dayAndMonth(property.applyBy)}`,
  ].filter(Boolean) as string[];
}

/** Why a home matched. On a plain list there is no search to answer, so its first published features stand in. */
export function rowNotes(property: PropertyRecord & { evidence?: string[] }) {
  const said = new Set([...rowTerms(property), property.kind, "Waitlist"]);
  const notes = property.evidence?.length ? property.evidence : property.features.filter(feature => !said.has(feature) && !(property.incomeRestricted && /^income-restricted/i.test(feature))).slice(0, 2);
  return [...new Set(notes)].filter(note => !said.has(note)).join(". ");
}

/** Some directory records join several street addresses with bars. */
export const streetLabel = (property: PropertyRecord) => property.address.split("||").join(", ");

/** `named` adds the province or state, for lists that cross a border. */
export function placeLabel(property: PropertyRecord, withCity = true, named = false) {
  const street = streetLabel(property);
  return [street === property.title ? null : street, property.neighbourhood, withCity ? property.city : null, withCity && named ? property.province : null].filter(Boolean).join(", ");
}

const day = (iso: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options }).format(new Date(iso));
const dayAndMonth = (iso: string) => day(iso, { day: "numeric", month: "long" });
export const shortDate = (iso: string) => day(iso, { day: "numeric", month: "short" });
export const longDate = (iso: string) => day(iso, { day: "numeric", month: "long", year: "numeric" });

/** "checked 21 December", or "checked 16 to 21 December" when the records were read on different days. */
export function checkedLabel(checked: { from: string; to: string } | null) {
  if (!checked) return "";
  const to = dayAndMonth(checked.to);
  if (checked.from === checked.to) return `checked ${to}`;
  const sameMonth = checked.from.slice(0, 7) === checked.to.slice(0, 7);
  return `checked ${day(checked.from, sameMonth ? { day: "numeric" } : { day: "numeric", month: "long" })} to ${to}`;
}

const filterable = ["accessible", "balcony", "co-op", "elevator", "laundry", "parking", "pets", "yard", "park", "transit"];
export const featureOptions = concepts.filter(concept => filterable.includes(concept.key)).sort((a, b) => a.label.localeCompare(b.label));
export const featureLabel = (key: string) => concepts.find(concept => concept.key === key)?.label ?? key;

export function recordHref(id: string, from = "/") {
  return `/listing/${encodeURIComponent(id)}${from === "/" ? "" : "?from=" + encodeURIComponent(from)}`;
}

export function safeReturn(value: string | string[] | undefined) {
  return typeof value === "string" && (value === "/saved" || value.startsWith("/?")) ? value : "/";
}
