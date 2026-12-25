/** What each language calls a city. The published name stands wherever a language has none of its own. */
import { normalize } from "../catalog/trace";
import { toSimplified } from "../i18n/chinese";
import { isChinese, type Lang } from "../i18n";
import { de, spaced } from "../i18n/say";
import type { Market } from "./types";

/** By the English name without accents: Simplified, Traditional, French, Spanish. A gap means the published name. */
const cities: Record<string, [hans: string, hant: string, fr?: string, es?: string]> = {
  stockholm: ["斯德哥尔摩", "斯德哥爾摩", , "Estocolmo"], gothenburg: ["哥德堡", "哥德堡", "Göteborg", "Gotemburgo"], uppsala: ["乌普萨拉", "烏普薩拉", , "Upsala"], malmo: ["马尔默", "馬爾默"],
  edmonton: ["埃德蒙顿", "艾德蒙頓"], toronto: ["多伦多", "多倫多"], vancouver: ["温哥华", "溫哥華"], montreal: ["蒙特利尔", "蒙特婁", "Montréal"], calgary: ["卡尔加里", "卡加利"], ottawa: ["渥太华", "渥太華"], mississauga: ["密西沙加", "密西沙加"], hamilton: ["哈密尔顿", "漢密爾頓"],
  "new york": ["纽约", "紐約", "New York", "Nueva York"], boston: ["波士顿", "波士頓"], "san francisco": ["旧金山", "舊金山"], "los angeles": ["洛杉矶", "洛杉磯"], chicago: ["芝加哥", "芝加哥"], seattle: ["西雅图", "西雅圖"], denver: ["丹佛", "丹佛"], orlando: ["奥兰多", "奧蘭多"], tampa: ["坦帕", "坦帕"], dallas: ["达拉斯", "達拉斯", , "Dallas"], "san antonio": ["圣安东尼奥", "聖安東尼奧"], "kansas city": ["堪萨斯城", "堪薩斯城"], "st louis": ["圣路易斯", "聖路易", "Saint-Louis", "San Luis"], minneapolis: ["明尼阿波利斯", "明尼亞波利斯", , "Mineápolis"], louisville: ["路易斯维尔", "路易斯維爾"],
  aurora: ["奥罗拉", "奧羅拉"], boulder: ["博尔德", "波德"], "colorado springs": ["科罗拉多斯普林斯", "科羅拉多斯普林斯"], "fort collins": ["柯林斯堡", "柯林斯堡"], "st petersburg": ["圣彼得斯堡", "聖彼德斯堡"], sarasota: ["萨拉索塔", "薩拉索塔"], asheville: ["阿什维尔", "阿什維爾"], spokane: ["斯波坎", "斯波坎"], "san juan": ["圣胡安", "聖胡安"], charlotte: ["夏洛特", "夏洛特"], austin: ["奥斯汀", "奧斯汀"], nashville: ["纳什维尔", "納許維爾"],
  london: ["伦敦", "倫敦", "Londres", "Londres"], paris: ["巴黎", "巴黎", , "París"], lyon: ["里昂", "里昂"], berlin: ["柏林", "柏林", , "Berlín"], munich: ["慕尼黑", "慕尼黑", , "Múnich"], vienna: ["维也纳", "維也納", "Vienne", "Viena"], zurich: ["苏黎世", "蘇黎世", , "Zúrich"],
  amsterdam: ["阿姆斯特丹", "阿姆斯特丹", , "Ámsterdam"], copenhagen: ["哥本哈根", "哥本哈根", "Copenhague", "Copenhague"], oslo: ["奥斯陆", "奧斯陸"], helsinki: ["赫尔辛基", "赫爾辛基"], dublin: ["都柏林", "都柏林", , "Dublín"],
  singapore: ["新加坡", "新加坡", "Singapour", "Singapur"], "hong kong": ["香港", "香港"], taipei: ["台北", "臺北", , "Taipéi"], tokyo: ["东京", "東京", , "Tokio"], osaka: ["大阪", "大阪"], sydney: ["悉尼", "雪梨", , "Sídney"], melbourne: ["墨尔本", "墨爾本"],
};
const column: Record<Lang, number> = { en: -1, "zh-Hans": 0, "zh-Hant": 1, fr: 2, es: 3 };
/** Other ways people write a city, already without accents. */
const also: Record<string, string[]> = { "new york": ["nyc", "new york city"], "san francisco": ["sf"], gothenburg: ["goteborg"], helsinki: ["helsingfors"], uppsala: ["upsal"], edmonton: ["爱德蒙顿"] };
/** "New York City" is New York. Kansas City is not Kansas, and Iowa City is not Iowa. */
const keyOf = (name: string) => { const key = normalize(name).trim(); return key === "new york city" ? "new york" : key; };

export const marketName = (market: Pick<Market, "name">, lang: Lang = "en") => cities[keyOf(market.name)]?.[column[lang]] ?? market.name;
/** "Stockholm region" in the reader's words, and "New York City" as 纽约市. A region with a name of its own keeps it. */
export function regionName(market: Pick<Market, "name" | "region">, lang: Lang = "en") {
  if (lang === "en") return market.region;
  const name = marketName(market, lang);
  if (/ City$/.test(market.region) && keyOf(market.region) === keyOf(market.name)) return isChinese(lang) ? name + "市" : name;
  if (market.region === market.name) return name; if (market.region !== `${market.name} region`) return market.region;
  return { "zh-Hans": spaced(name + "地区"), "zh-Hant": spaced(name + "地區"), fr: `Région ${de(name)}`, es: `Región de ${name}` }[lang];
}
/** Every way to name this city, folded the way sentences are before they are read. */
export function namesOf(market: Pick<Market, "name">): string[] {
  const key = keyOf(market.name);
  return [...new Set([market.name, key, ...(cities[key] ?? []), ...(also[key] ?? [])].filter(Boolean).map(name => normalize(toSimplified(name!))))].sort((a, b) => b.length - a.length);
}
