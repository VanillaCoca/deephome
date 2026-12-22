/** From a brief and today's homes to a decision: what works, what it costs, what each condition takes away. */
import { normalize } from "../catalog/trace";
import { betterLevers, closestTo, oneQuestion } from "./advise";
import { aimLabel, knowledge, metresBetween, minutesTo, money, sizeLabel, type Scene } from "./knowledge";
import { pricesOf, type Prices } from "./prices";
import type { Access, Aim, Brief, Change, Decision, Feature, FilterCost, Home, Market, Must, Pick as Choice, Place, Ranked, Tenure } from "./types";

/* ---------------------------------------------------------------- names of conditions */

const featureNames: Record<Feature, [en: string, zh: string, without: string, zhWithout: string]> = {
  balcony: ["Balcony", "阳台", "No balcony", "不要阳台"], lift: ["Lift", "电梯", "No lift", "不要电梯"], newBuild: ["Newly built", "新建", "Not newly built", "不要新建"],
  renovated: ["Renovated", "翻新过", "Not renovated", "没翻新的"], pets: ["Pets allowed", "可养宠物", "No pets", "不许养宠物"], laundry: ["Laundry", "洗衣机", "No laundry", "不要洗衣机"],
  dishwasher: ["Dishwasher", "洗碗机", "No dishwasher", "不要洗碗机"], parking: ["Parking", "停车位", "No parking", "不要停车位"], storage: ["Storage", "储物间", "No storage", "不要储物间"],
  yard: ["Yard", "院子", "No yard", "不要院子"], furnished: ["Furnished", "带家具", "Unfurnished", "不带家具"], accessible: ["Step free", "无障碍", "Not step free", "非无障碍"],
  airConditioning: ["Air conditioning", "空调", "No air conditioning", "不要空调"],
};
export const groupNames: Record<Access["only"][number], [en: string, zh: string]> = { students: ["students", "学生"], youth: ["young people", "年轻人"], seniors: ["seniors", "老年人"], income: ["low incomes", "低收入者"], shortTerm: ["short stays", "短租"] };
const list = (names: string[]) => names.length < 2 ? names.join() : `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`;
const plural = (n: number, word: string, many = word + "s") => `${n} ${n === 1 ? word : many}`;
export function mustLabel(must: Must, market: Market, zh = false) {
  switch (must.key) {
    case "rooms": {
      const word = market.counts === "rooms" ? "room" : "bedroom", zhWord = market.counts === "rooms" ? "个房间" : "间卧室", { min, max } = must;
      if (min == null && max != null) return max <= 1 && (market.counts === "rooms" || !max) ? zh ? "单间" : market.counts === "rooms" ? "1 room" : "Studio" : zh ? `最多 ${max} ${zhWord}` : `Up to ${plural(max, word)}`;
      if (max != null) return min === max ? zh ? `${min} ${zhWord}` : plural(min!, word) : zh ? `${min} 到 ${max} ${zhWord}` : `${min} to ${plural(max, word)}`;
      return zh ? `${min} ${zhWord}以上` : `${min}+ ${word}s`;
    }
    case "size": return zh ? `${sizeLabel(must.min, market)} 以上` : `${sizeLabel(must.min, market)} or more`;
    case "floor": return must.min <= 1 ? zh ? "不要底层" : "Not at street level" : zh ? `地面以上 ${must.min} 层起` : `Floor ${must.min} or higher`;
    case "area": return must.names.join(zh ? "、" : " or ");
    case "feature": return featureNames[must.feature][(must.want ? 0 : 2) + (zh ? 1 : 0)];
    case "commute": return zh ? `${must.minutes} 分钟内到 ${must.to.name}` : `${must.minutes} min to ${must.to.name}`;
  }
}
export const mustId = (must: Must) => "must:" + must.key + (must.key === "feature" ? ":" + must.feature : "");
export const dropMust = (must: Must): Change[] => [{ do: "dropMust", key: must.key, ...(must.key === "feature" ? { feature: must.feature } : {}) }, ...(must.key === "feature" && must.feature === "pets" ? [{ do: "dropAim" as const, id: "pets" as const }] : [])];
export const dropAim = (aim: Aim, brief: Brief): Change[] => [{ do: "dropAim", id: aim.id }, ...(aim.id === "commute" && brief.goTo ? [{ do: "goTo" as const, place: null }] : [])];
export const dropBudget: Change[] = [{ do: "budget", amount: null, said: "" }];

