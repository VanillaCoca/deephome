import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { interpret } from "../src/catalog/interpret";
import { searchHomes, searchProperties } from "../src/catalog/search";

const cities = ["Edmonton", "Montréal", "Toronto", "Vancouver"];
/** The marked words as [text, label], read back out of the sentence the person typed. */
const marked = (q: string, more: Record<string, string> = {}) =>
  interpret(new URLSearchParams({ q, ...more }), cities).spans.map(s => [q.slice(s.start, s.end), s.label]);

test("English words are marked where the person typed them", () => {
  assert.deepEqual(marked("Two bedrooms in Edmonton under $1600"), [
    ["Two bedrooms", "2 bedrooms"], ["Edmonton", "Edmonton"], ["under $1600", "Up to $1,600"],
  ]);
  assert.deepEqual(marked("I'd like to rent a TWO-bedroom under $1,600 in EDMONTON, ideally with parking."), [
    ["to rent", "For rent"], ["TWO-bedroom", "2 bedrooms"], ["under $1,600", "Up to $1,600"],
    ["EDMONTON", "Edmonton"], ["ideally with parking", "Prefer: Parking"],
  ]);
  assert.deepEqual(marked("a townhouse without a balcony"), [["townhouse", "Townhouse"], ["without a balcony", "Exclude: Balcony"]]);
});

test("Chinese words are marked, including amounts written before the limit", () => {
  assert.deepEqual(marked("多伦多两房靠近地铁"), [["多伦多", "Toronto"], ["两房", "2 bedrooms"], ["地铁", "Within 1 km of rail transit"]]);
  assert.deepEqual(marked("埃德蒙顿租两房，1600元以内"), [
    ["埃德蒙顿", "Edmonton"], ["租", "For rent"], ["两房", "2 bedrooms"], ["1600元以内", "Up to $1,600"],
  ]);
});

test("French words are marked across accents and rewritten phrases", () => {
  assert.deepEqual(marked("à louer deux chambres moins de 1600 à Edmonton"), [
    ["à louer", "For rent"], ["deux chambres", "2 bedrooms"], ["moins de 1600", "Up to $1,600"], ["Edmonton", "Edmonton"],
  ]);
  assert.deepEqual(marked("Appartement à Montréal près du métro"), [
    ["Appartement", "Apartment"], ["Montréal", "Montréal"], ["métro", "Within 1 km of rail transit"],
  ]);
  // The same sentence typed with combining accents: one letter, two code units.
  const q = "Montréal près du métro".normalize("NFD");
  assert.deepEqual(marked(q).map(([text]) => text.normalize("NFC")), ["Montréal", "métro"]);
});

test("a condition said in two places is marked in both, never over the words between", () => {
  assert.deepEqual(marked("two Edmonton bedrooms"), [["two", "2 bedrooms"], ["Edmonton", "Edmonton"], ["bedrooms", "2 bedrooms"]]);
});

test("words that did not decide the search are left unmarked", () => {
  assert.deepEqual(marked("under $1600 in Toronto", { city: "Vancouver", maxPrice: "1500" }), []);
  assert.deepEqual(marked("rent in Toronto", { status: "for-sale" }), [["Toronto", "Toronto"]]);
  assert.deepEqual(marked("unfindable purple unicorn"), []);
});

test("spans are in order, inside the sentence, and never overlap", () => {
  for (const q of ["rent between $1,200 and $1.6k in Edmonton with parking included and a yard", "İstanbul two bedrooms", "🏠 two bedrooms 🏠 Toronto", "ΟΔΟΣ Toronto two bedrooms", " Toronto ".repeat(80)]) {
    const { spans } = interpret(new URLSearchParams({ q }), cities);
    spans.forEach((s, i) => {
      assert.ok(s.start < s.end && s.end <= q.length, q);
      assert.ok(i === 0 || s.start >= spans[i - 1].end, q);
      assert.equal(q.slice(s.start, s.end), q.slice(s.start, s.end).trim());
    });
  }
  assert.deepEqual(marked("🏠 two bedrooms 🏠 Toronto").map(([text]) => text), ["two bedrooms", "Toronto"]);
});

