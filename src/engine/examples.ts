import type { Lang } from "../i18n";
import type { Messages } from "../messages";
import { apply, startBrief } from "./brief";
import { decide } from "./decide";
import { read } from "./read";
import type { Home, Market, Tenure } from "./types";
import { money } from "./words";

/** An example with fewer homes than this behind it is not offered. */
export const ENOUGH = 3;

/**
 * Three things people really ask for, each with a better answer than its literal words. Amounts and minutes fit the
 * place, and today's homes decide: a first search that finds nothing would be a poor welcome.
 */
export function examples({ start: t }: Pick<Messages, "start">, lang: Lang, market: Market, homes?: Home[], middle?: number, limits?: boolean, now?: Date, tenure: Tenure = "rent"): string[] {
  const round = middle ? 10 ** Math.max(0, String(Math.round(middle)).length - 2) * 5 : 1, budget = middle ? money(Math.ceil(middle / round) * round, market) : undefined, yearly = market.country === "US";
  const place = market.places.find(p => p.kind === "campus") ?? market.places.find(p => p.kind === "work"), calm = market.measures.includes("noise"), light = market.measures.includes("sun") ? t.windows : calm ? t.quiet : t.rooms;
  const near = place ? [30, 45, 60].map(minutes => (calm ? t.near : t.roomsNear)(place.name, minutes)) : [], found: string[] = [];
  const answered = (text: string) => { const brief = { ...startBrief(market), tenure }; return !homes || decide(apply(brief, read(text, { brief, market, markets: [market], homes, lang }).changes), homes, market, now, lang).ranked.length >= ENOUGH; };
  for (const wishes of [[light(budget), light(undefined)], limits ? [t.earning(money(yearly ? 80_000 : 4_500, market), yearly ? "year" : "month"), ...near] : near, [t.dog]]) {
    const best = [...wishes, ...(calm ? [t.centre] : [t.parking, t.rooms()])].find(text => !found.includes(text) && answered(text)); if (best) found.push(best);
  }
  return found;
}