/* ---------------------------------------------------------------- one market, prepared once */

export interface Facts {
  homes: Home[];
  market: Market;
  prices: Prices;
  /** Features this market's publisher states for at least one home. The rest cannot be checked. */
  stated: Set<Feature>;
  ends: number[]; // when each home stops being available
  limits: boolean; // some homes publish who may apply by household size and income
  common: Record<Tenure, Access["only"]>; // groups that every home here is for, so naming them would hide the whole market
  names: string[]; // area and city, ready to compare
  aimScores: Map<string, Float64Array>;
  costs: Map<string, Float64Array>;
  minutes: Map<string, (number | undefined)[]>;
}
/** Groups that every home of this kind is for. In some markets all of them have an income limit. */
export function commonTo(homes: Home[], tenure: Tenure = "rent"): Access["only"] {
  const [first, ...rest] = homes.filter(h => h.tenure === tenure);
  return first ? first.access.only.filter(group => rest.every(h => h.access.only.includes(group))) : [];
}
/** Whether a household of this size and income may apply. What the publisher or the person has not said rules nothing out. */
export function mayApply({ access }: Home, people?: number, year?: number) {
  const rows = access.income; if (!rows?.length) return true;
  const most = Math.max(...rows.map(r => r.people)), fits = (r: typeof rows[number]) => { const times = r.per === "month" ? 12 : 1; return year == null || year >= (r.least ?? 0) * times && year <= (r.most ?? Infinity) * times; };
  // A lottery names every size of household it accepts. Elsewhere the last row is the largest one they wrote down.
  if (people != null) { const row = rows.find(r => r.people === people) ?? (access.kind !== "lottery" && people > most ? rows.find(r => r.people === most) : undefined); return row != null && fits(row); }
  return rows.some(fits);
}
const prepared = new WeakMap<Home[], Facts>();
export function factsOf(homes: Home[], market: Market): Facts {
  const ready = prepared.get(homes); if (ready && ready.market === market) return ready;
  const stated = new Set<Feature>();
  for (const home of homes) for (const key in home.features) if (home.features[key as Feature]) stated.add(key as Feature);
  const facts: Facts = {
    homes, market, stated, prices: pricesOf(homes, market), aimScores: new Map(), costs: new Map(), minutes: new Map(),
    limits: homes.some(h => h.access.income?.length), common: { rent: commonTo(homes, "rent"), buy: commonTo(homes, "buy") },
    ends: homes.map(h => Math.min(h.expiresAt ? Date.parse(h.expiresAt) : Infinity, h.access.applyBy ? Date.parse(h.access.applyBy.length === 10 ? h.access.applyBy + "T23:59:59Z" : h.access.applyBy) : Infinity)),
    names: homes.map(h => ` ${normalize(h.area)} | ${normalize(h.city)} `),
  };
  prepared.set(homes, facts);
  return facts;
}
const keep = <T>(cache: Map<string, T>, key: string, make: () => T) => {
  let value = cache.get(key); if (value === undefined) { if (cache.size > 60) cache.clear(); cache.set(key, value = make()); } return value;
};
const placeKey = (place?: Place) => place ? place.at.join() : "";
export const sceneOf = (facts: Facts, brief: Pick<Brief, "goTo" | "people">): Scene => ({ market: facts.market, brief, against: facts.prices.against });
const scoresFor = (facts: Facts, brief: Brief, aim: Aim) => keep(facts.aimScores, [aim.id, aim.mode, aim.id === "commute" ? placeKey(brief.goTo) : "", brief.people].join(";"), () => {
  const scene = sceneOf(facts, brief), row = knowledge[aim.id];
  return Float64Array.from(facts.homes, home => row.score(home, scene, aim.mode).score);
});

/* ---------------------------------------------------------------- the monthly total */

