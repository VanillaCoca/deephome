/**
 * Door to door minutes by public transport, from published timetables. For each stop it answers one question: "I have to
 * be there at eight, when do I have to be at this stop?" for every ten minutes between 8:00 and 9:00 on an ordinary
 * Tuesday, and keeps the median. Waiting for a rare bus is therefore part of the time.
 *
 *     npx tsx scripts/markets/travel.ts stockholm <folder for downloads>
 *
 * Writes scripts/markets/travel/<market>.json.gz. Run it when timetables change (June and December in most places). The daily
 * job only reads the result.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync, inflateRawSync } from "node:zlib";
import { pathToFileURL } from "node:url";
import type { LatLon, Measures } from "../../src/engine/types";
import { MARKETS } from "./markets";
import { metresBetween } from "./space";

export type Mode = NonNullable<Measures["transit"]>["mode"];
export interface Timetable {
  day: string; feeds: { name: string; url: string; licence: string }[];
  /** Column 0 is the centre, then market.places in order. */
  to: { name: string; at: LatLon }[];
  stops: [name: string, mode: Mode, lat: number, lon: number][];
  /** stops x to, one byte each, base64. 255 is further than four hours or no service. */
  minutes: string;
}
export const WALK = { pace: 70, detour: 1.25, furthest: 2000 }; // metres a minute, street distance over straight line
/** Minutes between a platform and the street in a station: stairs, gates, the right exit. Set by calibrate.ts. */
const PLATFORM = 3;
export const onFoot = (metres: number) => metres * WALK.detour / WALK.pace;

