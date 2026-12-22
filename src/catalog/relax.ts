/**
 * When no available home satisfies a search, find the one condition that is in the way.
 * Each suggestion is itself a search: the person's own sentence with that condition taken out or its limit
 * moved. It is run before it is offered, so its count is the count the next page shows.
 */
import { today, type Catalog } from "./search";
import type { Span } from "./trace";

export interface NearMiss {
  label: string;
  /** Available homes this search returns. Never zero. */
  count: number;
  /** URL parameters of the changed search. Empty when nothing is left to filter by. */
  search: string;
}
type Intent = ReturnType<Catalog["understand"]>;

/** What to call each condition once it is dropped. Kinds of housing read better as "not only". */
const features: Record<string, string> = {
  workspace: "a den or office", storage: "storage", "in-suite-laundry": "in-suite laundry", "parking-included": "included parking",
  "air-conditioning": "air conditioning", yard: "a yard", balcony: "a balcony", parking: "parking", elevator: "an elevator",
  pets: "pets allowed", laundry: "laundry", heat: "heat included", electricity: "electricity included", utilities: "utilities included",
};
const kinds: Record<string, string> = {
  "co-op": "co-ops", accessible: "accessible homes", seniors: "seniors housing", family: "family housing",
  affordable: "affordable housing", land: "land", townhouse: "townhouses", apartment: "apartments",
};
const distances: Record<string, string> = { park: "distance to a park", transit: "distance to rail transit" };

function dropLabel(key: string, excluded: boolean) {
  if (features[key]) return (excluded ? "With " : "Without ") + features[key];
  if (kinds[key]) return (excluded ? "Including " : "Not only ") + kinds[key];
  return "Without checking " + (distances[key] ?? key);
}

export function nearMisses(params: URLSearchParams, { understand, searchHomes, pricesFor }: Catalog = today): NearMiss[] {
  const intent = understand(params);
  if (intent.status === "housing-directory" || intent.status === "waitlist" || searchHomes(params).available.total) return [];
  const typed = params.get("q") || params.get("intent") || "";
  const found: NearMiss[] = [];
  const offer = (label: string, next: URLSearchParams | null) => {
    if (!next || found.length === 3) return;
    const count = searchHomes(next).available.total;
    if (count) found.push({ label, count, search: next.toString() });
  };

  if (intent.terms.length) {
    const words = intent.termSpans.map(span => `“${typed.slice(span.start, span.end)}”`);
    offer(`Without the ${words.length === 1 ? "word" : "words"} ${new Intl.ListFormat("en").format(words)}`, without("term"));
  }
  for (const concept of intent.wanted) offer(dropLabel(concept.key, false), without(concept.key));
  for (const concept of intent.excluded) offer(dropLabel(concept.key, true), without(concept.key));
  if (intent.maxPrice != null) offerPrice("maxPrice", "Up to $");
  if (intent.minPrice != null) offerPrice("minPrice", "From $");
  if (intent.beds != null) offer("With any number of bedrooms", without("beds"));
  if (intent.near) offer(`Not only near ${intent.near.point[0]}`, without("near"));
  if (intent.status) offer(intent.status === "for-rent" ? "For sale instead of rent" : "For rent instead of sale", without("status"));
  if (intent.city) offer(`Outside ${intent.city}`, without("city"));
  return found;

  /** The nearest published price that brings a home back, on whichever side of the limit it lies. */
  function offerPrice(key: "maxPrice" | "minPrice", label: string) {
    const open = without(key);
    if (!open) return;
    const prices = pricesFor(open).filter(price => key === "maxPrice" ? price > intent.maxPrice! : price < intent.minPrice!);
    if (!prices.length) return;
    const limit = key === "maxPrice" ? Math.ceil(Math.min(...prices)) : Math.floor(Math.max(...prices));
    const next = start();
    if (params.has(key)) next.set(key, String(limit));
    else {
      const span = intent.spans.find(s => s.key === key);
      if (!span) return;
      const amount = typed.slice(span.start, span.end).replace(/\d[\d,.]*\s*(?:million|thousand|k\b|m\b|万)?(?=\D*$)/i, limit.toLocaleString("en-CA"));
      next.set("q", typed.slice(0, span.start) + amount + typed.slice(span.end));
    }
    if (same(understand(next), { ...intent, [key]: limit })) offer(label + limit.toLocaleString("en-CA"), next);
  }

  function start() {
    const next = new URLSearchParams(params);
    next.delete("offset");
    next.delete("intent");
    if (typed) next.set("q", typed);
    return next;
  }

  /** The same search without one condition, or null if taking its words out would change anything else. */
  function without(key: string) {
    const expected = drop(intent, key);
    const spans = (key === "term" ? intent.termSpans : intent.spans).filter(span => span.key === key);
    for (const tidy of [true, false]) {
      const next = start();
      next.delete({ beds: "minBeds" }[key] ?? key);
      if (params.get("feature") === key) next.delete("feature");
      const sentence = cutWords(typed, spans, tidy);
      if (sentence) next.set("q", sentence); else next.delete("q");
      if (same(understand(next), expected)) return next;
    }
    return null;
  }
}

