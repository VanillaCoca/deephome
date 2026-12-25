import type { Home } from "@/src/engine/types";
import { isChinese, numbers, type Lang } from "@/src/i18n";

/**
 * The address of Google's Street View frame for a home, or nothing without a key. It needs a panorama that was checked to
 * show the building: from coordinates alone Google takes the nearest road, which can be the wrong one. The home's position
 * goes along, because Google renames panoramas and then looks there.
 */
export function streetViewEmbedUrl({ at, streetView }: Pick<Home, "at" | "streetView">, lang: Lang, key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY): string | undefined {
  if (!key?.trim() || !streetView?.panoId) return undefined;
  const { panoId, heading } = streetView, params = new URLSearchParams({ key: key.trim(), pano: panoId, fov: "85", language: isChinese(lang) ? numbers[lang] : lang });
  if (at) params.set("location", at.map(n => n.toFixed(5)).join());
  if (Number.isFinite(heading)) params.set("heading", String(Math.round((heading! % 360 + 360) % 360)));
  return `https://www.google.com/maps/embed/v1/streetview?${params}`;
}