/** The files inside a zip archive, read through its central directory. */
export function unzip(data: Buffer, wanted: string[]) {
  let end = data.length - 22; while (data.readUInt32LE(end) !== 0x06054b50) end--;
  const files = new Map<string, Buffer>(); let at = data.readUInt32LE(end + 16);
  for (let i = data.readUInt16LE(end + 10); i > 0; i--) {
    const method = data.readUInt16LE(at + 10), size = data.readUInt32LE(at + 20), name = data.readUInt16LE(at + 28), extra = data.readUInt16LE(at + 30), comment = data.readUInt16LE(at + 32), local = data.readUInt32LE(at + 42);
    const title = data.toString("utf8", at + 46, at + 46 + name).split("/").pop()!;
    if (wanted.includes(title)) {
      const from = local + 30 + data.readUInt16LE(local + 26) + data.readUInt16LE(local + 28), body = data.subarray(from, from + size);
      files.set(title, method ? inflateRawSync(body) : body);
    }
    at += 46 + name + extra + comment;
  }
  return files;
}
function cells(line: string) {
  if (!line.includes('"')) return line.split(",");
  return [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map(m => m[1].startsWith('"') ? m[1].slice(1, -1).replaceAll('""', '"') : m[1]);
}
/** Rows of a CSV file one at a time, because a timetable can be hundreds of megabytes. */
export function* table(file: Buffer | undefined, columns: string[]) {
  if (!file) return;
  let from = 0, places: number[] | undefined;
  while (from < file.length) {
    let to = file.indexOf(10, from); if (to < 0) to = file.length;
    const line = file.toString("utf8", from, to).replace(/\r$/, ""); from = to + 1;
    if (!line) continue;
    const row = cells(line);
    if (!places) { const header = row.map(c => c.replace(/^\uFEFF/, "").trim()); places = columns.map(c => header.indexOf(c)); continue; }
    yield places.map(p => p < 0 ? "" : (row[p] ?? "").trim());
  }
}
const seconds = (time: string) => { const [h, m, s] = time.split(":"); return +h * 3600 + +m * 60 + +(s ?? 0); };
export function modeOf(type: number): Mode {
  if (type === 1 || type >= 400 && type < 700) return "metro";
  if (type === 2 || type >= 100 && type < 200) return "rail";
  if (type === 0 || type === 5 || type === 7 || type >= 900 && type < 1000) return "tram";
  if (type === 4 || type >= 1000 && type < 1100 || type === 1200) return "ferry";
  return "bus";
}
const WANTED = ["stops.txt", "routes.txt", "trips.txt", "stop_times.txt", "calendar.txt", "calendar_dates.txt", "frequencies.txt"];
const EARLIEST = 4.5 * 3600, DEADLINES = [0, 10, 20, 30, 40, 50, 60].map(m => 8 * 3600 + m * 60);

export interface Network {
  stops: { name: string; at: LatLon; area: string }[];
  /** Rides between two neighbouring stops of a trip, latest departure first. */
  rides: { from: Int32Array; to: Int32Array; leave: Int32Array; arrive: Int32Array; trip: Int32Array; mode: Uint8Array };
  trips: number;
}
const MODES: Mode[] = ["metro", "rail", "tram", "bus", "ferry"];

export function network(zips: Buffer[], day: string): Network {
  const stops: Network["stops"] = [], rides: number[][] = []; let trips = 0;
  const weekday = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][new Date(`${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6)}T12:00:00Z`).getUTCDay()];
  zips.forEach((zip, feed) => {
    const files = unzip(zip, WANTED), index = new Map<string, number>(), runs = new Set<string>(), modes = new Map<string, number>(), trip = new Map<string, [number, number]>();
    for (const [id, name, lat, lon, parent] of table(files.get("stops.txt"), ["stop_id", "stop_name", "stop_lat", "stop_lon", "parent_station"]))
      if (lat && lon) { index.set(id, stops.length); stops.push({ name, at: [+lat, +lon], area: `${feed}:${parent || id}` }); }
    for (const [id, on, start, stop] of table(files.get("calendar.txt"), ["service_id", weekday, "start_date", "end_date"])) if (on === "1" && start <= day && stop >= day) runs.add(id);
    for (const [id, date, kind] of table(files.get("calendar_dates.txt"), ["service_id", "date", "exception_type"])) if (date === day) { if (kind === "1") runs.add(id); else runs.delete(id); }
    for (const [id, type] of table(files.get("routes.txt"), ["route_id", "route_type"])) modes.set(id, MODES.indexOf(modeOf(+type)));
    for (const [route, service, id] of table(files.get("trips.txt"), ["route_id", "service_id", "trip_id"])) if (runs.has(service)) trip.set(id, [trips++, modes.get(route) ?? 3]);
    const repeated = new Map<string, [number, number, number][]>();
    for (const [id, start, stop, every] of table(files.get("frequencies.txt"), ["trip_id", "start_time", "end_time", "headway_secs"])) if (trip.has(id)) { if (!repeated.has(id)) repeated.set(id, []); repeated.get(id)!.push([seconds(start), seconds(stop), +every]); }
    let last = "", calls: [stop: number, arrive: number, leave: number, order: number, board: boolean, alight: boolean][] = [];
    const flush = () => {
      const known = trip.get(last); if (!known || calls.length < 2) return;
      calls.sort((a, b) => a[3] - b[3]);
      // Stops without a time lie between two that have one.
      for (let i = 0; i < calls.length; i++) if (Number.isNaN(calls[i][1])) { let j = i; while (Number.isNaN(calls[j][1])) j++; const [a, b] = [calls[i - 1][2], calls[j][1]]; for (let k = i; k < j; k++) calls[k][1] = calls[k][2] = Math.round(a + (b - a) * (k - i + 1) / (j - i + 1)); }
      const add = (number: number, shift: number) => { for (let i = 1; i < calls.length; i++) { const [a, b] = [calls[i - 1], calls[i]], leave = a[2] + shift, arrive = b[1] + shift; if (leave >= EARLIEST && arrive <= 9 * 3600) rides.push([a[0], b[0], leave, arrive, number, known[1] | (a[4] ? 0 : 8) | (b[5] ? 0 : 16)]); } };
      const every = repeated.get(last);
      if (!every) add(known[0], 0);
      else for (const [from, to, gap] of every) for (let t = from; t < to && t < 9 * 3600; t += gap) add(trips++, t - calls[0][2]);
    };
    for (const [id, arrive, leave, stop, order, pickup, drop] of table(files.get("stop_times.txt"), ["trip_id", "arrival_time", "departure_time", "stop_id", "stop_sequence", "pickup_type", "drop_off_type"])) {
      if (id !== last) { flush(); calls = []; last = id; }
      const at = index.get(stop); if (at === undefined || !trip.has(id)) continue;
      const a = arrive.trim() || leave.trim(), l = leave.trim() || a;
      calls.push([at, a ? seconds(a) : NaN, l ? seconds(l) : NaN, +order, pickup !== "1", drop !== "1"]);
    }
    flush();
  });
  rides.sort((a, b) => b[2] - a[2] || b[3] - a[3]);
  const column = (i: number) => Int32Array.from(rides, r => r[i]);
  return { stops, trips, rides: { from: column(0), to: column(1), leave: column(2), arrive: column(3), trip: column(4), mode: Uint8Array.from(rides, r => r[5]) } };
}

