import test from "node:test";
import assert from "node:assert/strict";
import { interpret } from "../src/catalog/interpret";
import { findProperty, searchProperties } from "../src/catalog/search";

const search = (params: Record<string,string>) => searchProperties(new URLSearchParams(params));
test("natural-language budgets, bedroom counts, cities and tenure", () => {
  const plan = interpret(new URLSearchParams({q:"I'd like to rent a two-bedroom under $1,600 in Edmonton, ideally with parking."}),["Edmonton"]);
  assert.equal(plan.city,"Edmonton");
  assert.equal(plan.status,"for-rent");
  assert.equal(plan.maxPrice,1600);
  assert.equal(plan.beds,2);
  assert.equal(plan.exact,true);
  assert.deepEqual(plan.terms,[]);
  assert.equal(plan.preferred[0].key,"parking");
});
test("Chinese transit and bedroom requests map to the same evidence", () => {
  const zh = search({q:"多伦多两房靠近地铁"});
  const en = search({q:"Two bedrooms near transit in Toronto"});
  assert.ok(en.total > 0);
  assert.equal(zh.total,en.total);
  assert.deepEqual(zh.results.map(p=>p.id),en.results.map(p=>p.id));
  for (const record of zh.results) {
    assert.ok(record.bedrooms.includes(2));
    assert.ok(record.matchReasons.some(s => /\bm straight-line/.test(s)));
  }
});
test("published price filters exclude unknown rents and unrelated cities", () => {
  const r = search({q:"two bedrooms under $1,600 in Edmonton",status:"for-rent"});
  for (const record of r.results) {
    assert.equal(record.city,"Edmonton");
    assert.equal(record.status,"for-rent");
    assert.ok(record.price !== null && record.price <= 1600);
    assert.ok(record.bedrooms.includes(2));
  }
  assert.equal(search({status:"housing-directory",maxPrice:"1"}).total,0);
});
test("free parking is more specific than any parking", () => {
  const included = search({q:"free parking"});
  const all = search({q:"parking"});
  assert.ok(all.total >= included.total);
  assert.ok(included.results.every(p=>p.matchReasons.some(s=>/included|free/i.test(s))));
});
test("named places rank actual nearby records and monetary ranges retain both bounds", () => {
  const park = search({q:"near Queen Elizabeth Park in Vancouver"});
  assert.ok(park.total > 0);
  assert.ok(park.results.every(p => p.matchReasons[0].startsWith("Queen Elizabeth Park")));
  const plan = interpret(new URLSearchParams({q:"rent between $1,200 and $1,600 in Edmonton"}),["Edmonton"]);
  assert.equal(plan.minPrice,1200);
  assert.equal(plan.maxPrice,1600);
  const fr = interpret(new URLSearchParams({q:"à louer deux chambres moins de 1600 à Edmonton"}),["Edmonton"]);
  assert.equal(fr.beds,2);
  assert.equal(fr.maxPrice,1600);
  assert.equal(fr.status,"for-rent");
});
test("facets, preferred features, text search and deep links", () => {
  const browse = search({limit:"12"});
  assert.equal(Object.values(browse.statusCounts).reduce((a,b)=>a+b,0),browse.total);
  assert.equal(browse.results.length,12);
  assert.equal(new Set([...browse.results,...search({offset:"12",limit:"12"}).results].map(p=>p.id)).size,24);
  assert.equal(search({q:"Toronto ideally with parking"}).total,search({city:"Toronto"}).total);
  assert.equal(search({q:"unfindable-purple-unicorn"}).total,0);
  assert.equal(findProperty("missing-id"),undefined);
  assert.equal(findProperty(browse.results[0].id)?.sourceUrl,browse.results[0].sourceUrl);
  assert.equal(search({status:"for-sale"}).total,browse.statusCounts["for-sale"]);
});