const WALK = 1800; // metres one walks to work instead of buying a pass
/** Rent plus what it leaves out. Estimates say so, and a part nobody can source is not invented. */
export function costOf(home: Home, market: Market, goTo?: Place): Ranked["cost"] {
  const parts: Ranked["cost"]["parts"] = [], { living } = market;
  if (home.tenure === "rent") parts.push({ label: "Rent", amount: home.price ?? 0 });
  else if (living.mortgageRate) parts.push({ label: `Interest on the full price at ${(living.mortgageRate * 100).toFixed(1)}%`, amount: Math.round((home.price ?? 0) * living.mortgageRate / 12), estimate: true });
  if (home.fees) parts.push({ label: "Fees", amount: home.fees });
  if (living.electricityPerM2 && home.size && !home.includes.includes("electricity")) parts.push({ label: "Electricity", amount: Math.round(living.electricityPerM2.amount * home.size), estimate: true });
  if (living.transitPass && !(home.at && metresBetween(home.at, (goTo ?? market.centre).at) < WALK)) parts.push({ label: "Transit pass", amount: Math.round(living.transitPass.amount), estimate: true });
  return { total: parts.reduce((sum, part) => sum + part.amount, 0), parts };
}

/* ---------------------------------------------------------------- one search */

export interface Check { id: string; kind: FilterCost["kind"]; label: string; /** The same in the funnel, which names what is left. */ step?: string; must?: Must; test(i: number): boolean; drop: Change[] }
/** `failed` has one bit for each check a home does not pass, so searching again without one is a comparison. */
export interface Search { brief: Brief; checks: Check[]; inside: number[]; failed: Int32Array; cost: Float64Array; fit: Float64Array; order: number[]; open: number; priced: number; tenure: number }
const CLOSED = 1 << 30;

export function passes(facts: Facts, must: Must): (i: number) => boolean {
  const { homes, market } = facts;
  switch (must.key) {
    case "rooms": return i => homes[i].rooms != null && homes[i].rooms! >= (must.min ?? 0) && homes[i].rooms! <= (must.max ?? Infinity) + .5;
    case "size": return i => (homes[i].size ?? 0) >= must.min - .5;
    case "floor": return i => (homes[i].floor ?? -9) >= must.min;
    case "area": {
      const names = must.names.map(name => ` ${normalize(name).trim()} `), named = market.places.filter(p => p.kind !== "work" && must.names.some(n => normalize(n) === normalize(p.name)));
      return i => names.some(name => facts.names[i].includes(name)) || (homes[i].at != null && named.some(p => metresBetween(homes[i].at!, p.at) < 1000));
    }
    case "feature": {
      const { feature, want } = must;
      if (!want) return i => homes[i].features[feature] !== true;
      // What nobody here publishes cannot rule anything out. Pets are only a problem where they are forbidden.
      return !facts.stated.has(feature) || feature === "pets" ? i => homes[i].features[feature] !== false : i => homes[i].features[feature] === true;
    }
    case "commute": {
      const minutes = keep(facts.minutes, placeKey(must.to), () => homes.map(home => minutesTo(home, must.to, market)));
      return i => (minutes[i] ?? Infinity) <= must.minutes;
    }
  }
}
/** In a market of asking prices, "under 3 million" is about the price and "10 000 a month" about the month. */
const budgetIsPrice = (brief: Brief, homes: Home[]) => brief.tenure === "buy" && brief.budget != null && homes.some(h => h.tenure === "buy" && h.price != null && brief.budget!.amount > h.price / 12);