/** Stops near each stop, with the seconds it takes to change between them. */
function changes(net: Network, reach = 400) {
  const cell = (at: LatLon) => [Math.floor(at[0] / .005), Math.floor(at[1] / .01)], grid = new Map<string, number[]>();
  net.stops.forEach((stop, i) => { const key = cell(stop.at).join(); if (!grid.has(key)) grid.set(key, []); grid.get(key)!.push(i); });
  return net.stops.map((stop, i) => {
    const [a, b] = cell(stop.at), near: [number, number][] = [];
    for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) for (const j of grid.get([a + da, b + db].join()) ?? []) {
      if (i === j) continue;
      const metres = metresBetween(stop.at, net.stops[j].at), same = net.stops[j].area === stop.area;
      if (metres <= reach || same) near.push([j, Math.round(onFoot(metres) * 60) + (same ? 90 : 120)]);
    }
    return near;
  });
}

/** For one place: the latest second one can be ready to board at each stop, for each deadline, and the mode boarded. */
export function timesTo(net: Network, near: ReturnType<typeof changes>, place: LatLon) {
  const count = net.stops.length, { from, to, leave, arrive, trip, mode } = net.rides;
  const results = DEADLINES.map(() => new Int32Array(count).fill(-1)), boarded = new Uint8Array(count).fill(3);
  const entrances = net.stops.map((stop, i) => [i, metresBetween(stop.at, place)] as const).filter(([, metres]) => metres < 1500);
  DEADLINES.forEach((deadline, d) => {
    const ready = new Int32Array(count).fill(-1), boardable = results[d], riding = new Uint8Array(net.trips);
    for (const [i, metres] of entrances) ready[i] = deadline - Math.round(onFoot(metres) * 60) - PLATFORM * 60
    for (let r = 0; r < from.length; r++) {
      if (arrive[r] > deadline) continue;
      if (!riding[trip[r]]) { if (mode[r] & 16 || ready[to[r]] < arrive[r]) continue; riding[trip[r]] = 1; }
      if (mode[r] & 8) continue;
      const stop = from[r], at = leave[r];
      if (at <= boardable[stop]) continue;
      boardable[stop] = at; boarded[stop] = mode[r] & 7;
      if (at - 60 > ready[stop]) ready[stop] = at - 60;
      for (const [other, takes] of near[stop]) if (at - takes > ready[other]) ready[other] = at - takes;
    }
  });
  return { results, boarded };
}
const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1];

