/** What things cost in one market today: a small linear fit on the ordinary rents, quiet when it is not sure. */
import type { Lang, Say } from "../i18n";
import { meanSun, minutesTo } from "./knowledge";
import { sizeLabel } from "./words";
import type { Home, Market, PriceId, PriceOf } from "./types";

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

interface Term { id?: PriceId; per: number; of(home: Home): number | undefined; yesNo?: boolean; quiet?: boolean; flip?: boolean }
/** Numbers only. The words are added for one reader at a time, so one fit serves every language. */
export interface Prices { prices: Omit<PriceOf, "what">[]; against(home: Home): number | undefined; fit?: { homes: number; buildings: number; explained: number } }
const LEAST = 40, GROUPS = 8, Z = 1.75; // homes, buildings on each side, and about nine in ten sure

const sqftPer = 9.2903; // a hundred square feet, the step people there think in
const terms = (market: Market, dated: boolean): Term[] => [
  { id: "size", per: market.sizeUnit === "sqft" ? sqftPer : 10, of: h => h.size ?? undefined },
  // Every extra square metre costs less than the one before it.
  { per: 1, quiet: true, of: h => h.size == null ? undefined : Math.max(0, h.size - 45) },
  { id: "closer", per: 10, flip: true, of: h => minutesTo(h, undefined, market) },
  { id: "balcony", per: 1, yesNo: true, of: h => h.features.balcony ? 1 : 0 },
  { id: "newBuild", per: 1, yesNo: true, of: h => h.features.newBuild ? 1 : 0 },
  // Lifts come with younger buildings. Without the year the fit would charge the lift for the building's age.
  { id: "lift", per: 1, yesNo: true, quiet: !dated, of: h => h.features.lift ? 1 : 0 },
  { per: 1, quiet: true, of: h => h.year == null ? undefined : Math.max(1900, h.year) / 10 },
  { id: "floor", per: 1, of: h => h.floor == null ? undefined : Math.min(10, Math.max(0, h.floor)) },
  { id: "sun", per: 1, of: h => meanSun(h) },
  { id: "calm", per: .5, flip: true, of: h => h.place.noise?.level },
];
const names: Record<Exclude<PriceId, "size" | "closer">, Say> = {
  balcony: { en: "A balcony", "zh-Hans": "有阳台", "zh-Hant": "有陽台", fr: "Un balcon", es: "Un balcón" },
  newBuild: { en: "A new building", "zh-Hans": "新建楼房", "zh-Hant": "新建大樓", fr: "Un immeuble neuf", es: "Un edificio nuevo" },
  lift: { en: "A lift", "zh-Hans": "有电梯", "zh-Hant": "有電梯", fr: "Un ascenseur", es: "Un ascensor" },
  floor: { en: "One floor higher", "zh-Hans": "高一层", "zh-Hant": "高一層樓", fr: "Un étage plus haut", es: "Una planta más arriba" },
  sun: { en: "One more hour of sun in March", "zh-Hans": "三月日照每天增加一小时", "zh-Hant": "三月日照每天增加一小時", fr: "Une heure de soleil de plus en mars", es: "Una hora más de sol en marzo" },
  calm: { en: "A calm street instead of a loud one", "zh-Hans": "安静街道，而非嘈杂街道", "zh-Hant": "安靜街道，而非嘈雜街道", fr: "Une rue calme plutôt que bruyante", es: "Una calle tranquila en vez de una ruidosa" },
};
/** What a price is for: "A balcony", "10 m² more", "10 minutes closer to T-Centralen". */
export function priceName(id: PriceId, market: Market, lang: Lang): string {
  if (id === "closer") { const to = market.centre.name; return { en: `10 minutes closer to ${to}`, "zh-Hans": `离 ${to} 近 10\u00a0分钟`, "zh-Hant": `離 ${to} 近 10\u00a0分鐘`, fr: `10 minutes de moins jusqu’à ${to}`, es: `10 minutos más cerca de ${to}` }[lang]; }
  if (id === "size") { const step = sizeLabel(market.sizeUnit === "sqft" ? sqftPer : 10, market, lang); return { en: `${step} more`, "zh-Hans": `多 ${step}`, "zh-Hant": `多 ${step}`, fr: `${step} de plus`, es: `${step} más` }[lang]; }
  return names[id][lang];
}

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
  const prices = used.flatMap(({ term, column }, i): Prices["prices"] => {
    const sign = term.flip ? -1 : 1, perMonth = beta[i + 1] * sign, [low, high] = [perMonth - Z * error[i + 1], perMonth + Z * error[i + 1]];
    // A wish that seems to make homes cheaper is standing in for something we cannot see, so it is not a price.
    if (term.quiet || !term.id || low <= 0 || buildings.size - k < GROUPS) return [];
    return [{ id: term.id, perMonth: round(perMonth), low: round(low), high: round(high), homes: term.yesNo ? column.filter(v => v > 0).length : ordinary.length }];
  }).sort((a, b) => b.perMonth - a.perMonth);
  const against = (home: Home) => {
    if (home.tenure !== "rent" || !home.price || !home.size || explained < .3) return undefined;
    return Math.round(home.price + (home.fees ?? 0) - used.reduce((sum, u, i) => sum + beta[i + 1] * (u.term.of(home) ?? u.middle) / u.term.per, beta[0]));
  };
  return { prices, against, fit: { homes: ordinary.length, buildings: buildings.size, explained } };
}
export { median };
