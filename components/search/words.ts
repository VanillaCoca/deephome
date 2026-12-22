import { money, sizeLabel } from "@/src/engine";
import type { Home, Market } from "@/src/engine/types";

const trim = (n: number) => Number.isInteger(n) ? String(n) : n.toFixed(1);
/** The plain published facts of a home, in the order people compare them. */
export function factsOf(home: Home, market: Market) {
  const what = market.counts === "rooms" ? "room" : "bedroom", { rooms, floor, size } = home;
  return [
    size != null && sizeLabel(size, market),
    rooms != null && (rooms === 0 ? "Studio" : `${trim(rooms)} ${what}${rooms === 1 ? "" : "s"}`),
    floor != null && (floor <= 0 ? "Street level" : `Floor ${floor}${home.floors ? ` of ${home.floors}` : ""}`),
  ].filter(Boolean) as string[];
}
export const monthly = (amount: number, market: Market) => `${money(amount, market)} a month`;
/** "620 kr less than similar homes", or nothing when it is about the same. */
export function againstOf(against: number | undefined, total: number, market: Market) {
  if (against == null || Math.abs(against) < total * .03) return;
  return `${money(Math.abs(against), market)} ${against < 0 ? "less" : "more"} than similar homes`;
}
export const day = (iso: string, market: Market) => new Date(iso.length > 10 ? iso : iso + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: market.timeZone });
export const plural = (n: number, one: string, many = one + "s") => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;
