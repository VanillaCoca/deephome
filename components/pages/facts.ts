import { closesAt, decide, marketName, money, startBrief } from "@/src/engine";
import { stateName } from "@/src/engine/states";
import type { Home, Market, Ranked, Tenure } from "@/src/engine/types";
import { countryOf, isChinese, numbers, type Lang } from "@/src/i18n";
import { spaced } from "@/src/i18n/say";
import { messages } from "@/src/messages";

/** The city, and with it that its homes are only samples when they are. */
export const cityName = (market: Market, lang: Lang) => market.sample ? messages[lang].sample.name(marketName(market, lang)) : marketName(market, lang);
/** A city with its country, and a sample city with its state, because many names occur in several. */
export const placeName = (market: Market, lang: Lang) => market.sample ? messages[lang].sample.name(messages[lang].within(marketName(market, lang), stateName(market.sample.state, lang))) : messages[lang].within(marketName(market, lang), countryOf(market, lang));
/** Why there are no homes to show: the connection, or for samples the service they come from. */
export const failedLabel = (market: Market, lang: Lang) => (market.sample ? messages[lang].sample : messages[lang].start).failed(marketName(market, lang));

/** Whether there are homes to rent, to buy or both. */
export const kindsOf = (homes: Home[]) => (["rent", "buy"] as const).filter((kind: Tenure) => homes.some(home => home.tenure === kind));
/** Which kind a search starts with: the one somebody chose, else renting, unless there is hardly anything to rent. */
export function firstKind(homes: Home[], wish?: Tenure): Tenure {
  const kinds = kindsOf(homes); if (wish && kinds.includes(wish)) return wish;
  return kinds.length > 1 && homes.filter(home => home.tenure === "rent").length < 5 ? "buy" : kinds[0] ?? "rent";
}
/** The number that stands first: the asking price of a home for sale, else what it costs a month. `month` is what owning one costs, below it. */
export function priceLine(home: Home, total: number, market: Market, lang: Lang) {
  const t = messages[lang]; if (home.tenure === "rent" || home.price == null) return { main: money(total, market), unit: t.stage.perMonth };
  return { main: money(home.price, market), unit: "", month: total > 0 ? t.kind.monthly(money(total, market)) : undefined };
}
/** What stands behind the month of a home to rent, when it is more than the rent: the rent, fees, a transit pass. */
export const monthOf = (home: Home, { parts }: Ranked["cost"], market: Market, lang: Lang) => home.tenure === "rent" && home.price != null && parts.length > 1 ? parts.map(part => messages[lang].saved.part(part.label, money(part.amount, market), part.estimate)) : [];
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
/** The month a picture was taken, "July 2025", from "2025-07" or a whole date. */
export function monthLabel(date: string, lang: Lang) {
  const month = new Date(date.slice(0, 7) + "-15T12:00:00Z").toLocaleDateString(numbers[lang], { year: "numeric", month: "long", timeZone: "UTC" });
  return isChinese(lang) ? spaced(month) : month;
}
/** "Calm, 280 m from the railway" under the name "Calm" would say it twice, so there the name is left out. */
export const underName = (name: string, fact: string) => { const rest = fact.slice(name.length).match(/^[,，]\s*(.+)$/su)?.[1]; return rest && fact.slice(0, name.length).toLowerCase() === name.toLowerCase() ? rest : fact; };
/** A name such as T-Centralen does not break after its hyphen. */
export const unbroken = (name: string) => name.replaceAll("-", "-\u2060");
export const isClosed = (home: Home, market: Market) => closesAt(home, market) < Date.now();
/** The homes somebody can still apply for now. The rest closed after the last check. */
export const openIn = ({ homes, closes = [] }: Market, now = Date.now()) => homes - closes.reduce((sum, [at, n]) => at < now ? sum + n : sum, 0);