test("search marks a named place and the plain words its results contain", () => {
  const near = "Near Queen Elizabeth Park in Vancouver";
  assert.deepEqual(searchProperties(new URLSearchParams({ q: near })).spans.map(s => [near.slice(s.start, s.end), s.label]), [
    ["Near Queen Elizabeth Park", "Within 1 km of Queen Elizabeth Park"], ["Vancouver", "Vancouver"],
  ]);
  // The homes change every day, so the neighbourhood is one that has a home now.
  const area = (JSON.parse(readFileSync("src/catalog/properties.json", "utf8")) as { city: string; neighbourhood: string | null }[]).find(home => home.city === "Edmonton" && /^[A-Z][a-z]{4,}$/.test(home.neighbourhood ?? ""))!.neighbourhood!, text = `${area} in Edmonton`;
  assert.deepEqual(searchProperties(new URLSearchParams({ q: text })).spans.map(s => text.slice(s.start, s.end)), [area, "Edmonton"]);
  assert.deepEqual(searchProperties(new URLSearchParams({ q: "Edmonton purple unicorn" })).spans.map(s => s.label), ["Edmonton"]);
});

test("available homes and directory buildings are counted and listed apart", () => {
  const params = new URLSearchParams({ q: "two bedrooms", limit: "100" });
  const both = searchProperties(params);
  const apart = searchHomes(params);
  // Every match is an available home, a waiting list or a directory building, and never two of them.
  assert.equal(apart.available.total + apart.waitlist.total + apart.directory.total, both.total);
  assert.ok(apart.available.results.every(p => p.availability !== "waitlist"));
  assert.ok(apart.waitlist.results.every(p => p.availability === "waitlist"));
  assert.ok(apart.available.results.every(p => p.status !== "housing-directory"));
  assert.ok(apart.directory.results.every(p => p.status === "housing-directory"));
  assert.equal(searchHomes(new URLSearchParams({ q: "two bedrooms", status: "housing-directory" })).available.total, 0);
  // Asking to rent rules the directory out of the results, and still says how many buildings match.
  const rent = searchHomes(new URLSearchParams({ q: "rent two bedrooms in Toronto" }));
  assert.equal(rent.available.total, 0);
  assert.ok(rent.directory.total > 0);
});

test("a place to work and room for the dog are understood as people say them", () => {
  const q = "Two bedrooms, a balcony, a place to work, room for the dog, near a park.";
  const plan = interpret(new URLSearchParams({ q }), cities);
  assert.deepEqual(plan.wanted.map(c => c.key), ["workspace", "balcony", "pets", "park"]);
  assert.deepEqual(plan.terms, []);
  assert.deepEqual(marked(q), [
    ["Two bedrooms", "2 bedrooms"], ["balcony", "Balcony"], ["place to work", "Dedicated workspace"], ["room for the dog", "Pets allowed"], ["park", "Within 1 km of a park"],
  ]);
  for (const phrase of ["room to work", "a room to work in", "space to work"]) assert.deepEqual(interpret(new URLSearchParams({ q: phrase }), cities).wanted.map(c => c.key), ["workspace"], phrase);
  for (const phrase of ["room for a dog", "room for my cats", "space for two dogs"]) {
    const found = interpret(new URLSearchParams({ q: phrase }), cities);
    assert.deepEqual([found.wanted.map(c => c.key), found.terms, found.beds], [["pets"], [], undefined], phrase);
  }
  assert.deepEqual(interpret(new URLSearchParams({ q: "room for my things" }), cities).wanted.map(c => c.key), ["storage"]);
});

test("the words around a pet belong to the same condition", () => {
  assert.deepEqual(marked("Two bedrooms in Edmonton, dogs allowed"), [["Two bedrooms", "2 bedrooms"], ["Edmonton", "Edmonton"], ["dogs allowed", "Pets allowed"]]);
  assert.deepEqual(marked("cats are welcome in Edmonton"), [["cats are welcome", "Pets allowed"], ["Edmonton", "Edmonton"]]);
  assert.deepEqual(interpret(new URLSearchParams({ q: "Edmonton, pets ok" }), cities).terms, []);
  assert.equal(searchHomes(new URLSearchParams({ q: "Edmonton dogs allowed" })).available.total, searchHomes(new URLSearchParams({ q: "Edmonton dogs" })).available.total);
});
