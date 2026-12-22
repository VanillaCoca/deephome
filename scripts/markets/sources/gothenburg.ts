/**
 * Boplats Väst, the City of Gothenburg's housing agency, first-hand contracts only. One page lists every open home. The
 * position, the deadline and what the rent covers are on the home's own page, read once for a home not seen before.
 */
import type { Access, Feature, Home, Included } from "../../../src/engine/types";
import { point, type Listed, type Source } from "./adapter";
import { dayIn, endOfDay } from "./time";

const SITE = "https://boplats.se", ZONE = "Europe/Stockholm";
const MONTHS = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"];
const text = (html = "") => html.replace(/<[^>]*>/g, " ").replaceAll("&amp;", "&").replaceAll("&nbsp;", " ").replace(/&#(\d+);/g, (_, code) => String.fromCharCode(+code)).replace(/\s+/g, " ").trim();
const number = (value = "") => { const found = value.replace(/\s/g, "").replace(",", ".").match(/\d+(\.\d+)?/); return found ? +found[0] : null; };
/** The texts of the properties under a heading, "Lägenheten har" for example. */
const under = (page: string, heading: string) => [...(page.split(heading)[1]?.split("object-attribute-heading")[0] ?? "").matchAll(/<div class="property">([\s\S]*?)<\/div>/g)].map(m => text(m[1]));
/** "4 januari" is the next fourth of January. */
export function dayOf(words: string, today: string) {
  const found = words.match(/(\d{1,2}) ([a-zåäö]+)/i), month = MONTHS.indexOf(found?.[2].toLowerCase() ?? ""); if (!found || month < 0) return;
  const tail = `${String(month + 1).padStart(2, "0")}-${found[1].padStart(2, "0")}`, year = +today.slice(0, 4);
  return `${year}-${tail}` >= today ? `${year}-${tail}` : `${year + 1}-${tail}`;
}
const FEATURES: [Feature, RegExp][] = [["balcony", /balkong|altan/i], ["lift", /^hiss/i], ["dishwasher", /diskmaskin/i], ["laundry", /tvättstuga|tvättmaskin/i], ["storage", /förråd/i], ["yard", /uteplats|trädgård/i], ["furnished", /^möblera/i], ["accessible", /rullstol|tillgänglig/i]];

export async function gothenburg(source: Source, before: Home[]): Promise<Listed[]> {
  const list = await source.text("list.html", `${SITE}/sok?types=1hand`), seen = new Map(before.map(home => [home.id, home])), today = dayIn(ZONE), homes: Listed[] = [];
  for (const item of list.split('class="search-result-item').slice(1)) {
    const key = item.match(/\/objekt\/1hand\/([0-9A-F]+)/)?.[1]; if (!key) continue;
    const part = (name: string) => text(item.match(new RegExp(`${name}[^>]*>([\\s\\S]*?)</div>`))?.[1]);
    const id = `gbg-${key}`, old = seen.get(id);
    if (old) { const { place: _, plan: __, market: ___, checkedAt: ____, travel: _____, ...home } = old; homes.push(home); continue; }
    const page = await source.text(`home-${key}.html`, `${SITE}/objekt/1hand/${key}`), area = part("search-result-area-name"), where = text(page.match(/detail-area-desc">([\s\S]*?)<\/p>/)?.[1]).split(", ");
    const at = page.match(/data-latitude="([\d.]+)" data-longitude="([\d.]+)"/), storey = page.match(/Våning:<\/span>\s*<span><strong>(-?\d+)<\/strong>(?:\s*av (\d+))?/), until = dayOf(text(page.match(/Anmäl senast:<\/span>\s*<span>([\s\S]*?)<\/span>/)?.[1]), today);
    const size = number(item.match(/([\d.,]+)\s*m²/)?.[1]), rooms = number(item.match(/([\d.,]+)\s*rum/)?.[1]), price = number(part("search-result-price")); if (!price || !size) continue;
    const has = under(page, "Lägenheten har"), covered = under(page, "Vad ingår i hyran?").map(x => x.toLowerCase()), terms = text(page.match(/id="criteria-list"[\s\S]*?<\/ul>/)?.[0]), features: Listed["features"] = {};
    for (const [feature, word] of FEATURES) if (has.some(x => word.test(x))) features[feature] = true;
    const includes: Included[] = [...(covered.includes("värme") ? ["heat" as const] : []), ...(covered.includes("kallvatten") && covered.includes("varmvatten") || covered.includes("vatten") ? ["water" as const] : []), ...(covered.some(x => /^(hushållsel|el)$/.test(x)) ? ["electricity" as const] : []), ...(covered.some(x => /bredband|internet/.test(x)) ? ["internet" as const] : [])];
    const only: Access["only"] = [], age = terms.match(/ålder[^.]*?minst (\d+)/i), oldest = terms.match(/ålder[^.]*?högst (\d+)/i), income = terms.match(/Årsinkomst före skatt är minst (\d+)/);
    if (age && +age[1] >= 55) only.push("seniors");
    if (oldest && +oldest[1] <= 30) only.push("youth");
    if (/sysselsättning är (något av )?Studier(?!,)/i.test(terms) && !/Arbete/.test(terms)) only.push("students");
    if (/Korttidskontrakt/.test(under(page, "Viktigt om lägenheten").join())) only.push("shortTerm");
    homes.push({
      id, title: part("search-result-address").replace(/[\s.]+$/, ""), area: where[0] || area, city: where.at(-1) || "Göteborg", tenure: "rent", price, includes, rooms, size,
      floor: storey ? +storey[1] : null, floors: storey?.[2] ? +storey[2] : null, year: null, features,
      access: { kind: "queue", only, ...(income ? { income: [{ people: 1, least: +income[1], per: "year" as const }] } : {}), ...(until ? { applyBy: until } : {}) },
      at: at ? point(+at[1], +at[2]) : null, url: `${SITE}/objekt/1hand/${key}`, ...(until ? { expiresAt: endOfDay(until, ZONE) } : {}),
    });
  }
  return homes;
}
