/**
 * New York City's affordable housing lotteries. The City's open data lists the lotteries, NYC Housing Connect gives the
 * rents of each one, asked for once per lottery. A home here is one layout at one income band of one building: no floor and
 * no size are published, so both stay unknown.
 */
import type { Access, Home } from "../../../src/engine/types";
import { facts, point, type Listed, type Source } from "./adapter";
import { dayIn, endOfDay } from "./time";

const DATA = "https://data.cityofnewyork.us/resource/vy5i-a666.json", RENTS = "https://a806-housingconnectapi.nyc.gov/HPDPublicAPI/api/LotteryConfig/GetAdvertisement4Rent?lotteryid=", ZONE = "America/New_York";
interface Lottery { lottery_id: string; lottery_name: string; lottery_status: string; unit_count?: string; development_type: string; lottery_start_date?: string; lottery_end_date: string; borough?: string; postcode?: string; community_board?: string; latitude?: string; longitude?: string }
interface Band { ami: string; unitTypes: { unitSize: string; monthlyRent: string; unitsAvailable: string; householdSize: string; annualHouseholdIncome: string }[] }

const BOROUGH: Record<string, string> = { BX: "Bronx", BK: "Brooklyn", MN: "Manhattan", QN: "Queens", SI: "Staten Island" };
/** The City's community districts by the names it gives them. */
const DISTRICTS: Record<string, string[]> = {
  "1": ["", "Tribeca and Financial District", "Greenwich Village and SoHo", "Lower East Side and Chinatown", "Chelsea and Clinton", "Midtown", "Murray Hill and Gramercy", "Upper West Side", "Upper East Side", "Morningside Heights and Hamilton Heights", "Central Harlem", "East Harlem", "Washington Heights and Inwood"],
  "2": ["", "Mott Haven and Melrose", "Hunts Point and Longwood", "Morrisania and Crotona", "Highbridge and Concourse", "Fordham and University Heights", "Belmont and East Tremont", "Kingsbridge Heights and Bedford", "Riverdale and Fieldston", "Parkchester and Soundview", "Throgs Neck and Co-op City", "Morris Park and Bronxdale", "Williamsbridge and Baychester"],
  "3": ["", "Greenpoint and Williamsburg", "Fort Greene and Brooklyn Heights", "Bedford-Stuyvesant", "Bushwick", "East New York and Starrett City", "Park Slope and Carroll Gardens", "Sunset Park", "Crown Heights and Prospect Heights", "South Crown Heights and Lefferts Gardens", "Bay Ridge and Dyker Heights", "Bensonhurst", "Borough Park", "Coney Island", "Flatbush and Midwood", "Sheepshead Bay", "Brownsville", "East Flatbush", "Flatlands and Canarsie"],
  "4": ["", "Astoria", "Woodside and Sunnyside", "Jackson Heights", "Elmhurst and Corona", "Ridgewood and Maspeth", "Rego Park and Forest Hills", "Flushing and Whitestone", "Hillcrest and Fresh Meadows", "Kew Gardens and Woodhaven", "South Ozone Park and Howard Beach", "Bayside and Little Neck", "Jamaica and Hollis", "Queens Village", "Rockaway and Broad Channel"],
  "5": ["", "St. George and Stapleton", "South Beach and Willowbrook", "Tottenville and Great Kills"],
};
const boroughOf = ({ borough, postcode = "" }: Lottery) => BOROUGH[borough ?? ""] ?? (/^10[0-2]/.test(postcode) ? "Manhattan" : /^103/.test(postcode) ? "Staten Island" : /^104/.test(postcode) ? "Bronx" : /^112/.test(postcode) ? "Brooklyn" : /^11/.test(postcode) ? "Queens" : undefined);
const FIRST: Record<string, string> = { Manhattan: "1", Bronx: "2", Brooklyn: "3", Queens: "4", "Staten Island": "5" };
const title = (name: string) => (name === name.toUpperCase() ? name.toLowerCase().replace(/(^|[\s-])\p{L}/gu, letter => letter.toUpperCase()) : name).trim();
const rows = (table: string) => [...table.matchAll(/<td>(.*?)<\/td>/g)].map(([, cell]) => cell.replace(/<[^>]*>/g, "").trim()).filter(Boolean);
const dollars = (text: string) => [...text.matchAll(/\$([\d,]+(?:\.\d+)?)/g)].map(([, number]) => Math.round(+number.replaceAll(",", "")));

/** "2 people" next to "$40,355.00-$54,280.00", one row for each size of household. */
export function incomeOf(people: string, income: string): Access["income"] {
  const sizes = rows(people), bands = rows(income); if (sizes.length !== bands.length) return;
  const list = sizes.map((size, i) => { const [least, most] = dollars(bands[i]); return { people: Number.parseInt(size, 10), least, most, per: "year" as const }; });
  return list.length && list.every(row => row.people > 0 && row.least !== undefined && row.most !== undefined && row.most >= row.least) ? list : undefined;
}

export async function newyork(source: Source, before: Home[]): Promise<Listed[]> {
  const today = dayIn(ZONE);
  const lotteries = await source.json<Lottery[]>("lotteries.json", `${DATA}?$where=${encodeURIComponent(`lottery_end_date >= '${today}'`)}&$limit=200`), homes: Listed[] = [];
  for (const x of lotteries) {
    if (x.development_type !== "Rental" || x.lottery_status !== "Active" || !x.latitude || !x.longitude) continue;
    // In most programmes the lottery is for about three in ten homes of a building, so the building is larger than its lottery.
    const units = Math.ceil(+(x.unit_count ?? 1) / .3), expiresAt = endOfDay(x.lottery_end_date.slice(0, 10), ZONE), known = before.filter(home => home.id.startsWith(`nyc-${x.lottery_id}-`));
    if (known.length) { homes.push(...known.map(({ place: _, plan: __, market: ___, checkedAt: ____, travel: _____, ...home }) => ({ ...home, units, expiresAt, access: { ...home.access, applyBy: x.lottery_end_date.slice(0, 10) } }))); continue; }
    const bands = await source.json<Band[]>(`rents-${x.lottery_id}.json`, RENTS + x.lottery_id), borough = boroughOf(x), board = x.community_board ?? "";
    // The open data sometimes gives a district of another borough. The borough itself is right.
    const district = borough && board[0] === FIRST[borough] ? DISTRICTS[board[0]][+board.slice(1)] : undefined;
    for (const band of bands) for (const unit of band.unitTypes) {
      const percent = Number.parseInt(band.ami, 10), rooms = /studio/i.test(unit.unitSize) ? 0 : Number.parseInt(unit.unitSize, 10), [price] = dollars(unit.monthlyRent ?? "");
      if (!price || Number.isNaN(rooms) || Number.isNaN(percent) || unit.unitsAvailable === "0") continue; // a rent that depends on one's income is not a price
      homes.push({
        id: `nyc-${x.lottery_id}-${rooms}br-${percent}`, title: title(x.lottery_name), area: district || borough || "New York", city: borough ?? "New York", tenure: "rent", price, includes: [],
        units, rooms, size: null, floor: null, floors: null, year: null, features: {},
        access: facts({ kind: "lottery" as const, only: ["income" as const], income: incomeOf(unit.householdSize, unit.annualHouseholdIncome), applyBy: x.lottery_end_date.slice(0, 10) }),
        at: point(+x.latitude, +x.longitude), url: `https://housingconnect.nyc.gov/PublicWeb/details/${x.lottery_id}`,
        ...(x.lottery_start_date ? { listedAt: x.lottery_start_date.slice(0, 10) } : {}), expiresAt,
      });
    }
  }
  return homes;
}
