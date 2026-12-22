import test from "node:test";
import assert from "node:assert/strict";
import { exampleSearches } from "../src/catalog/examples";
import { searchHomes, understand } from "../src/catalog/search";

test("every example is fully understood and returns the available homes it counts", () => {
  const examples = exampleSearches();
  const anyAvailable = searchHomes(new URLSearchParams()).available.total > 0;
  assert.equal(examples.length > 0, anyAvailable);
  assert.ok(examples.length <= 4);
  assert.equal(new Set(examples.map(e => e.sentence)).size, examples.length);
  for (const { sentence, count, spans } of examples) {
    const params = new URLSearchParams({ q: sentence });
    assert.ok(count > 0, sentence);
    assert.equal(searchHomes(params).available.total, count, sentence);
    assert.deepEqual(understand(params).terms, [], sentence);
    assert.ok(spans.length > 0, sentence);
  }
});

test("Chinese and French each appear at most once, after the English ones", () => {
  const languages = exampleSearches().map(e => e.lang);
  assert.deepEqual(languages, [...languages].sort((a, b) => ["en", "zh", "fr"].indexOf(a) - ["en", "zh", "fr"].indexOf(b)));
  assert.ok(languages.filter(l => l === "zh").length <= 1 && languages.filter(l => l === "fr").length <= 1);
});
