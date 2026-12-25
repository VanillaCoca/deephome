import type { Home } from "@/src/engine/types";

/**
 * Builds a Google Maps Embed API (`streetview` mode) URL when `NEXT_PUBLIC_GOOGLE_MAPS_KEY` is set.
 * Uses a verified `panoId` and `heading` when available, otherwise falls back to the home's coordinates.
 * Returns undefined when no key or location is available so the interface renders no broken frame.
 */
export function streetViewEmbedUrl(
  home: Pick<Home, "at" | "streetView">,
  key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY,
): string | undefined {
  const trimmed = key?.trim();
  if (!trimmed) return undefined;
  const params = new URLSearchParams({ key: trimmed, fov: "85" });
  if (home.streetView?.panoId) {
    params.set("pano", home.streetView.panoId);
    if (typeof home.streetView.heading === "number" && Number.isFinite(home.streetView.heading)) {
      params.set("heading", String(Math.round(((home.streetView.heading % 360) + 360) % 360)));
    }
  } else if (home.at) {
    params.set("location", `${home.at[0].toFixed(5)},${home.at[1].toFixed(5)}`);
  } else {
    return undefined;
  }
  return `https://www.google.com/maps/embed/v1/streetview?${params.toString()}`;
}
