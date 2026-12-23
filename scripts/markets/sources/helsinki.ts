/**
 * A-Kruunu Oy, owned by the Finnish state. One request lists every vacant home, one more gives the coordinates. The floor
 * and what the rent covers are on the building's page, read once for a building with homes not seen before.
 */
import type { Home, Included } from "../../../src/engine/types";
import { facts, point, type Listed, type Source } from "./adapter";

const SITE = "https://a-kruunu-markkinointihaku.etampuuri.fi", API = `${SITE}/AkruunuApi/api/kohde`;
const REGION = ["Helsinki", "Espoo", "Vantaa", "Kauniainen", "Kirkkonummi", "Järvenpää", "Hyvinkää", "Kerava", "Tuusula", "Sipoo", "Nurmijärvi"];
const FILTER = { PintaalaMin: 5, PintaalaMax: 290, VuokraMin: 100, VuokraMax: 3000, Sijainti: [], Asuntotyyppi: "Huoneisto", Asumismuoto: "Vuokra-asunto", Talotyyppi: [], Huoneistotyyppi: [], HuoneistotyyppiCheckBox: [], VainVapaatAsunnot: true, HetiVapaa: false, naytaHakutuloksetKohteina: true };
/** https://www.a-kruunu.fi/hakijalle/tietoa-asunnon-hakemisesta: gross monthly income when moving in, one adult and each further adult. */
const INCOME = [1, 2, 3, 4].map(people => ({ people, most: 3540 + 2480 * (people - 1), per: "month" as const }));

interface Building { KustannuspaikkaId: number; Katuosoite: string; KaupunginOsa: string | null; Kaupunki: string; KoordinaattiLeveys: number | null; KoordinaattiPituus: number | null; Huoneistot: { Id: number; HuoneLkm: number; PintaAla: number; Vuokra: number; Hissi: boolean | null; Parveke: boolean | null; Rakennusvuosi: string }[] | null }
interface Page { Vesi: string | null; Sahko: string | null; KustannuspaikkaTekstit: string | null; Huoneistot: { Id: number; Kerros: string | null; Varusteet: { Pesutupa: boolean; Irtainvarasto: boolean; Kalustettu: boolean } | null }[]; VapautuvatHuoneistot?: Page["Huoneistot"] | null }

export async function helsinki(source: Source, before: Home[]): Promise<Listed[]> {
  const list = (await source.post<{ Data: Building[] }>("list.json", `${API}/filter/?pageSize=100&currentPage=1`, FILTER)).Data.filter(b => REGION.includes(b.Kaupunki) && b.Huoneistot?.length);
  const at = new Map((await source.post<{ Data: Building[] }>("coordinates.json", `${API}/filterGeocodes/`, FILTER)).Data.map(b => [`${b.Katuosoite}|${b.Kaupunki}`, b]));
  const seen = new Map(before.map(home => [home.id, home])), homes: Listed[] = [];
  for (const building of list) {
    const page = building.Huoneistot!.every(x => seen.has(`akr-${x.Id}`)) ? undefined : await source.json<Page>(`building-${building.KustannuspaikkaId}.json`, `${API}/id/${building.KustannuspaikkaId}`);
    const text = page?.KustannuspaikkaTekstit ?? "", place = at.get(`${building.Katuosoite}|${building.Kaupunki}`), units = new Map([...page?.Huoneistot ?? [], ...page?.VapautuvatHuoneistot ?? []].map(unit => [unit.Id, unit]));
    const includes: Included[] = [...(page?.Vesi === "Kyllä" ? ["water" as const] : []), ...(page?.Sahko === "Kyllä" ? ["electricity" as const] : []), ...(/(laajakaista|internet|netti)[^.]*sisältyy vuokraan/i.test(text) ? ["internet" as const] : [])];
    for (const x of building.Huoneistot!) {
      const id = `akr-${x.Id}`, old = seen.get(id), unit = units.get(x.Id), storey = Number.parseInt(unit?.Kerros ?? "", 10), year = +x.Rakennusvuosi;
      homes.push({
        id, title: building.Katuosoite.trim(), area: building.KaupunginOsa?.trim() || building.Kaupunki, city: building.Kaupunki, tenure: "rent", price: x.Vuokra,
        includes: page ? includes : old?.includes ?? [], rooms: x.HuoneLkm, size: x.PintaAla,
        floor: page ? Number.isNaN(storey) ? null : storey - 1 : old?.floor ?? null, // the first floor is at street level in Finland
        floors: null, year: year > 1800 ? year : null,
        features: page ? facts({
          lift: x.Hissi ?? undefined, balcony: x.Parveke ?? undefined, laundry: unit?.Varusteet?.Pesutupa || undefined, storage: unit?.Varusteet?.Irtainvarasto || /irtaimistovarasto/i.test(text) || undefined,
          dishwasher: /(vakiovarusteena|kuuluu|varusteena)[^.]*astianpesukone|astianpesukone[^.]*(kuuluu|sisältyy|vakiovaruste)/i.test(text) || undefined, pets: /lemmikit[^.]*(tervetulleita|sallittu)/i.test(text) || undefined,
        }) : old?.features ?? {},
        // Given by need among those who applied, not to the first and not by queue.
        access: { kind: "application", only: ["income"], income: INCOME },
        at: place?.KoordinaattiLeveys && place.KoordinaattiPituus ? point(place.KoordinaattiLeveys, place.KoordinaattiPituus) : null,
        url: `${SITE}/Kohde?id=${building.KustannuspaikkaId}`,
      });
    }
  }
  return homes;
}
