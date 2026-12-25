import { closesAt, decide, marketName, money, startBrief } from "@/src/engine";
import type { Home, Market } from "@/src/engine/types";
import { countryOf, numbers, type Lang } from "@/src/i18n";
import { messages } from "@/src/messages";

export const placeName = (market: Market, lang: Lang) => messages[lang].within(marketName(market, lang), countryOf(market, lang));

/** What a home costs, the way the search counts it. A home for sale is shown by its asking price. */
export function costOf(home: Home, market: Market, lang: Lang) {
  const t = messages[lang].saved;
  if (home.price == null) return { main: messages[lang].home.unpriced, unit: "", parts: [] };
  if (home.tenure === "buy") return { main: money(home.price, market), unit: t.asking, parts: [] };
  const cost = decide({ ...startBrief(market), belongsTo: home.access.only }, [home], market, undefined, lang).ranked[0]?.cost;
  return { main: money(cost?.total || home.price, market), unit: t.month, parts: cost && cost.parts.length > 1 ? cost.parts.map(part => t.part(part.label, money(part.amount, market), part.estimate)) : [] };
}
/** Hours of sun in March from the darkest to the brightest side, because publishers rarely say which side is the home's. */
export function sunOf(home: Home, lang: Lang) {
  const hours = home.place.sun?.sides.map(side => side.march); if (!hours?.length) return;
  const [low, high] = [Math.min(...hours), Math.max(...hours)].map(h => String(Math.round(h * 10) / 10));
  return messages[lang].saved.hours(low, low === high ? undefined : high);
}
/** When the publisher was last asked. Some sources only tell the day, and then no hour is made up. */
export function checkedLabel({ checkedAt, timeZone }: Pick<Market, "checkedAt" | "timeZone">, lang: Lang) {
  const day = /^(\d{4}-\d\d-\d\d)(T00:00:00(\.000)?Z)?$/.exec(checkedAt)?.[1];
  return day ? new Date(day + "T12:00:00Z").toLocaleDateString(numbers[lang], { day: "numeric", month: "long", timeZone: "UTC" })
    : new Date(checkedAt).toLocaleString(numbers[lang], { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone });
}
export const isClosed = (home: Home, market: Market) => closesAt(home, market) < Date.now();
/** The homes somebody can still apply for now. The rest closed after the last check. */
export const openIn = ({ homes, closes = [] }: Market, now = Date.now()) => homes - closes.reduce((sum, [at, n]) => at < now ? sum + n : sum, 0);
