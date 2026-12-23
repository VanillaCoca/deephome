/**
 * The second way to the same map features, for a handful of new addresses on a day when Overture Maps does not answer:
 * OpenStreetMap through Overpass, five addresses at a time with a pause. Writes the files overture.py would have written.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { LatLon } from "../../src/engine/types";

const SERVERS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
type Spot = { lat: number; lon: number };
interface Element { type: "node" | "way" | "relation"; id: number; tags?: Record<string, string>; lat?: number; lon?: number; center?: Spot; geometry?: Spot[]; members?: { type: string; role: string; geometry?: Spot[] }[] }

const query = (points: LatLon[]) => `[out:json][timeout:90];(${points.map(([lat, lon]) => {
  const near = (metres: number) => `(around:${metres},${lat},${lon})`;
  return `wr${near(180)}[building];way${near(900)}[highway~"^(motorway|trunk|primary|secondary|tertiary|residential|living_street|unclassified|pedestrian)$"];way${near(900)}[railway~"^(rail|subway|light_rail|tram|narrow_gauge)$"];`
    + `nwr${near(2500)}[shop=supermarket];nwr${near(2500)}[leisure=fitness_centre];wr${near(2000)}[amenity=school];wr${near(2000)}[leisure~"^(park|nature_reserve|garden)$"][name];wr${near(180)}[landuse~"^(grass|forest|meadow|recreation_ground)$"];wr${near(180)}[natural=wood];wr${near(1500)}[natural=water];`;
}).join("")});out geom;`;

async function ask(points: LatLon[]): Promise<Element[]> {
  let last = "";
  for (const server of SERVERS) {
    try {
      const answer = await fetch(server, { method: "POST", body: new URLSearchParams({ data: query(points) }), headers: { "user-agent": "DeepHome-market-data/1.0" }, signal: AbortSignal.timeout(120000) });
      if (answer.ok) { const { elements, remark } = await answer.json(); if (!remark) return elements; last = remark; } else last = `${server} answered ${answer.status}`;
    } catch (error) { last = String(error); }
    await new Promise(done => setTimeout(done, 5000));
  }
  throw new Error(`Overpass: ${last}`);
}
const line = (spots: Spot[]) => spots.map(({ lat, lon }) => [lon, lat]);
/** Joins the pieces of an outline end to end. Pieces that never close are left out. */
function rings(pieces: number[][][]) {
  const closed: number[][][] = [], rest = pieces.map(piece => [...piece]), same = (a: number[], b: number[]) => a[0] === b[0] && a[1] === b[1];
  while (rest.length) {
    let ring = rest.pop()!;
    for (let next = 0; !same(ring[0], ring[ring.length - 1]) && next >= 0;) {
      const end = ring[ring.length - 1]; next = rest.findIndex(piece => same(piece[0], end) || same(piece[piece.length - 1], end));
      if (next >= 0) { const [piece] = rest.splice(next, 1); ring = [...ring, ...(same(piece[0], end) ? piece : piece.reverse()).slice(1)]; }
    }
    if (ring.length > 3 && same(ring[0], ring[ring.length - 1])) closed.push(ring);
  }
  return closed;
}
function shape(element: Element): { type: string; at: unknown } | undefined {
  if (element.type === "way" && element.geometry) return { type: "Polygon", at: rings([line(element.geometry)]) };
  const parts = (role: string) => rings((element.members ?? []).filter(member => member.type === "way" && (member.role || "outer") === role && member.geometry).map(member => line(member.geometry!)));
  const outer = parts("outer"), inner = parts("inner"); if (!outer.length) return;
  return outer.length === 1 ? { type: "Polygon", at: [outer[0], ...inner] } : { type: "MultiPolygon", at: outer.map(ring => [ring]) };
}
const metres = (value?: string) => { const found = Number.parseFloat(value ?? ""); return Number.isFinite(found) ? found : undefined; };

export async function overpass(points: LatLon[], folder: string) {
  const files: Record<string, string[]> = { building: [], building_part: [], segment: [], place: [], land_use: [], land: [], water: [] }, seen = new Set<string>();
  for (let i = 0; i < points.length; i += 5) {
    if (i) await new Promise(done => setTimeout(done, 10000));
    for (const element of await ask(points.slice(i, i + 5))) {
      const { tags = {} } = element, id = element.type + element.id, name = tags.name; if (seen.has(id)) continue; seen.add(id);
      const put = (theme: string, extra: object) => files[theme].push(JSON.stringify({ id, name, ...extra }));
      if (tags.highway || tags.railway) {
        const kind = { rail: "standard_gauge" }[tags.railway] ?? tags.railway, hidden = tags.tunnel === "yes" || tags.covered === "yes";
        put("segment", { subtype: tags.railway ? "rail" : "road", class: tags.railway ? kind : tags.highway, ...(hidden ? { flags: [{ values: ["is_tunnel"] }] } : {}), type: "LineString", at: line(element.geometry ?? []) }); continue;
      }
      if (tags.shop || tags.leisure === "fitness_centre") { const spot = element.type === "node" ? element as Spot : element.geometry?.[0]; if (spot) put("place", { category: tags.shop ? "supermarket" : "gym", confidence: 1, type: "Point", at: [spot.lon, spot.lat] }); continue; }
      const area = shape(element); if (!area || !(area.at as unknown[]).length) continue;
      if (tags.building) put("building", { height: metres(tags.height), floors: metres(tags["building:levels"]), ...area });
      else if (tags.natural === "water") put("water", { subtype: tags.water ?? "water", ...area });
      else if (tags.natural === "wood") put("land", { subtype: "forest", ...area });
      else put("land_use", { class: tags.amenity ?? tags.leisure ?? tags.landuse, ...area });
    }
  }
  if (!files.building.length || !files.segment.length) throw new Error("Overpass returned no buildings or no streets");
  for (const [theme, lines] of Object.entries(files)) writeFileSync(join(folder, `${theme}.jsonl`), lines.map(entry => entry + "\n").join(""));
}
