/**
 * Compares the travel times with SL's own journey planner (open, no key, transport data CC BY 4.0 or CC0 by Trafiklab).
 * By hand only, about forty requests, one a second:
 *
 *     npx tsx scripts/markets/calibrate.ts stockholm 12
 */
import { readFileSync } from "node:fs";
import type { Home } from "../../src/engine/types";
import { Source } from "./sources/adapter";
import { MARKETS } from "./markets";
import { journeys, timetableOf } from "./travel";

async function main([id = "stockholm", many = "12"]: string[]) {
  const market = MARKETS[id], day = market.timetableDay!, table = timetableOf(id)!;
  const homes: Home[] = JSON.parse(readFileSync(`public/markets/${id}.json`, "utf8")).homes, one = [...new Map(homes.filter(h => h.at).map(h => [h.at!.join(), h])).values()];
  const planner = new Source(), point = ([lat, lon]: number[]) => encodeURIComponent(`${lon}:${lat}:WGS84[dd.ddddd]`), errors: number[] = [];
  for (let i = 0; i < +many; i++) {
    const home = one[Math.floor((i + .5) * one.length / +many)], trips: { leave: number; arrive: number; how: string }[] = [];
    for (const at of ["0820", "0840", "0900"]) {
      const answer = await planner.json<any>("", `https://journeyplanner.integration.sl.se/v2/trips?type_origin=coord&name_origin=${point(home.at!)}&type_destination=coord&name_destination=${point(market.centre.at)}&calc_number_of_trips=3&itd_date=${day}&itd_time=${at}&itd_trip_date_time_dep_arr=arr`);
      for (const journey of answer.journeys ?? []) {
        const legs = journey.legs, clock = (time: string) => { const [h, m] = new Date(time).toLocaleTimeString("sv-SE", { timeZone: market.timeZone }).split(":"); return +h * 60 + +m; };
        const leave = clock(legs[0].origin.departureTimePlanned);
        trips.push({ leave, arrive: leave + journey.tripDuration / 60, how: legs.map((leg: any) => leg.transportation?.disassembledName ?? leg.transportation?.product?.name ?? "walk").join(">") });
      }
    }
    const waits = [480, 490, 500, 510, 520, 530, 540].map(t => Math.min(...trips.filter(trip => trip.arrive <= t + .5).map(trip => t - trip.leave))).filter(Number.isFinite).sort((a, b) => a - b);
    const theirs = Math.round(waits[waits.length >> 1]), best = Math.min(...trips.map(trip => trip.arrive - trip.leave)), [ours] = journeys(table, home.at!);
    errors.push(ours.minutes - theirs);
    console.log(`${home.title}, ${home.city}: ours ${ours.minutes}, planner ${theirs} (fastest single trip ${Math.round(best)}) via ${table.stops[ours.stop]?.[0]} | ${trips[0]?.how}`);
  }
  const size = errors.map(Math.abs).sort((a, b) => a - b);
  console.log(`mean error ${(errors.reduce((a, b) => a + b, 0) / errors.length).toFixed(1)}, mean size ${(size.reduce((a, b) => a + b, 0) / size.length).toFixed(1)}, median size ${size[size.length >> 1]}, worst ${size[size.length - 1]} minutes over ${size.length} homes`);
}
main(process.argv.slice(2)).catch(error => { console.error(error); process.exitCode = 1; });