export function search(facts: Facts, brief: Brief, now: number): Search {
  const { homes, market } = facts, n = homes.length;
  const cost = keep(facts.costs, brief.tenure + placeKey(brief.goTo), () => Float64Array.from(homes, home => costOf(home, market, brief.goTo).total));
  const checks: Check[] = [];
  const hidden = [...new Set(homes.filter(h => h.tenure === brief.tenure).flatMap(h => h.access.only))].filter(group => !brief.belongsTo.includes(group) && !facts.common[brief.tenure].includes(group));
  if (hidden.length) checks.push({ id: "scope:access", kind: "scope", label: `Homes only for ${list(hidden.map(g => groupNames[g][0]))}`, step: "Open to anyone", test: i => homes[i].access.only.every(group => brief.belongsTo.includes(group) || facts.common[brief.tenure].includes(group)), drop: [{ do: "belongsTo", groups: [...brief.belongsTo, ...hidden] }] });
  if (facts.limits && (brief.people || brief.income)) checks.push({ id: "scope:income", kind: "scope", label: `Homes that are not for ${brief.people ? plural(brief.people, "person", "people") : "households"}${brief.income ? ` with ${money(brief.income, market)} a year` : ""}`, step: "You may apply", test: i => mayApply(homes[i], brief.people, brief.income), drop: brief.income ? [{ do: "income", year: null }] : [{ do: "people", count: null }] });
  for (const must of brief.musts) checks.push({ id: mustId(must), kind: "must", must, label: mustLabel(must, market) + (must.key === "feature" && must.want && !facts.stated.has(must.feature) ? " (not published here, ask)" : ""), test: passes(facts, must), drop: dropMust(must) });
  if (brief.budget) {
    const { amount } = brief.budget, price = budgetIsPrice(brief, homes);
    checks.push({ id: "budget", kind: "budget", label: "Up to " + money(amount, market) + (price ? "" : " a month"), test: i => (price ? homes[i].price! : cost[i]) <= amount, drop: dropBudget });
  }
  checks.length = Math.min(checks.length, 30);
  const failed = new Int32Array(n), inside: number[] = []; let tenure = 0, priced = 0, open = 0;
  for (let i = 0; i < n; i++) {
    const home = homes[i];
    if (home.tenure !== brief.tenure) { failed[i] = CLOSED; continue; } tenure++;
    if (home.price == null) { failed[i] = CLOSED; continue; } priced++;
    if (facts.ends[i] < now) { failed[i] = CLOSED; continue; } open++;
    let bits = 0; for (let c = 0; c < checks.length; c++) if (!checks[c].test(i)) bits |= 1 << c;
    failed[i] = bits; inside.push(i);
  }
  const aims = brief.aims.filter(aim => aim.weight > 0), weight = aims.reduce((sum, aim) => sum + aim.weight, 0), fit = new Float64Array(n);
  const columns = aims.map(aim => scoresFor(facts, brief, aim));
  // Mostly the plain average. The rest is the geometric mean of what the person said themself, so a home that fails at one
  // of their wishes cannot make up for it with the others. What everybody wants a little of has no such veto.
  const said = aims.map(aim => aim.said ? aim.weight : 0), spoken = said.reduce((sum, w) => sum + w, 0), share = spoken ? .4 : 0;
  // Nobody has to say that home should not be hours away. From an hour on it costs up to a fifth of the fit, until they drop the wish.
  const near = aims.findIndex(aim => aim.id === "commute" && !aim.said);
  for (const i of inside) {
    let sum = 0, product = 0;
    for (let a = 0; a < aims.length; a++) { const score = columns[a][i]; sum += aims[a].weight * score; if (said[a]) product += said[a] * Math.log(Math.max(LEAST, score)); }
    fit[i] = weight ? Math.round((near >= 0 ? 80 + 20 * Math.min(1, columns[near][i] / .1) : 100) * ((1 - share) * sum / weight + (share && share * Math.exp(product / spoken)))) : 50;
  }
  const order = inside.filter(i => !failed[i]).sort((a, b) => fit[b] - fit[a] || cost[a] - cost[b] || a - b);
  return { brief, checks, inside, failed, cost, fit, order, open, priced, tenure };
}

/* ---------------------------------------------------------------- the decision */

const LEAST = .03; // the geometric mean needs something above zero
const CLOSE = 2; // points of fit that nobody would notice
const cheapest = (indices: number[], s: Search, fit: ArrayLike<number>, least: number) => indices.reduce((low, i) => fit[i] >= least && s.cost[i] < low ? s.cost[i] : low, Infinity);

function filterCosts(s: Search): FilterCost[] {
  const best = s.order[0], base = best == null ? undefined : cheapest(s.order, s, s.fit, s.fit[best] - CLOSE);
  const saving = (from: number, to: number) => from - to >= from * .03 ? Math.round(from - to) : undefined;
  const filters = s.checks.map((check, c): FilterCost => {
    const back = s.inside.filter(i => s.failed[i] === 1 << c);
    const saves = base == null || check.kind !== "must" ? undefined : saving(base, cheapest(back, s, s.fit, s.fit[best] - CLOSE));
    return { id: check.id, kind: check.kind, label: check.label, rulesOut: back.length, ...(saves ? { saves } : {}), drop: check.drop };
  });
  // Nobody should read a wish as money to be saved, so an aim shows no saving.
  for (const aim of s.brief.aims) filters.push({ id: "aim:" + aim.id, kind: "aim", label: aimLabel(aim, s.brief.goTo), rulesOut: 0, drop: dropAim(aim, s.brief) });
  const rank = { budget: 0, must: 1, aim: 2, scope: 3 };
  return filters.sort((a, b) => rank[a.kind] - rank[b.kind]);
}

