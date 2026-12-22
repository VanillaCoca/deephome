import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { searchHomes, understand } from "../src/catalog/search";
import { availableWishes, hasWish, toggleWish } from "../src/catalog/wishes";

test("every object is fully understood, leads to an available home and has its picture", () => {
  const wishes = availableWishes();
  assert.equal(wishes.length > 0, searchHomes(new URLSearchParams()).available.total > 0);
  for (const { object, words } of wishes) {
    const params = new URLSearchParams({ q: words });
    assert.ok(searchHomes(params).available.total > 0, words);
    assert.deepEqual(understand(params).terms, [], words);
    assert.ok(searchHomes(params).spans.length > 0, words);
    assert.ok(existsSync(`public/objects/${object}.webp`), object);
  }
});

test("an object writes its words into the sentence and takes them out again", () => {
  assert.equal(toggleWish("", "two bedrooms"), "Two bedrooms");
  assert.equal(toggleWish("Two bedrooms in Edmonton. ", "a yard"), "Two bedrooms in Edmonton, a yard");
  assert.equal(toggleWish("Two bedrooms, a yard, parking", "a yard"), "Two bedrooms, parking");
  assert.equal(toggleWish("Two bedrooms, a yard", "two bedrooms"), "A yard");
  assert.equal(toggleWish("A yard", "a yard"), "");
  assert.equal(toggleWish("埃德蒙顿两房", "parking"), "埃德蒙顿两房, parking");
  assert.equal(hasWish("I own a yardstick", "a yard"), false);
});

test("every combination of objects is understood word for word", () => {
  const words = availableWishes().map(wish => wish.words);
  assert.deepEqual(understand(new URLSearchParams({ q: words.reduce(toggleWish, "") })).terms, []);
});