export function travel(net: Network, to: Timetable["to"]) {
  const near = changes(net), areas = new Map<string, number[]>();
  net.stops.forEach((stop, i) => { if (!areas.has(stop.area)) areas.set(stop.area, []); areas.get(stop.area)!.push(i); });
  const columns = to.map(place => timesTo(net, near, place.at)), stops: Timetable["stops"] = [], rows: number[][] = [];
  for (const members of areas.values()) {
    const row = columns.map(({ results }) => {
      const minutes = results.map((times, d) => { const latest = Math.max(...members.map(i => times[i])); return latest < 0 ? 999 : (DEADLINES[d] - latest) / 60 + 1; });
      return Math.min(255, Math.round(median(minutes)));
    });
    if (row.every(m => m === 255)) continue;
    const served = members.filter(i => columns[0].results.some(times => times[i] >= 0)), at = served.length ? served : members;
    const best = [...at].sort((a, b) => columns[0].boarded[a] - columns[0].boarded[b])[0];
    const main = at.filter(i => columns[0].boarded[i] === columns[0].boarded[best]);
    const mean = (axis: 0 | 1) => +(main.reduce((sum, i) => sum + net.stops[i].at[axis], 0) / main.length).toFixed(5);
    stops.push([net.stops[best].name, MODES[columns[0].boarded[best]], mean(0), mean(1)]); rows.push(row);
  }
  return { stops, minutes: Buffer.from(Uint8Array.from(rows.flat())).toString("base64") };
}

const tableOf = (id: string) => `scripts/markets/travel/${id}.json.gz`;
/** The table of a market, or nothing where no open timetable is used. */
export const timetableOf = (id: string): Timetable | undefined => existsSync(tableOf(id)) ? JSON.parse(gunzipSync(readFileSync(tableOf(id))).toString("utf8")) : undefined;

/** The best way to each place from a home: walk to a stop and ride, or walk all the way. */
export function journeys(table: Timetable, at: LatLon) {
  const bytes = Buffer.from(table.minutes, "base64"), width = table.to.length;
  const near = table.stops.map(([, , lat, lon], i) => [i, metresBetween(at, [lat, lon])] as const).filter(([, metres]) => metres <= WALK.furthest);
  return table.to.map((place, column) => {
    const direct = metresBetween(at, place.at); let best = { minutes: direct < 4000 ? onFoot(direct) : Infinity, stop: -1, metres: 0 };
    for (const [i, metres] of near) { const ride = bytes[i * width + column]; if (ride === 255) continue; const minutes = ride + onFoot(metres) + (["metro", "rail"].includes(table.stops[i][1]) ? PLATFORM : 0); if (minutes < best.minutes) best = { minutes, stop: i, metres }; }
    return { ...best, minutes: Math.round(best.minutes) };
  });
}

async function main([id, folder]: string[]) {
  const market = MARKETS[id], feeds = market?.feeds; if (!feeds?.length || !folder) throw new Error("Usage: travel.ts <market with feeds> <folder for downloads>");
  mkdirSync(folder, { recursive: true });
  const zips: Buffer[] = [];
  for (const [i, feed] of feeds.entries()) {
    const file = `${folder}/${id}-${i}.zip`;
    if (!existsSync(file)) { const answer = await fetch(feed.url); if (!answer.ok) throw new Error(`${feed.url}: ${answer.status}`); writeFileSync(file, Buffer.from(await answer.arrayBuffer())); }
    zips.push(readFileSync(file));
  }
  const day = market.timetableDay!, net = network(zips, day);
  console.log(net.stops.length, "stops,", net.rides.from.length, "rides on", day);
  const to = [market.centre, ...market.places].map(({ name, at }) => ({ name, at }));
  const result: Timetable = { day, feeds, to, ...travel(net, to) };
  mkdirSync("scripts/markets/travel", { recursive: true });
  writeFileSync(tableOf(id), gzipSync(JSON.stringify(result), { level: 9 }));
  console.log(result.stops.length, "useful stops to", to.length, "places");
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main(process.argv.slice(2)).catch(error => { console.error(error); process.exitCode = 1; });
