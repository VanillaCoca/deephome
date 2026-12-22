/** What things cost in one market today: a small linear fit on the ordinary rents, quiet when it is not sure. */
import { meanSun, minutesTo, sizeLabel } from "./knowledge";
import type { Home, Market, PriceOf } from "./types";

const median = (values: number[]) => { const v = [...values].sort((a, b) => a - b), n = v.length; return n ? n % 2 ? v[n >> 1] : (v[n / 2 - 1] + v[n / 2]) / 2 : 0; };
function invert(matrix: number[][]) {
  const n = matrix.length, m = matrix.map((row, i) => [...row, ...row.map((_, j) => i === j ? 1 : 0)]);
  for (let i = 0; i < n; i++) {
    let pivot = i; for (let r = i + 1; r < n; r++) if (Math.abs(m[r][i]) > Math.abs(m[pivot][i])) pivot = r;
    if (Math.abs(m[pivot][i]) < 1e-9) return undefined;
    [m[i], m[pivot]] = [m[pivot], m[i]];
    const d = m[i][i]; for (let c = i; c < 2 * n; c++) m[i][c] /= d;
    for (let r = 0; r < n; r++) if (r !== i && m[r][i]) { const f = m[r][i]; for (let c = i; c < 2 * n; c++) m[r][c] -= f * m[i][c]; }
  }
  return m.map(row => row.slice(n));
}

interface Term { what: string; per: number; of(home: Home): number | undefined; yesNo?: boolean; quiet?: boolean; flip?: boolean }
export interface Prices { prices: PriceOf[]; against(home: Home): number | undefined; fit?: { homes: number; buildings: number; explained: number } }
const LEAST = 40, GROUPS = 8, Z = 1.75; // homes, buildings on each side, and about nine in ten sure

const terms = (market: Market, dated: boolean): Term[] => [
  { what: `${sizeLabel(market.sizeUnit === "sqft" ? 9.2903 : 10, market)} more`, per: market.sizeUnit === "sqft" ? 9.2903 : 10, of: h => h.size ?? undefined },
  // Every extra square metre costs less than the one before it.
  { what: "", per: 1, quiet: true, of: h => h.size == null ? undefined : Math.max(0, h.size - 45) },
  { what: `10 minutes closer to ${market.centre.name}`, per: 10, flip: true, of: h => minutesTo(h, undefined, market) },
  { what: "A balcony", per: 1, yesNo: true, of: h => h.features.balcony ? 1 : 0 },
  { what: "A new building", per: 1, yesNo: true, of: h => h.features.newBuild ? 1 : 0 },
  // Lifts come with younger buildings. Without the year the fit would charge the lift for the building's age.
  { what: "A lift", per: 1, yesNo: true, quiet: !dated, of: h => h.features.lift ? 1 : 0 },
  { what: "", per: 1, quiet: true, of: h => h.year == null ? undefined : Math.max(1900, h.year) / 10 },
  { what: "One floor higher", per: 1, of: h => h.floor == null ? undefined : Math.min(10, Math.max(0, h.floor)) },
  { what: "One more hour of sun in March", per: 1, of: h => meanSun(h) },
  { what: "A calm street instead of a loud one", per: .5, flip: true, of: h => h.place.noise?.level },
];

