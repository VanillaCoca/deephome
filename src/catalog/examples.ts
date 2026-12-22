/**
 * Example sentences for the home page, written from today's available homes. Each one is searched before it is
 * shown, so an example never leads to an empty page and disappears when its homes do.
 */
import { cityAliases } from "./interpret";
import { layoutsOf } from "./offer";
import { today, type Catalog, type HomeSearch } from "./search";

export interface Example { sentence: string; lang: "en" | "zh" | "fr"; count: number; spans: HomeSearch["spans"] }

const words: Record<number, string> = { 1: "One bedroom", 2: "Two bedrooms", 3: "Three bedrooms", 4: "Four bedrooms" };

export function exampleSearches({ searchHomes }: Catalog = today): Example[] {
  const homes = searchHomes(new URLSearchParams({ limit: "100" })).available.results;
  if (!homes.length) return [];

  const mostCommon = <T>(values: T[]) => {
    const counts = new Map<T, number>();
    for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]).map(([value]) => value);
  };
  const [city, ...others] = mostCommon(homes.map(home => home.city));
  const local = homes.filter(home => home.city === city);
  const saleCity = mostCommon(homes.filter(home => home.status === "for-sale").map(home => home.city))[0];
  const frenchCity = homes.find(home => home.province === "QC")?.city ?? city;

  // A size people ask for, with a round limit that about half of those homes stay under.
  const priced = local.flatMap(layoutsOf).filter(layout => layout.price != null);
  const beds = mostCommon(priced.map(layout => layout.bedrooms!).filter(n => words[n]))
    .sort((a, b) => Math.abs(a - 2) - Math.abs(b - 2))[0];
  const prices = priced.filter(layout => layout.bedrooms === beds).map(layout => layout.price!).sort((a, b) => a - b);
  const limit = prices.length ? Math.ceil(prices[Math.floor(prices.length / 2)] / 100) * 100 : 0;
  // The first example already names the busiest city, so the others look further where they can.
  const inChinese = [others[0], city].filter(Boolean).map(name => cityAliases[name]?.[0] ?? `${name} `);

  const candidates: Record<Example["lang"], string[]> = {
    en: [
      limit ? `${words[beds]} in ${city} under $${limit.toLocaleString("en-CA")}` : "",
      ...[...others, city].map(name => `A place for a dog, with a yard, in ${name}`),
      `An apartment with a balcony in ${city}`,
      saleCity ? `Homes for sale in ${saleCity}` : "",
      `Homes for rent in ${city}`,
    ],
    zh: [...inChinese.flatMap(name => [`${name}三房，有院子`, `${name}两房，有车位`, `${name}两房，有电梯`]), ...inChinese.map(name => `${name}租房`)],
    fr: [`Appartement à louer à ${frenchCity}`, `Logement à louer à ${frenchCity}`],
  };
  const pick = (lang: Example["lang"], most: number) => {
    const picked: Example[] = [];
    for (const sentence of candidates[lang]) {
      if (picked.length === most || !sentence) continue;
      const { available, spans } = searchHomes(new URLSearchParams({ q: sentence, limit: "1" }));
      if (available.total) picked.push({ sentence, lang, count: available.total, spans });
    }
    return picked;
  };
  return [...pick("en", 2), ...pick("zh", 1), ...pick("fr", 1)];
}
