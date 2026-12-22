import test from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../src/catalog/search";
import { nearMisses } from "../src/catalog/relax";
import { exampleSearches } from "../src/catalog/examples";
import { isAvailable } from "../src/catalog/offer";
import { fullPriceLabel, layoutLabel, priceLabel, rowNotes, rowTerms } from "../components/discovery/presentation";
import type { PropertyRecord } from "../src/catalog/types";

const home = (id: string, more: Partial<PropertyRecord>): PropertyRecord => ({
  id, title: `Home ${id}`, address: `${id} Main Street`, city: "Edmonton", province: "AB", neighbourhood: null, kind: "Apartment",
  status: "for-rent", price: 1500, pricePeriod: "month", bedrooms: [2], features: ["Balcony"], description: "", latitude: null, longitude: null,
  source: "HomeEd", sourceUrl: "https://example.com", updatedAt: "2026-12-21", expiresAt: "2999-01-01T00:00:00Z", imageUrl: null, ...more,
});
const boston = (id: string, more: Partial<PropertyRecord> = {}) => home(id, { city: "Boston", province: "MA", country: "US", currency: "USD", source: "City of Boston Metrolist", ...more });
const open = (homes: PropertyRecord[]) => {
  const listed = catalog(homes);
  return { listed, homes: (q: Record<string, string>) => listed.searchHomes(new URLSearchParams(q)), api: (q: Record<string, string>) => listed.searchProperties(new URLSearchParams(q)) };
};
const ids = (group: { results: { id: string }[] }) => group.results.map(h => h.id).sort();

test("a waiting list is never counted, listed or suggested as an available home", () => {
  const { listed, homes, api } = open([boston("open"), boston("wait", { availability: "waitlist", price: 900 }), boston("lottery", { availability: "available" })]);
  const all = homes({});
  assert.deepEqual(ids(all.available), ["lottery", "open"]);
  assert.deepEqual(ids(all.waitlist), ["wait"]);
  assert.equal(all.offers["for-rent"], 2);
  assert.equal(all.coverage[0].available, 2);
  const asked = homes({ status: "waitlist" });
  assert.deepEqual([asked.available.total, ids(asked.waitlist)], [0, ["wait"]]);
  // The public API keeps one list, with waiting lists last whatever the sorting.
  const list = api({ sort: "price-asc" });
  assert.deepEqual([list.total, list.availableCount, list.waitlistCount, list.results[2].id], [3, 2, 1, "wait"]);
  assert.equal(list.statusCounts["for-rent"], 3);
  // Only a waiting list is under $1,000, so there is nothing available, and the way back leads to a real vacancy.
  const params = new URLSearchParams({ q: "Two bedrooms in Boston under $1,000" });
  assert.equal(listed.searchHomes(params).available.total, 0);
  assert.equal(listed.searchHomes(params).waitlist.total, 1);
  assert.deepEqual(nearMisses(params, listed).map(({ label, count }) => [label, count]), [["Up to $1,500", 2]]);
});

test("a budget compares only with prices in the currency of the city asked for", () => {
  // Two towns share a name across the border.
  const { homes } = open([
    home("ns1", { city: "Halifax", province: "NS", price: 1400 }), home("ns2", { city: "Halifax", province: "NS", price: 1450 }),
    boston("ma", { city: "Halifax", price: 1200 }), boston("bos", { price: 1300 }),
  ]);
  assert.deepEqual(ids(homes({ q: "Halifax under $1,500" }).available), ["ns1", "ns2"]);
  assert.deepEqual(ids(homes({ q: "Halifax" }).available), ["ma", "ns1", "ns2"]);
  assert.deepEqual(ids(homes({ q: "Boston under $1,500" }).available), ["bos"]);
  // Without a city the numbers are compared as they stand, and the page is told to name the currencies.
  const anywhere = homes({ q: "under $1,500" });
  assert.deepEqual(ids(anywhere.available), ["bos", "ma", "ns1", "ns2"]);
  assert.equal(anywhere.mixed, true);
  assert.equal(homes({ q: "Boston" }).mixed, false);
});

test("prices carry their own currency, and name it where a list mixes two", () => {
  const usd = boston("a", { price: 1842, priceQualifier: "from" });
  const cad = home("b", { price: 992 });
  assert.equal(priceLabel(usd), "From $1,842/mo");
  assert.equal(priceLabel(usd, true), "From US$1,842/mo");
  assert.equal(priceLabel(cad, true), "CA$992/mo");
  assert.equal(fullPriceLabel(usd), "From $1,842 USD a month");
  assert.equal(fullPriceLabel(cad), "$992 CAD a month");
});

test("rows say who can rent, by when, and that a waiting list is not a vacancy", () => {
  const limited = boston("a", { incomeRestricted: true, applyBy: "2027-01-09", features: ["Homes assigned by lottery", "Income-restricted at 60% of area median income"], kind: "Rental" });
  assert.deepEqual(rowTerms(limited), ["Income limits apply", "Homes assigned by lottery", "Apply by 9 January"]);
  assert.equal(rowNotes(limited), "");
  assert.equal(layoutLabel(limited, true), "2 bedrooms for rent");
  assert.equal(layoutLabel({ ...limited, bedrooms: [] }, true), "Home for rent");
  const waiting = boston("b", { availability: "waitlist", features: ["Waitlist", "Elevator"], bedrooms: [1, 3] });
  assert.equal(isAvailable(waiting), false);
  assert.deepEqual(rowTerms(waiting), ["Waiting list, not a vacancy"]);
  assert.equal(rowNotes(waiting), "Elevator");
  assert.equal(layoutLabel(waiting, true), "1 or 3 bedrooms, apartment to rent");
  assert.deepEqual(rowTerms(home("c", { features: ["Subsidized rent", "Balcony"] })), ["Subsidized rent"]);
});