export function describe(facts: Facts, s: Search, i: number, frontier = false): Ranked {
  const home = facts.homes[i], scene = sceneOf(facts, s.brief), against = facts.prices.against(home);
  const reasons = s.brief.aims.filter(aim => aim.weight > 0).map(aim => {
    const row = knowledge[aim.id], { score, basis } = row.score(home, scene, aim.mode);
    return { weight: aim.weight * Math.abs(score - .5) + aim.weight * .01, reason: { aim: aim.id, score: Math.round(score * 100) / 100, fact: row.fact(home, scene, false, aim.mode), basis, ask: row.ask(home, scene, false) } };
  }).sort((a, b) => b.weight - a.weight).map(x => x.reason);
  return { id: home.id, fit: s.fit[i], cost: costOf(home, facts.market, s.brief.goTo), ...(against == null ? {} : { against }), reasons, frontier };
}

/** Cheapest first, keeping only homes where more money buys a better fit. */
export function frontierOf(s: Search) {
  const line: number[] = []; let top = -1;
  for (const i of [...s.order].sort((a, b) => s.cost[a] - s.cost[b] || s.fit[b] - s.fit[a])) if (s.fit[i] > top) { line.push(i); top = s.fit[i]; }
  return line;
}

function missedBy(facts: Facts, s: Search, i: number, check: Check): string | undefined {
  const home = facts.homes[i], { market } = facts;
  if (check.kind === "budget") { const over = s.cost[i] - s.brief.budget!.amount; return over > 0 && over <= s.brief.budget!.amount * .08 ? `${money(over, market)} a month over your budget` : undefined; }
  const must = check.must; if (!must) return undefined;
  switch (must.key) {
    case "rooms": return home.rooms != null && must.min != null && home.rooms < must.min && must.min - home.rooms <= 1 ? `${mustLabel({ key: "rooms", min: home.rooms, max: home.rooms, said: "" }, market)} instead of ${must.min}` : undefined;
    case "size": return home.size != null && home.size >= must.min * .88 ? `${sizeLabel(must.min - home.size, market)} smaller than you asked` : undefined;
    case "floor": return home.floor === must.min - 1 ? home.floor <= 0 ? "At street level" : `Floor ${home.floor} instead of ${must.min}` : undefined;
    case "commute": { const minutes = minutesTo(home, must.to, market); return minutes != null && minutes <= must.minutes * 1.25 ? `${minutes - must.minutes} min longer to ${must.to.name}` : undefined; }
    case "feature": return must.want ? home.features[must.feature] === false ? mustLabel({ ...must, want: false }, market) : `${mustLabel(must, market)} is not stated` : undefined;
    default: return undefined;
  }
}

/** The good and the bad of one home against the others, in facts. */
function sidesOf(facts: Facts, s: Search, i: number): Pick<Choice, "gives" | "costs"> {
  const home = facts.homes[i], r = describe(facts, s, i), usual = r.against, weight = (id: string) => s.brief.aims.find(a => a.id === id)?.weight ?? 0;
  const known = r.reasons.filter(x => x.basis !== "unknown");
  const gives = known.filter(x => x.score > .7).sort((a, b) => b.score * weight(b.aim) - a.score * weight(a.aim)).slice(0, 3).map(x => x.fact);
  const costs = known.filter(x => x.score <= .4).sort((a, b) => weight(b.aim) * (1 - b.score) - weight(a.aim) * (1 - a.score)).slice(0, 2).map(x => x.fact);
  // An ordinary home still has something to say for itself.
  if (!gives.length) { const some = known.filter(x => x.score > .4).sort((a, b) => b.score - a.score)[0]; if (some) gives.push(some.fact); }
  const enough = r.cost.total * .05;
  if (usual != null && usual < -enough) gives.push(`${money(-usual, facts.market)} less than similar homes`);
  if (usual != null && usual > enough) costs.push(`${money(usual, facts.market)} more than similar homes`);
  if (home.access.queueYears && home.access.queueYears[0] >= 1 && !s.brief.aims.some(a => a.id === "soon")) costs.push(knowledge.soon.fact(home, sceneOf(facts, s.brief), false));
  return { gives, costs };
}

