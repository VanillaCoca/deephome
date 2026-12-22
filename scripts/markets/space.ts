/** Plane geometry around one point. Lengths are metres, or decimetres where a Plan is concerned. No dependencies. */
import type { LatLon } from "../../src/engine/types";
import type { Point } from "../../src/sun";

const rad = Math.PI / 180;
/** Metres in one degree of latitude and of longitude here (WGS 84). */
export const degree = (lat: number): [north: number, east: number] => [
  111132.95 - 559.85 * Math.cos(2 * lat * rad) + 1.17 * Math.cos(4 * lat * rad),
  111412.88 * Math.cos(lat * rad) - 93.5 * Math.cos(3 * lat * rad) + .12 * Math.cos(5 * lat * rad)];
export function metresBetween(a: LatLon, b: LatLon) {
  const [north, east] = degree((a[0] + b[0]) / 2);
  return Math.hypot((a[0] - b[0]) * north, (a[1] - b[1]) * east);
}
/** Longitude and latitude pairs, as GeoJSON has them, to metres east and north of a centre. */
export function around(centre: LatLon) {
  const [north, east] = degree(centre[0]);
  return ([lon, lat]: number[]): Point => [(lon - centre[1]) * east, (lat - centre[0]) * north];
}
export const areaOf = (ring: Point[]) => ring.reduce((sum, [x, y], i) => { const [u, v] = ring[(i + 1) % ring.length]; return sum + x * v - u * y; }, 0) / 2;

export function nearestOn([ax, ay]: Point, [bx, by]: Point, [x, y]: Point = [0, 0]): Point {
  const [dx, dy] = [bx - ax, by - ay], length = dx * dx + dy * dy, k = length ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length)) : 0;
  return [ax + dx * k, ay + dy * k];
}
/** The point of a line that is nearest to another point. */
export function nearestOf(line: Point[], from: Point = [0, 0], closed = false): { at: Point; metres: number } {
  let best = { at: line[0], metres: Math.hypot(line[0][0] - from[0], line[0][1] - from[1]) };
  for (let i = closed ? 0 : 1; i < line.length; i++) {
    const at = nearestOn(line[(i || line.length) - 1], line[i], from), metres = Math.hypot(at[0] - from[0], at[1] - from[1]);
    if (metres < best.metres) best = { at, metres };
  }
  return best;
}
export function inside(ring: Point[], [x, y]: Point = [0, 0]) {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[j];
    if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) odd = !odd;
  }
  return odd;
}
/** Whether two stretches cross. */
export function crosses(a: Point, b: Point, c: Point, d: Point) {
  const side = (p: Point, q: Point, r: Point) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return side(a, b, c) > 0 !== side(a, b, d) > 0 && side(c, d, a) > 0 !== side(c, d, b) > 0;
}

/** The part of a ring inside a square of this half width (Sutherland and Hodgman). */
export function clipRing(ring: Point[], half: number): Point[] {
  for (const [axis, sign] of [[0, 1], [0, -1], [1, 1], [1, -1]] as const) {
    const kept: Point[] = [], within = (p: Point) => p[axis] * sign <= half;
    ring.forEach((point, i) => {
      const before = ring[(i || ring.length) - 1];
      if (within(point) !== within(before)) { const k = (half * sign - before[axis]) / (point[axis] - before[axis]); kept.push([before[0] + (point[0] - before[0]) * k, before[1] + (point[1] - before[1]) * k]); }
      if (within(point)) kept.push(point);
    });
    ring = kept; if (ring.length < 3) return [];
  }
  return ring;
}
/** The parts of a line inside the square. */
export function clipLine(line: Point[], half: number): Point[][] {
  const parts: Point[][] = []; let part: Point[] = [];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]; let [from, to] = [0, 1];
    for (const axis of [0, 1] as const) {
      const d = b[axis] - a[axis];
      if (!d) { if (Math.abs(a[axis]) > half) to = -1; continue; }
      const [p, q] = [(-half - a[axis]) / d, (half - a[axis]) / d]; from = Math.max(from, Math.min(p, q)); to = Math.min(to, Math.max(p, q));
    }
    if (from >= to) { if (part.length) parts.push(part); part = []; continue; }
    const point = (k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    if (!part.length) part.push(point(from));
    part.push(point(to));
    if (to < 1) { parts.push(part); part = []; }
  }
  if (part.length) parts.push(part);
  return parts;
}
/** Fewer points, none further than the tolerance from where the line was (Douglas and Peucker). */
export function simplify(line: Point[], tolerance: number): Point[] {
  if (line.length < 3) return line;
  const [a, b] = [line[0], line[line.length - 1]]; let furthest = 0, at = 0;
  for (let i = 1; i < line.length - 1; i++) { const [x, y] = nearestOn(a, b, line[i]), off = Math.hypot(x - line[i][0], y - line[i][1]); if (off > furthest) { furthest = off; at = i; } }
  return furthest <= tolerance ? [a, b] : [...simplify(line.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(line.slice(at), tolerance)];
}
export function simplifyRing(ring: Point[], tolerance: number): Point[] {
  if (ring.length < 5) return ring;
  // Cut at the two corners furthest apart, so no real corner is lost at the seam.
  const far = (from: Point) => ring.reduce((best, p, i) => Math.hypot(p[0] - from[0], p[1] - from[1]) > Math.hypot(ring[best][0] - from[0], ring[best][1] - from[1]) ? i : best, 0);
  const a = far(ring[0]), b = far(ring[a]), [first, second] = a < b ? [a, b] : [b, a];
  const kept = [...simplify(ring.slice(first, second + 1), tolerance).slice(0, -1), ...simplify([...ring.slice(second), ...ring.slice(0, first + 1)], tolerance).slice(0, -1)];
  return kept.length < 3 ? ring : kept;
}
/** One outline for a building with courtyards: a slit joins each courtyard to the outside, so its walls count as walls. */
export function withCourtyards(outer: Point[], courtyards: Point[][]): Point[] {
  let outline = areaOf(outer) < 0 ? [...outer].reverse() : outer;
  for (const yard of courtyards) {
    const hole = areaOf(yard) > 0 ? [...yard].reverse() : yard; let best = [0, 0, Infinity];
    outline.forEach((p, i) => hole.forEach((q, j) => { const off = Math.hypot(p[0] - q[0], p[1] - q[1]); if (off < best[2]) best = [i, j, off]; }));
    const [i, j] = best;
    outline = [...outline.slice(0, i + 1), ...hole.slice(j), ...hole.slice(0, j + 1), ...outline.slice(i)];
  }
  return outline;
}