test("examples come from more than one city and never from a waiting list", () => {
  const { listed } = open([...[1, 2, 3].map(n => boston(`b${n}`)), home("e1", { features: ["Fenced yard", "Pet-friendly", "Parking"] }), home("w", { city: "Lynn", availability: "waitlist" })]);
  const sentences = exampleSearches(listed).map(e => e.sentence);
  assert.deepEqual(sentences.slice(0, 2), ["Two bedrooms in Boston under $1,500", "A place for a dog, with a yard, in Edmonton"]);
  assert.equal(sentences[2], "埃德蒙顿两房，有车位");
  assert.ok(!sentences.some(s => s.includes("Lynn")));
  assert.deepEqual(exampleSearches(catalog([home("w", { availability: "waitlist" })])), []);
});

const block = boston("block", {
  bedrooms: [1, 2, 3], price: 1200, priceQualifier: "from",
  layouts: [{ bedrooms: 1, price: 1200 }, { bedrooms: 2, price: 1900 }, { bedrooms: 3, price: null }],
});

test("a size and a budget have to be met by the same layout", () => {
  const { homes } = open([block]);
  const found = (q: string) => homes({ q }).available.results.map(h => [h.matched?.bedrooms, h.matched?.price, h.matched?.priceQualifier]);
  assert.deepEqual(found("Two bedrooms in Boston under $1,500"), []);
  assert.deepEqual(found("Two bedrooms in Boston under $2,000"), [[[2], 1900, undefined]]);
  assert.deepEqual(found("One bedroom in Boston"), [[[1], 1200, undefined]]);
  assert.deepEqual(found("2+ bedrooms in Boston"), [[[2, 3], 1900, undefined]]);
  assert.deepEqual(found("Boston under $2,000"), [[[1, 2], 1200, "from"]]);
  // The size exists but its price is not published, so no budget can be promised.
  assert.deepEqual(found("Three bedrooms in Boston"), [[[3], null, undefined]]);
  assert.deepEqual(found("Three bedrooms in Boston under $9,000"), []);
  // Nothing was asked about size or price: the record stands as published.
  assert.equal(homes({ q: "Boston" }).available.results[0].matched, undefined);
});

test("sorting by price uses the layout that matched", () => {
  const { homes } = open([block, boston("flat", { price: 1700 })]);
  const order = (q: string, sort: string) => homes({ q, sort }).available.results.map(h => h.id);
  assert.deepEqual(order("Boston", "price-asc"), ["block", "flat"]);
  assert.deepEqual(order("Two bedrooms in Boston", "price-asc"), ["flat", "block"]);
  assert.deepEqual(order("Two bedrooms in Boston", "price-desc"), ["block", "flat"]);
});

test("a raised budget is the price of the layout that was asked for", () => {
  const { listed } = open([block]);
  const label = (q: string) => nearMisses(new URLSearchParams({ q }), listed).map(({ label, count }) => [label, count]);
  assert.deepEqual(label("Two bedrooms in Boston under $1,000"), [["Up to $1,900", 1]]);
  assert.deepEqual(label("Two bedrooms in Boston under $1,500"), [["Up to $1,900", 1], ["With any number of bedrooms", 1]]);
  assert.deepEqual(label("Boston over $3,000"), [["From $1,900", 1]]);
  assert.deepEqual(label("Three bedrooms in Boston under $1,000"), []);
});

test("the detail page knows which layout the search was about", () => {
  const { listed } = open([block]);
  assert.deepEqual(listed.matchedLayout(block, new URLSearchParams({ q: "Two bedrooms in Boston" })), { bedrooms: [2], price: 1900, priceQualifier: undefined });
  assert.equal(listed.matchedLayout(block, new URLSearchParams()), undefined);
});

test("the word waitlist finds waiting lists, and affordable finds homes with income limits", () => {
  const { homes, api } = open([boston("open"), boston("wait", { availability: "waitlist" }), boston("limited", { incomeRestricted: true }), home("dir", { status: "housing-directory", price: null, pricePeriod: null, expiresAt: undefined })]);
  for (const q of ["waitlist in Boston", "Boston wait-list", "waiting lists in Boston", "波士顿轮候"]) {
    assert.deepEqual([homes({ q }).asked, ids(homes({ q }).waitlist), homes({ q }).available.total], ["waitlist", ["wait"], 0], q);
  }
  assert.deepEqual(api({ q: "waitlist" }).results.map(h => h.id), ["wait"]);
  assert.deepEqual(ids(homes({ q: "housing directory" }).directory), ["dir"]);
  const affordable = homes({ q: "affordable homes in Boston" }).available;
  assert.deepEqual([ids(affordable), affordable.results[0].evidence], [["limited"], ["Income limits apply"]]);
  assert.equal(rowNotes(affordable.results[0]), "");
});

test("a budget can name its currency the way the pages print it", () => {
  const { listed } = open([boston("a", { price: 1842 }), boston("b", { price: 2100 })]);
  for (const q of ["Two bedrooms in Boston under US$2,000", "Two bedrooms in Boston under USD 2000", "Two bedrooms in Boston US$2,000", "Boston two bedrooms up to US $2000"]) {
    const { available, spans } = listed.searchHomes(new URLSearchParams({ q }));
    assert.deepEqual(ids(available), ["a"], q);
    assert.ok(spans.some(span => span.key === "maxPrice" && /US/.test(q.slice(span.start, span.end))), q);
  }
  assert.deepEqual(ids(listed.searchHomes(new URLSearchParams({ q: "Boston over US$2,000" })).available), ["b"]);
});
