import test from "node:test";
import assert from "node:assert/strict";
import { streetViewEmbedUrl } from "../lib/streetview";

test("streetViewEmbedUrl returns undefined when key or location is missing", () => {
  assert.equal(streetViewEmbedUrl({ at: [59.33, 18.06] }, ""), undefined);
  assert.equal(streetViewEmbedUrl({ at: [59.33, 18.06] }, "   "), undefined);
  assert.equal(streetViewEmbedUrl({ at: null }, "AIzaTestKey"), undefined);
});

test("streetViewEmbedUrl falls back to coordinates when no panoId is stored", () => {
  const url = streetViewEmbedUrl({ at: [59.276061, 18.047302] }, "AIzaTestKey");
  assert.equal(url, "https://www.google.com/maps/embed/v1/streetview?key=AIzaTestKey&fov=85&location=59.27606%2C18.04730");
});

test("streetViewEmbedUrl prefers verified panoId and normalized heading", () => {
  const url = streetViewEmbedUrl(
    { at: [59.27606, 18.0473], streetView: { panoId: "abc_123", heading: -45.4, date: "2025-07" } },
    "AIzaTestKey",
  );
  assert.equal(url, "https://www.google.com/maps/embed/v1/streetview?key=AIzaTestKey&fov=85&pano=abc_123&heading=315");
});
