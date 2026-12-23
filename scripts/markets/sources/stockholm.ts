/**
 * Bostadsförmedlingen i Stockholm, the city's housing queue. One request returns every advert it shows on its own map.
 * The answer says nothing about what the rent includes, so `includes` stays empty.
 */
import type { Access } from "../../../src/engine/types";
import { facts, point, type Listed, type Source } from "./adapter";
import { endOfDay } from "./time";

const SITE = "https://bostad.stockholm.se";
interface Advert {
  LagenhetId: number; Stadsdel: string; Gatuadress: string; Kommun: string; Vaning: number | null; AntalRum: number | null; Yta: number | null; Hyra: number | null;
  AnnonseradTill: string; AnnonseradFran: string; KoordinatLongitud: number; KoordinatLatitud: number; Url: string;
  Balkong: boolean; Hiss: boolean; Nyproduktion: boolean; Student: boolean; Ungdom: boolean; Senior: boolean; Korttid: boolean; BostadSnabbt: boolean; KortKotid: boolean;
  Lagenhetstyp: string; LiknadeLagenhetStatistik: { KotidFordelningQ1: number | null; KotidFordelningQ3: number | null } | null;
}
export async function stockholm(source: Source): Promise<Listed[]> {
  const adverts = await source.json<Advert[]>("adverts.json", `${SITE}/AllaAnnonser/`);
  // An advert for a whole new building has a range of rents and sizes instead of one home. A range is not a home.
  return adverts.filter(x => x.Hyra && x.Yta && x.AntalRum).map((x): Listed => {
    const queue = x.LiknadeLagenhetStatistik, only: Access["only"] = [], type = x.Lagenhetstyp.toLowerCase();
    if (x.Student || type.includes("student")) only.push("students");
    if (x.Ungdom || type.includes("ungdom")) only.push("youth");
    if (x.Senior || type.includes("senior")) only.push("seniors");
    if (x.Korttid || type.includes("korttid")) only.push("shortTerm");
    return facts({
      id: `sthlm-${x.LagenhetId}`, title: x.Gatuadress.trim(), area: x.Stadsdel.trim(), city: x.Kommun.trim(), tenure: "rent" as const, price: x.Hyra, includes: [],
      rooms: x.AntalRum, size: x.Yta, floor: x.Vaning, floors: null, year: null,
      // The map marks what a home has. A missing balcony may only be missing from the form, so it is not a published "no".
      features: { ...(x.Balkong ? { balcony: true } : {}), lift: x.Hiss, ...(x.Nyproduktion ? { newBuild: true } : {}) },
      access: facts({
        kind: "queue" as const, only,
        queueYears: queue?.KotidFordelningQ1 != null && queue.KotidFordelningQ3 != null ? [queue.KotidFordelningQ1, queue.KotidFordelningQ3] as [number, number] : undefined,
        quick: x.BostadSnabbt || x.KortKotid || undefined, applyBy: x.AnnonseradTill,
      }),
      at: point(x.KoordinatLatitud, x.KoordinatLongitud),
      url: SITE + x.Url, listedAt: x.AnnonseradFran, expiresAt: endOfDay(x.AnnonseradTill, "Europe/Stockholm"),
    }) as Listed;
  }).map(home => ({ ...home, floor: home.floor ?? null, floors: null, year: null }));
}