function picksOf(facts: Facts, s: Search, line: number[]): Choice[] {
  const best = s.order[0]; if (best == null) return [];
  const { market } = facts, { budget } = s.brief, picks: Choice[] = [];
  const pick = (kind: Choice["kind"], i: number, why: string) => picks.push({ kind, id: facts.homes[i].id, why, ...sidesOf(facts, s, i) });
  const inside = budget && budget.amount - s.cost[best];
  pick("best", best, !s.brief.aims.length ? "The cheapest that meets your conditions." : inside != null ? inside >= budget!.amount * .02 ? `The best fit you can afford, ${money(inside, market)} a month under your budget.` : "The best fit your budget reaches." : "The best fit today, whatever it costs.");
  const top = line[line.length - 1], low = line[0], width = s.cost[top] - s.cost[low], height = s.fit[top] - s.fit[low];
  if (line.length > 2 && width > 0 && height > 0) {
    const above = (i: number) => (s.fit[i] - s.fit[low]) / height - (s.cost[i] - s.cost[low]) / width;
    const knee = line.reduce((a, b) => above(b) > above(a) ? b : a), saves = s.cost[best] - s.cost[knee];
    if (knee !== best && saves >= s.cost[best] * .04) pick("value", knee, `Saves ${money(saves, market)} a month for ${plural(s.fit[best] - s.fit[knee], "point")} less fit. Above this, each point costs more.`);
  }
  if (budget) {
    const bit = 1 << s.checks.findIndex(c => c.id === "budget"), limit = budget.amount * 1.12;
    const more = s.inside.filter(i => s.failed[i] === bit && s.cost[i] <= limit && s.fit[i] >= s.fit[best] + 6).sort((a, b) => s.fit[b] - s.fit[a] || s.cost[a] - s.cost[b])[0];
    if (more != null) pick("stretch", more, `${money(s.cost[more] - budget.amount, market)} a month over your budget buys ${plural(s.fit[more] - s.fit[best], "point")} more fit.`);
  }
  return picks;
}

export function decide(brief: Brief, homes: Home[], market: Market, now: Date = new Date()): Decision {
  const facts = factsOf(homes, market), s = search(facts, brief, now.getTime()), line = frontierOf(s), front = new Set(line);
  const funnel = [{ label: `Homes ${brief.tenure === "rent" ? "to rent" : "for sale"} in ${market.name}`, left: s.tenure }];
  if (s.priced < s.tenure) funnel.push({ label: "With a published price", left: s.priced });
  if (s.open < s.priced) funnel.push({ label: "Still available", left: s.open });
  let bits = 0; s.checks.forEach((check, c) => { bits |= 1 << c; funnel.push({ label: check.step ?? check.label, left: s.inside.filter(i => !(s.failed[i] & bits)).length }); });
  const picks = picksOf(facts, s, line), taken = new Set(picks.map(p => p.id)), best = s.order[0];
  const nearly = s.inside.flatMap(i => {
    if (!s.failed[i] || s.failed[i] & (s.failed[i] - 1) || taken.has(homes[i].id) || (best != null && s.fit[i] <= s.fit[best])) return [];
    const misses = missedBy(facts, s, i, s.checks[31 - Math.clz32(s.failed[i])]); return misses ? [{ i, misses }] : [];
  }).sort((a, b) => s.fit[b.i] - s.fit[a.i] || s.cost[a.i] - s.cost[b.i]).slice(0, 6).map(({ i, misses }) => ({ ...describe(facts, s, i), misses }));
  const filters = filterCosts(s), question = oneQuestion(facts, s, now.getTime()), closest = s.order.length ? [] : closestTo(facts, s);
  return { brief, funnel, ranked: s.order.map(i => describe(facts, s, i, front.has(i))), nearly, picks, filters, prices: facts.prices.prices, swaps: betterLevers(facts, s, filters, now.getTime()), ...(closest.length ? { closest } : {}), ...(question ? { question } : {}) };
}
