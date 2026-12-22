import { decide, money, startBrief } from "@/src/engine";
import { day } from "@/components/search/words";
import type { Home, Market } from "@/src/engine/types";

const countries = new Intl.DisplayNames(["en"], { type: "region" });
export const placeName = (market: Market) => `${market.name}, ${countries.of(market.country) ?? market.country}`;

/** What a home costs, the way the search counts it. A home for sale is shown by its asking price. */
export function costOf(home: Home, market: Market) {
  if (home.price == null) return { main: "Price not stated", unit: "", parts: [] };
  if (home.tenure === "buy") return { main: money(home.price, market), unit: "asking price", parts: [] };
  const cost = decide({ ...startBrief(market), belongsTo: home.access.only }, [home], market).ranked[0]?.cost;
  return { main: money(cost?.total || home.price, market), unit: "a month", parts: cost && cost.parts.length > 1 ? cost.parts.map(part => `${part.label} ${money(part.amount, market)}${part.estimate ? ", estimate" : ""}`) : [] };
}
/** Hours of sun in March from the darkest to the brightest side, because publishers rarely say which side is the home's. */
export function sunOf(home: Home) {
  const hours = home.place.sun?.sides.map(side => side.march); if (!hours?.length) return;
  const [low, high] = [Math.min(...hours), Math.max(...hours)].map(h => Math.round(h * 10) / 10);
  return low === high ? `${low} h` : `${low} to ${high} h`;
}
export const isClosed = (home: Home) => home.expiresAt != null && Date.parse(home.expiresAt) < Date.now();
const people = { students: "students", youth: "young adults", seniors: "seniors", income: "people under an income limit", shortTerm: "short stays" };
export function givenOut(home: Home, market: Market) {
  const { kind, only, queueYears: years, applyBy } = home.access;
  return [
    { open: "First come, first served", lottery: "Lottery", application: "Application to the publisher", queue: "Public queue" }[kind],
    kind === "queue" && years && `Similar homes took ${years[0] === years[1] ? years[0] : `${years[0]} to ${years[1]}`} years`,
    only.length > 0 && `Only for ${only.map(group => people[group]).join(" and ")}`,
    isClosed(home) ? `Closed ${day(home.expiresAt!, market)}` : applyBy && `Apply by ${day(applyBy, market)}`,
  ].filter(Boolean) as string[];
}
