/**
 * Uppsala Bostadsförmedling, the municipal housing queue. One request returns every open advert. The floor comes from the
 * same service, for homes not seen before and many at a time.
 */
import type { Access, Home, Included } from "../../../src/engine/types";
import { facts, point, type Listed, type Source } from "./adapter";
import { endOfDay } from "./time";

const API = "https://www.bostad.uppsala.se/mypages/api", AT_ONCE = 25;
/** Places near enough to live in and work in Uppsala. The service also lists single homes as far away as Gävle. */
const REGION = ["Uppsala", "Knivsta", "Enköping", "Sigtuna", "Tierp", "Östhammar", "Heby", "Håbo"];
const QUERY = "query getRentalObjectsAvailable { getRentalObjectsAvailable { rentalObjects { rentalObjectId rooms area balcony elevator street rent rentDescription regionName districtName startDate endDate latitude longitude boendeTyp { name } bostadsTyp { name } kontraktsTyp { name } fastighetsStatus { name } } } }";
type Named = { name: string }[] | null;
interface Advert { rentalObjectId: number; rooms: number | null; area: number | null; balcony: boolean | null; elevator: boolean | null; street: string; rent: number | null; rentDescription: string | null; regionName: string; districtName: string | null; startDate: string; endDate: string; latitude: number | null; longitude: number | null; boendeTyp: Named; bostadsTyp: Named; kontraktsTyp: Named; fastighetsStatus: Named }

/** What the landlord's own line about the rent says is covered. Only a plain "ingår" or "inkl", never a guess. */
export function includedIn(line: string | null): Included[] {
  const found = new Set<Included>();
  for (const part of (line ?? "").toLowerCase().replace(/inkl\./g, "inkl").split(/[.;]|(?=\bexkl?\b)|(?=\bkostnad\b)|(?=\bdebitering\b)/)) {
    if (!/\bing[åa]r\b|\binkl/.test(part) || /ingår (inte|ej)|\bexkl?\b|tillkommer|debiteras|\bej\b/.test(part)) continue;
    if (/värme|uppvärmning/.test(part)) found.add("heat");
    // Cold and hot water are often charged apart. Only water as a whole, or both kinds, counts.
    if (/(^|[^a-zåäö-])vatten\b/.test(part) && !/kallvatten|varmvatten/.test(part) || /kall- och varmvatten|varm- och kallvatten|varm- ?& ?kallvatten|kallvatten.*varmvatten|varmvatten.*kallvatten/.test(part)) found.add("water");
    if (/(^|[^a-zåäö])(el|hushållsel)\b/.test(part)) found.add("electricity");
    if (/bredband|internet/.test(part)) found.add("internet");
  }
  return [...found];
}
const has = (list: Named, word: RegExp) => list?.some(({ name }) => word.test(name)) ?? false;

export async function uppsala(source: Source, before: Home[]): Promise<Listed[]> {
  const answer = await source.post<{ data: { getRentalObjectsAvailable: { rentalObjects: Advert[] } } }>("list.json", API, { operationName: "getRentalObjectsAvailable", query: QUERY, variables: {} });
  const adverts = answer.data.getRentalObjectsAvailable.rentalObjects.filter(x => REGION.includes(x.regionName) && x.rent && x.area);
  const seen = new Map(before.map(home => [home.id, home])), fresh = adverts.filter(x => !seen.has(`upp-${x.rentalObjectId}`)), storeys = new Map<string, { floor: number | null; floorTotal: number | null }>();
  for (let i = 0; i < fresh.length; i += AT_ONCE) {
    const some = fresh.slice(i, i + AT_ONCE);
    try {
      const { data } = await source.post<{ data: Record<string, { floor: number | null; floorTotal: number | null } | null> | null }>(`floors-${i / AT_ONCE}.json`, API, { query: `query {${some.map(x => ` h${x.rentalObjectId}: getRentalObject(rentalObjectId: ${x.rentalObjectId}) { floor floorTotal }`).join("")} }`, variables: {} });
      for (const [key, value] of Object.entries(data ?? {})) if (value) storeys.set(key.slice(1), value);
    } catch (error) { console.warn(`Uppsala: no floors for ${some.length} homes, ${error}`); }
  }
  return adverts.map((x): Listed => {
    const id = `upp-${x.rentalObjectId}`, old = seen.get(id), found = storeys.get(String(x.rentalObjectId)), floor = found ? found.floor : old?.floor ?? null, floors = found ? found.floorTotal || null : old?.floors ?? null, only: Access["only"] = [];
    if (has(x.boendeTyp, /student/i)) only.push("students");
    if (has(x.boendeTyp, /ungdom/i)) only.push("youth");
    if (has(x.boendeTyp, /senior|trygghet/i)) only.push("seniors");
    if (has(x.kontraktsTyp, /korttid|tidsbegränsa/i)) only.push("shortTerm");
    return {
      id, title: x.street.trim(), area: x.districtName?.trim() || x.regionName, city: x.regionName, tenure: "rent", price: Math.round(x.rent!), includes: includedIn(x.rentDescription), rooms: x.rooms, size: x.area,
      floor, floors: floors !== null && floor !== null && floors >= floor ? floors : null, year: null,
      features: facts({ balcony: x.balcony ?? undefined, lift: x.elevator ?? undefined, newBuild: has(x.fastighetsStatus, /nyproduktion/i) || undefined }),
      access: { kind: "queue", only, applyBy: x.endDate.slice(0, 10) },
      at: x.latitude && x.longitude ? point(x.latitude, x.longitude) : null, url: `https://www.bostad.uppsala.se/mypages/app/visa/${x.rentalObjectId}`,
      listedAt: x.startDate.slice(0, 10), expiresAt: endOfDay(x.endDate.slice(0, 10), "Europe/Stockholm"),
    };
  });
}
