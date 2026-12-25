import test from "node:test";
import assert from "node:assert/strict";
import { streetViewEmbedUrl } from "../lib/streetview";
import type { Home } from "../src/engine/types";

const at: Home["at"] = [59.276061, 18.047302], asked = (home: Pick<Home, "at" | "streetView">, lang: Parameters<typeof streetViewEmbedUrl>[1] = "en") => new URL(streetViewEmbedUrl(home, lang, "AIzaTestKey")!);

test("no frame without a key or without a panorama that was checked", () => {
  for (const key of ["", "   "]) assert.equal(streetViewEmbedUrl({ at, streetView: { panoId: "abc_123" } }, "en", key), undefined);
  assert.equal(streetViewEmbedUrl({ at }, "en", "AIzaTestKey"), undefined);
  assert.equal(streetViewEmbedUrl({ at: null }, "en", "AIzaTestKey"), undefined);
});
test("the panorama goes with the home's position, the heading and the language", () => {
  const url = asked({ at, streetView: { panoId: "abc_123", heading: -45.4, date: "2025-07" } });
  assert.equal(url.origin + url.pathname, "https://www.google.com/maps/embed/v1/streetview");
  assert.deepEqual(Object.fromEntries(url.searchParams), { key: "AIzaTestKey", pano: "abc_123", fov: "85", language: "en", location: "59.27606,18.04730", heading: "315" });
});
test("a panorama without a position or a heading still has a frame, and Chinese says which script", () => {
  const url = asked({ at: null, streetView: { panoId: "abc_123" } }, "zh-Hant");
  assert.deepEqual([url.searchParams.has("location"), url.searchParams.has("heading"), url.searchParams.get("language")], [false, false, "zh-TW"]);
  assert.equal(asked({ at, streetView: { panoId: "abc_123" } }, "zh-Hans").searchParams.get("language"), "zh-CN");
});