function drop(intent: Intent, key: string): Intent {
  const others = <T extends { key: string }>(list: T[]) => list.filter(concept => concept.key !== key);
  const next = { ...intent, wanted: others(intent.wanted), excluded: others(intent.excluded) };
  if (key === "term") next.terms = [];
  if (key === "near") next.near = undefined;
  if (key === "city" || key === "status") next[key] = "";
  if (key === "beds") { next.beds = undefined; next.exact = false; }
  if (key === "maxPrice" || key === "minPrice") next[key] = undefined;
  return next;
}

function same(a: Intent, b: Intent) {
  const meaning = ({ city, status, beds, exact, maxPrice, minPrice, wanted, preferred, excluded, terms, near }: Intent) =>
    JSON.stringify([city, status, beds, exact, maxPrice, minPrice, ...[wanted, preferred, excluded].map(list => list.map(c => c.key).sort()), [...terms].sort(), near?.alias]);
  return meaning(a) === meaning(b);
}

/** Small words that only led up to the condition: "with a", "in", "有". */
const leadIn = /(?:(?<![\p{L}\p{N}])(?:and|with|having|has|near|close to|next to|by|in|for|to|avec|et|à|près d(?:e la|es|e|u))\s+)*(?:(?<![\p{L}\p{N}])(?:an?|the|some|une?|l[ae]s?)\s+)?$|(?:靠近|附近|带有|带|有|和|在|要)$/iu;
const letterOrDigit = /[\p{Script=Latin}\p{N}]/u;

function cutWords(sentence: string, spans: Span[], tidy: boolean) {
  let text = sentence;
  for (const { start, end } of [...spans].reverse()) {
    let before = text.slice(0, start);
    let after = text.slice(end);
    if (tidy) {
      before = before.replace(leadIn, "").trimEnd();
      after = after.trimStart().replace(/^(?:的|附近)/, "");
      if (!before) after = after.replace(/^[\s,，、]+/, "");
      if (/[,，、]$/.test(before) && /^[,，、]|^$/.test(after)) before = before.slice(0, -1);
    }
    const gap = letterOrDigit.test(before.slice(-1)) && letterOrDigit.test(after.slice(0, 1)) || /[,;]$/.test(before) && after;
    text = before + (gap && !/^\s/.test(after) ? " " : "") + after;
  }
  text = text.trim();
  if (!tidy) return text;
  if (/^(?:in|near|under|below|with|without|for|within|between|over|up to)\s/i.test(text)) text = "Homes " + text;
  return /^\p{Lu}/u.test(sentence.trim()) ? text.replace(/^\p{Ll}/u, first => first.toUpperCase()) : text;
}
