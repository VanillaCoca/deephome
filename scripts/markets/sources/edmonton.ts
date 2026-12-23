/**
 * HomeEd's rentals in Edmonton, read from src/catalog/properties.json, which scripts/catalog keeps fresh every day. This
 * adapter asks nobody. Ids stay as they are, because people have saved these homes.
 */
import { readFileSync } from "node:fs";
import type { Feature, Home, Included } from "../../../src/engine/types";
import { point, type Listed, type Source } from "./adapter";

interface Entry { id: string; title: string; address: string; city: string; neighbourhood: string | null; status: string; price: number | null; bedrooms: number[]; features: string[]; description: string; latitude: number | null; longitude: number | null; source: string; sourceUrl: string; updatedAt: string; expiresAt?: string }
const FEATURES: [Feature, RegExp][] = [["balcony", /balcony/i], ["storage", /storage/i], ["parking", /parking|garage/i], ["laundry", /laundry|washer|dryer/i], ["dishwasher", /dishwasher/i], ["lift", /elevator/i], ["yard", /yard|patio/i], ["airConditioning", /air condition/i], ["renovated", /renovat/i], ["accessible", /accessible|barrier/i], ["pets", /pet-friendly/i]];

export async function edmonton(_: Source, __: Home[]): Promise<Listed[]> {
  const entries: Entry[] = JSON.parse(readFileSync("src/catalog/properties.json", "utf8"));
  return entries.filter(x => x.city === "Edmonton" && x.source === "HomeEd" && x.status === "for-rent").map((x): Listed => {
    const all = x.features.join(". "), feet = x.description.match(/floor area: ([\d,]+) sq/i), features: Listed["features"] = {}, includes: Included[] = [];
    for (const [feature, word] of FEATURES) if (x.features.some(text => word.test(text) && !/\bno\b|not /i.test(text))) features[feature] = true;
    for (const text of x.features) if (/included/i.test(text)) for (const [what, word] of [["heat", /heat/i], ["water", /water/i], ["electricity", /electric|power/i], ["internet", /internet/i]] as const) if (word.test(text) && !includes.includes(what)) includes.push(what);
    // "Water Included - we charge 90$ in addition to the rent" and "Power is $85.00/month" are charges on top. Parking is a choice.
    const fees = x.features.filter(text => /in addition to the rent|^power is/i.test(text)).reduce((sum, text) => sum + +(text.match(/\$\s?([\d.]+)|([\d.]+)\s?\$/)?.slice(1).find(Boolean) ?? 0), 0);
    if (x.features.some(text => /^power is/i.test(text)) && !includes.includes("electricity")) includes.push("electricity");
    return {
      ...(fees ? { fees } : {}), id: x.id, title: x.title, area: x.neighbourhood ?? "Edmonton", city: "Edmonton", tenure: "rent", price: x.price, includes, rooms: x.bedrooms[0] ?? null,
      size: feet ? Math.round(+feet[1].replace(",", "") * 0.092903 * 10) / 10 : null, floor: null, floors: null, year: null, features,
      access: { kind: "application", only: /subsidi[sz]ed|geared|affordable/i.test(all) ? ["income"] : [] },
      at: x.latitude && x.longitude ? point(x.latitude, x.longitude) : null, url: x.sourceUrl, ...(x.expiresAt ? { expiresAt: x.expiresAt } : {}), checkedAt: `${x.updatedAt}T00:00:00.000Z`,
    };
  });
}
