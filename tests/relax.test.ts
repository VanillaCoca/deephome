import test from "node:test";
import assert from "node:assert/strict";
import { searchHomes } from "../src/catalog/search";
import { nearMisses } from "../src/catalog/relax";

const available = (search: string) => searchHomes(new URLSearchParams(search)).available;
const suggest = (params: Record<string, string>) => nearMisses(new URLSearchParams(params));

test("every suggestion is a search that returns exactly the homes it promises", () => {
  for (const params of [
    { q: "Two bedrooms with a balcony in Edmonton under $900, dogs allowed" },
    { q: "Three bedrooms under $900 in Edmonton" },
    { q: "Townhouse with an elevator in Edmonton" },
    { q: "House with a balcony for sale in Saskatoon" },
    { q: "埃德蒙顿两房有阳台，1500元以内" },
    { q: "deux chambres avec balcon à Edmonton moins de 1500" },
    { q: "two bedrooms", city: "Edmonton", feature: "balcony", maxPrice: "1500" },
    { city: "Winnipeg", status: "for-rent" },
  ] as Record<string, string>[]) {
    assert.equal(available(new URLSearchParams(params).toString()).total, 0, JSON.stringify(params));
    const found = suggest(params);
    assert.ok(found.length > 0 && found.length <= 3, JSON.stringify(params));
    for (const s of found) {
      assert.ok(s.count > 0);
      assert.equal(available(s.search).total, s.count, `${s.label} for ${JSON.stringify(params)}`);
    }
    assert.equal(new Set(found.map(s => s.search)).size, found.length);
  }
});

test("the budget rises to the next published price, in the person's own sentence", () => {
  const raise = suggest({ q: "Two bedrooms in Edmonton under $1000" }).find(s => /^Up to/.test(s.label))!;
  const q = new URLSearchParams(raise.search).get("q")!;
  const cheapest = Math.min(...available("q=two+bedrooms+in+Edmonton&limit=100").results.map(p => p.price!));
  assert.equal(raise.label, `Up to $${cheapest.toLocaleString("en-CA")}`);
  assert.equal(q, `Two bedrooms in Edmonton under $${cheapest.toLocaleString("en-CA")}`);
});

test("dropping a condition leaves a sentence that still reads", () => {
  const q = (params: Record<string, string>, label: RegExp) => {
    const hit = suggest(params).find(s => label.test(s.label));
    assert.ok(hit, String(label));
    return new URLSearchParams(hit.search).get("q");
  };
  assert.equal(q({ q: "Two bedrooms with a balcony in Edmonton under $1600" }, /balcony/), "Two bedrooms in Edmonton under $1600");
  assert.equal(q({ q: "Two bedrooms with a balcony in Edmonton sauna" }, /sauna/), "Two bedrooms with a balcony in Edmonton");
  assert.equal(q({ q: "埃德蒙顿两房有阳台，1600元以内" }, /balcony/), "埃德蒙顿两房，1600元以内");
});

test("a filter is dropped from the address, not from the sentence", () => {
  const hit = suggest({ q: "two bedrooms in Edmonton", feature: "elevator" }).find(s => /elevator/.test(s.label))!;
  const params = new URLSearchParams(hit.search);
  assert.equal(params.get("q"), "two bedrooms in Edmonton");
  assert.equal(params.has("feature"), false);
});

test("nothing is suggested when homes are available, or when no single change helps", () => {
  assert.deepEqual(suggest({ q: "Two bedrooms in Edmonton" }), []);
  assert.deepEqual(suggest({ q: "purple unicorn with a lift in Toronto under $10" }), []);
  assert.deepEqual(suggest({ status: "housing-directory" }), []);
});