export function pricesOf(homes: Home[], market: Market): Prices {
  const ordinary = homes.filter(h => h.tenure === "rent" && h.price && h.size && h.access.only.length === 0), none: Prices = { prices: [], against: () => undefined };
  if (ordinary.length < LEAST) return none;
  // Homes in one building share their price, so a building counts once when we judge how sure we are.
  const buildings = new Map<string, number>(), building = ordinary.map(h => { const key = h.at ? h.at.map(x => x.toFixed(4)).join() : h.area + h.title.replace(/\d.*$/, ""); if (!buildings.has(key)) buildings.set(key, buildings.size); return buildings.get(key)!; });
  if (buildings.size < GROUPS * 2) return none;
  const groups = (test: (i: number) => boolean) => new Set(building.filter((_, i) => test(i))).size;
  const used = terms(market, ordinary.filter(h => h.year != null).length > ordinary.length * .7).flatMap(term => {
    const raw = ordinary.map(term.of), values = raw.filter(v => v != null) as number[];
    if (values.length < ordinary.length * .7) return [];
    const middle = median(values), column = raw.map(v => (v ?? middle) / term.per), low = Math.min(...column), high = Math.max(...column);
    if (high - low < 1e-6 || (term.yesNo && (groups(i => column[i] > 0) < GROUPS || groups(i => !column[i]) < GROUPS))) return [];
    return [{ term, middle, column }];
  });
  const y = ordinary.map(h => h.price! + (h.fees ?? 0)), k = used.length + 1, x = new Float64Array(y.length * k);
  for (let i = 0; i < y.length; i++) { x[i * k] = 1; for (let a = 1; a < k; a++) x[i * k + a] = used[a - 1].column[i]; }
  const n = y.length, weights = new Float64Array(n).fill(1), left = new Float64Array(n), size = new Float64Array(n); let beta: number[] = [], inverse: number[][] | undefined;
  for (let round = 0; round < 8; round++) {
    const gram = Array.from({ length: k }, () => new Array<number>(k).fill(0)), right = new Array<number>(k).fill(0);
    for (let i = 0; i < n; i++) { const at = i * k; for (let a = 0; a < k; a++) { const wa = weights[i] * x[at + a]; if (!wa) continue; right[a] += wa * y[i]; const line = gram[a]; for (let b = a; b < k; b++) line[b] += wa * x[at + b]; } }
    for (let a = 0; a < k; a++) for (let b = 0; b < a; b++) gram[a][b] = gram[b][a];
    if (!(inverse = invert(gram))) return none;
    beta = inverse.map(row => row.reduce((sum, v, j) => sum + v * right[j], 0));
    for (let i = 0; i < n; i++) { let guess = 0; for (let a = 0; a < k; a++) guess += x[i * k + a] * beta[a]; left[i] = y[i] - guess; size[i] = Math.abs(left[i]); }
    const spread = Math.max(1, 1.4826 * Float64Array.from(size).sort()[n >> 1]) * 1.345; let moved = 0;
    for (let i = 0; i < n; i++) { const w = Math.min(1, spread / Math.max(1e-9, size[i])); moved = Math.max(moved, Math.abs(w - weights[i])); weights[i] = w; } // Huber: odd rents pull less
    if (moved < .01) break;
  }
  const middleRent = median(y), explained = 1 - median([...size]) / Math.max(1, median(y.map(v => Math.abs(v - middleRent))));
  const scores = new Float64Array(buildings.size * k);
  for (let i = 0; i < n; i++) for (let a = 0; a < k; a++) scores[building[i] * k + a] += weights[i] * left[i] * x[i * k + a];
  const correction = buildings.size / Math.max(1, buildings.size - k);
  const error = inverse!.map(row => { let sum = 0; for (let g = 0; g < buildings.size; g++) { let v = 0; for (let a = 0; a < k; a++) v += row[a] * scores[g * k + a]; sum += v * v; } return Math.sqrt(correction * sum); });
  const round = (v: number) => { const step = middleRent > 5000 ? 10 : 5; return Math.round(v / step) * step; };
  const prices = used.flatMap(({ term, column }, i): PriceOf[] => {
    const sign = term.flip ? -1 : 1, perMonth = beta[i + 1] * sign, [low, high] = [perMonth - Z * error[i + 1], perMonth + Z * error[i + 1]];
    // A wish that seems to make homes cheaper is standing in for something we cannot see, so it is not a price.
    if (term.quiet || low <= 0 || buildings.size - k < GROUPS) return [];
    return [{ what: term.what, perMonth: round(perMonth), low: round(low), high: round(high), homes: term.yesNo ? column.filter(v => v > 0).length : ordinary.length }];
  }).sort((a, b) => b.perMonth - a.perMonth);
  const against = (home: Home) => {
    if (home.tenure !== "rent" || !home.price || !home.size || explained < .3) return undefined;
    return Math.round(home.price + (home.fees ?? 0) - used.reduce((sum, u, i) => sum + beta[i + 1] * (u.term.of(home) ?? u.middle) / u.term.per, beta[0]));
  };
  return { prices, against, fit: { homes: ordinary.length, buildings: buildings.size, explained } };
}
export { median };
