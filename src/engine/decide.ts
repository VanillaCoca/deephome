/**
 * From a brief and today's homes to a decision: what works, what it costs, what each condition takes away. Searching and
 * scoring know no language, so their caches serve everybody. The words come last, in the language that was asked for.
 */
import { normalize } from "../catalog/trace";
import type { Lang, Say } from "../i18n";
import { and, counted, de, number, or, spaced, type Tell } from "../i18n/say";
import { betterLevers, closestTo, oneQuestion } from "./advise";
import { aimLabel, knowledge, metresBetween, minutesTo, stepFree, type Scene } from "./knowledge";
import { marketName } from "./names";
import { priceName, pricesOf, type Prices } from "./prices";
import type { Access, Aim, Brief, Change, CostPart, Decision, Feature, FilterCost, Home, Market, Must, Pick as Choice, Place, Ranked, Reason, Tenure } from "./types";
import { cheaper, closesAt, dearer, floorName, groupName, homeFacts, money, monthly, roomsLabel, roomWord, sizeLabel, studio } from "./words";

/* ---------------------------------------------------------------- names of conditions */

/** Each feature as something wanted and as something refused. */
const featureNames: Record<Feature, [want: Say, without: Say]> = {
  balcony: [{ en: "Balcony", "zh-Hans": "阳台", "zh-Hant": "陽台", fr: "Balcon", es: "Balcón" }, { en: "No balcony", "zh-Hans": "无阳台", "zh-Hant": "無陽台", fr: "Sans balcon", es: "Sin balcón" }],
  lift: [{ en: "Lift", "zh-Hans": "电梯", "zh-Hant": "電梯", fr: "Ascenseur", es: "Ascensor" }, { en: "No lift", "zh-Hans": "无电梯", "zh-Hant": "無電梯", fr: "Sans ascenseur", es: "Sin ascensor" }],
  newBuild: [{ en: "Newly built", "zh-Hans": "新建", "zh-Hant": "新建", fr: "Construction neuve", es: "Obra nueva" }, { en: "Not newly built", "zh-Hans": "非新建", "zh-Hant": "非新建", fr: "Pas de construction neuve", es: "Excepto obra nueva" }],
  renovated: [{ en: "Renovated", "zh-Hans": "翻新过", "zh-Hant": "翻新過", fr: "Rénové", es: "Reformada" }, { en: "Not renovated", "zh-Hans": "未翻新", "zh-Hant": "未翻新", fr: "Non rénové", es: "Sin reformar" }],
  pets: [{ en: "Pets allowed", "zh-Hans": "可养宠物", "zh-Hant": "可養寵物", fr: "Animaux acceptés", es: "Admite mascotas" }, { en: "No pets", "zh-Hans": "不可养宠物", "zh-Hant": "不可養寵物", fr: "Animaux refusés", es: "No admite mascotas" }],
  laundry: [{ en: "Laundry", "zh-Hans": "洗衣机", "zh-Hant": "洗衣機", fr: "Lave-linge", es: "Lavadora" }, { en: "No laundry", "zh-Hans": "无洗衣机", "zh-Hant": "無洗衣機", fr: "Sans lave-linge", es: "Sin lavadora" }],
  dishwasher: [{ en: "Dishwasher", "zh-Hans": "洗碗机", "zh-Hant": "洗碗機", fr: "Lave-vaisselle", es: "Lavavajillas" }, { en: "No dishwasher", "zh-Hans": "无洗碗机", "zh-Hant": "無洗碗機", fr: "Sans lave-vaisselle", es: "Sin lavavajillas" }],
  parking: [{ en: "Parking", "zh-Hans": "停车位", "zh-Hant": "停車位", fr: "Place de parking", es: "Plaza de aparcamiento" }, { en: "No parking", "zh-Hans": "无停车位", "zh-Hant": "無停車位", fr: "Sans place de parking", es: "Sin plaza de aparcamiento" }],
  storage: [{ en: "Storage", "zh-Hans": "储物间", "zh-Hant": "儲藏室", fr: "Cave ou rangement", es: "Trastero" }, { en: "No storage", "zh-Hans": "无储物间", "zh-Hant": "無儲藏室", fr: "Sans cave ni rangement", es: "Sin trastero" }],
  yard: [{ en: "Yard", "zh-Hans": "院子", "zh-Hant": "院子", fr: "Jardin privatif", es: "Patio" }, { en: "No yard", "zh-Hans": "无院子", "zh-Hant": "無院子", fr: "Sans jardin privatif", es: "Sin patio" }],
  furnished: [{ en: "Furnished", "zh-Hans": "带家具", "zh-Hant": "附家具", fr: "Meublé", es: "Amueblada" }, { en: "Unfurnished", "zh-Hans": "不带家具", "zh-Hant": "不附家具", fr: "Non meublé", es: "Sin muebles" }],
  accessible: [{ en: "Step free", "zh-Hans": "无障碍", "zh-Hant": "無障礙", fr: "Sans marches", es: "Sin escalones" }, { en: "Not step free", "zh-Hans": "非无障碍", "zh-Hant": "非無障礙", fr: "Avec marches", es: "Con escalones" }],
  airConditioning: [{ en: "Air conditioning", "zh-Hans": "空调", "zh-Hant": "冷氣", fr: "Climatisation", es: "Aire acondicionado" }, { en: "No air conditioning", "zh-Hans": "无空调", "zh-Hant": "無冷氣", fr: "Sans climatisation", es: "Sin aire acondicionado" }],
};
const roomSpan: Record<"most" | "least", Tell<[rooms: string, n: number, word: string]>> = {
  most: { en: r => `Up to ${r}`, "zh-Hans": r => `最多 ${r}`, "zh-Hant": r => `最多 ${r}`, fr: r => `${r} maximum`, es: r => `Hasta ${r}` },
  least: { en: (_, n, word) => `${n}+ ${word}`, "zh-Hans": r => `${r}以上`, "zh-Hant": r => `${r}以上`, fr: r => `${r} ou plus`, es: r => `${r} o más` },
};
const yearWord: Record<Lang, [string, string]> = { en: ["year", "years"], "zh-Hans": ["年", "年"], "zh-Hant": ["年", "年"], fr: ["an", "ans"], es: ["año", "años"] };
export function mustLabel(must: Must, market: Market, lang: Lang = "en"): string {
  switch (must.key) {
    case "rooms": {
      const { min, max } = must;
      if (min == null && max != null) return !max || (max <= 1 && market.counts === "rooms") ? max && lang !== "zh-Hans" && lang !== "zh-Hant" ? roomsLabel(1, market, lang) : studio[lang] : roomSpan.most[lang](roomsLabel(max, market, lang), max, "");
      if (max == null) return roomSpan.least[lang](roomsLabel(min!, market, lang), min!, roomWord(2, market, lang));
      const most = roomsLabel(max, market, lang), least = number(min!, lang, 1);
      return min === max ? most : { en: `${least} to ${most}`, "zh-Hans": `${least} 到 ${most}`, "zh-Hant": `${least} 到 ${most}`, fr: `${least} à ${most}`, es: `De ${least} a ${most}` }[lang];
    }
    case "size": { const size = sizeLabel(must.min, market, lang); return { en: `${size} or more`, "zh-Hans": spaced(`${size}以上`), "zh-Hant": spaced(`${size}以上`), fr: `${size} ou plus`, es: `${size} o más` }[lang]; }
    case "floor": {
      const n = must.min; if (n <= 1) return { en: "Not at street level", "zh-Hans": "非底层", "zh-Hant": "非地面層", fr: "Pas au rez-de-chaussée", es: "Excepto planta baja" }[lang];
      return { en: `Floor ${n} or higher`, "zh-Hans": `地面以上 ${n} 层起`, "zh-Hant": `地面以上 ${n} 層起`, fr: `${n}e étage ou plus haut`, es: `Planta ${n} o superior` }[lang];
    }
    case "area": return lang === "zh-Hans" || lang === "zh-Hant" ? must.names.join("、") : or(must.names, lang);
    case "notArea": { const all = must.names.join("、"); return { en: `Not in ${or(must.names, lang)}`, "zh-Hans": `不在 ${all}`, "zh-Hant": `不在 ${all}`, fr: `Hors ${de(and(must.names, lang))}`, es: `Fuera de ${and(must.names, lang)}` }[lang]; }
    case "feature": return featureNames[must.feature][must.want ? 0 : 1][lang];
    case "queue": { const years = counted(lang, must.years, ...yearWord[lang]); return { en: `Up to ${years} of queueing`, "zh-Hans": `排队不超过 ${years}`, "zh-Hant": `排隊不超過 ${years}`, fr: `${years} d’attente au maximum`, es: `Hasta ${years} de espera` }[lang]; }
    case "commute": { const { minutes, to: { name } } = must; return { en: `${minutes}\u00a0min to ${name}`, "zh-Hans": `${minutes}\u00a0分钟内到 ${name}`, "zh-Hant": `${minutes}\u00a0分鐘內到 ${name}`, fr: `À ${minutes}\u00a0min ${de(name)}`, es: `A ${minutes}\u00a0min de ${name}` }[lang]; }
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
  queued: boolean; // the publisher states how long similar homes took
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
type Limit = NonNullable<Access["income"]>[number];
/** The limits a household of this size has to meet, any one of them. A lottery names every size it accepts. Elsewhere the last row is the largest one they wrote down. */
function limitsFor({ access }: Home, people?: number): Limit[] {
  const rows = access.income ?? []; if (people == null) return rows;
  const most = Math.max(...rows.map(r => r.people)), row = rows.find(r => r.people === people) ?? (access.kind !== "lottery" && people > most ? rows.find(r => r.people === most) : undefined);
  return row ? [row] : [];
}
/** How much a yearly income is under a limit (more than 0) or over it (less than 0), and the yearly amount it misses. */
function offLimit({ least = 0, most = Infinity, per }: Limit, year?: number) {
  const times = per === "month" ? 12 : 1; if (year == null) return { off: 0, amount: 0 };
  return year < least * times ? { off: least * times - year, amount: least * times } : year > most * times ? { off: most * times - year, amount: most * times } : { off: 0, amount: 0 };
}
/** Whether a household of this size and income may apply. What the publisher or the person has not said rules nothing out. */
export const mayApply = (home: Home, people?: number, year?: number) => !home.access.income?.length || limitsFor(home, people).some(row => !offLimit(row, year).off);
const prepared = new WeakMap<Home[], Facts>();
export function factsOf(homes: Home[], market: Market): Facts {
  const ready = prepared.get(homes); if (ready && ready.market === market) return ready;
  const stated = new Set<Feature>();
  for (const home of homes) for (const key in home.features) if (home.features[key as Feature]) stated.add(key as Feature);
  const facts: Facts = {
    homes, market, stated, prices: pricesOf(homes, market), aimScores: new Map(), costs: new Map(), minutes: new Map(),
    queued: homes.some(h => h.access.queueYears), limits: homes.some(h => h.access.income?.length), common: { rent: commonTo(homes, "rent"), buy: commonTo(homes, "buy") },
    ends: homes.map(h => closesAt(h, market)),
    names: homes.map(h => ` ${normalize(h.area)} | ${normalize(h.city)} `),
  };
  prepared.set(homes, facts);
  return facts;
}
const keep = <T>(cache: Map<string, T>, key: string, make: () => T) => {
  let value = cache.get(key); if (value === undefined) { if (cache.size > 60) cache.clear(); cache.set(key, value = make()); } return value;
};
const placeKey = (place?: Place) => place ? place.at.join() : "";
export const sceneOf = (facts: Facts, brief: Scene["brief"]): Scene => ({ market: facts.market, brief, against: facts.prices.against });
const scoresFor = (facts: Facts, brief: Brief, aim: Aim) => keep(facts.aimScores, [aim.id, aim.mode, aim.id === "commute" ? placeKey(brief.goTo) : aim.id === "ease" && stepFree(brief) ? "step free" : "", brief.people].join(";"), () => {
  const scene = sceneOf(facts, brief), row = knowledge[aim.id];
  return Float64Array.from(facts.homes, home => row.score(home, scene, aim.mode).score);
});

/* ---------------------------------------------------------------- the monthly total */

const WALK = 1800; // metres one walks to work instead of buying a pass
const partNames: Record<Exclude<CostPart["id"], "interest">, Say> = {
  rent: { en: "Rent", "zh-Hans": "房租", "zh-Hant": "房租", fr: "Loyer", es: "Alquiler" }, fees: { en: "Fees", "zh-Hans": "杂费", "zh-Hant": "雜費", fr: "Charges", es: "Gastos" },
  electricity: { en: "Electricity", "zh-Hans": "电费", "zh-Hant": "電費", fr: "Électricité", es: "Electricidad" }, transit: { en: "Transit pass", "zh-Hans": "交通月票", "zh-Hant": "交通月票", fr: "Abonnement de transport", es: "Abono de transporte" },
};
const interest: Tell<[rate: string]> = { en: r => `Interest on the full price at ${r}%`, "zh-Hans": r => `按总价计算的利息（${r}%）`, "zh-Hant": r => `以總價計算的利息（${r}%）`, fr: r => `Intérêts sur le prix total à ${r}\u00a0%`, es: r => `Intereses del precio total al ${r}\u00a0%` };
/** Rent plus what it leaves out. Estimates say so, and a part nobody can source is not invented. */
export function costOf(home: Home, market: Market, goTo?: Place, lang: Lang = "en"): Ranked["cost"] {
  const parts: CostPart[] = [], { living } = market, add = (id: keyof typeof partNames, amount: number, estimate?: true) => parts.push({ id, label: partNames[id][lang], amount, ...(estimate ? { estimate } : {}) });
  if (home.tenure === "rent") add("rent", home.price ?? 0);
  else if (living.mortgageRate) parts.push({ id: "interest", label: interest[lang](number(living.mortgageRate * 100, lang, 1)), amount: Math.round((home.price ?? 0) * living.mortgageRate / 12), estimate: true });
  if (home.fees) add("fees", home.fees);
  if (living.electricityPerM2 && home.size && !home.includes.includes("electricity")) add("electricity", Math.round(living.electricityPerM2.amount * home.size), true);
  if (living.transitPass && !(home.at && metresBetween(home.at, (goTo ?? market.centre).at) < WALK)) add("transit", Math.round(living.transitPass.amount), true);
  return { total: parts.reduce((sum, part) => sum + part.amount, 0), parts };
}

/* ---------------------------------------------------------------- one search */

export interface Check { id: string; kind: FilterCost["kind"]; must?: Must; /** The groups whose homes are left out. */ hidden?: Access["only"]; /** Held against the asking price instead of the month. */ price?: boolean; test(i: number): boolean; drop: Change[] }
/** `failed` has one bit for each check a home does not pass, so searching again without one is a comparison. */
export interface Search { brief: Brief; checks: Check[]; inside: number[]; failed: Int32Array; cost: Float64Array; fit: Float64Array; order: number[]; /** Homes of this kind that can still be applied for. */ open: number }
const CLOSED = 1 << 30;

export function passes(facts: Facts, must: Must): (i: number) => boolean {
  const { homes, market } = facts;
  // "Not in Kista" is exactly the homes that "in Kista" does not show.
  if (must.key === "notArea") { const within = passes(facts, { ...must, key: "area" }); return i => !within(i); }
  switch (must.key) {
    case "rooms": return i => homes[i].rooms != null && homes[i].rooms! >= (must.min ?? 0) && homes[i].rooms! <= (must.max ?? Infinity) + .5;
    case "size": return i => (homes[i].size ?? 0) >= must.min - .5;
    case "floor": return i => (homes[i].floor ?? -9) >= must.min;
    case "area": {
      const names = must.names.map(name => ` ${normalize(name).trim()} `), named = [...market.places.filter(p => p.kind !== "work"), market.centre].filter(p => must.names.some(n => normalize(n) === normalize(p.name)));
      return i => names.some(name => facts.names[i].includes(name)) || (homes[i].at != null && named.some(p => metresBetween(homes[i].at!, p.at) < 1000));
    }
    case "feature": {
      const { feature, want } = must;
      if (!want) return i => homes[i].features[feature] !== true;
      // What nobody here publishes cannot rule anything out. Pets are only a problem where they are forbidden.
      return !facts.stated.has(feature) || feature === "pets" ? i => homes[i].features[feature] !== false : i => homes[i].features[feature] === true;
    }
    // Half of similar homes went to people with more years than the first of the two numbers, so below it there is little hope. Where others here say how long people waited, silence is no promise of a short wait. Where nobody says, and in a lottery, nothing is ruled out.
    case "queue": return i => { const { kind, quick, queueYears } = homes[i].access; return kind !== "queue" || !facts.queued || Boolean(quick) || queueYears != null && queueYears[0] <= must.years; };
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
  if (hidden.length) checks.push({ id: "scope:access", kind: "scope", hidden, test: i => homes[i].access.only.every(group => brief.belongsTo.includes(group) || facts.common[brief.tenure].includes(group)), drop: [{ do: "belongsTo", groups: [...brief.belongsTo, ...hidden] }] });
  if (facts.limits && (brief.people || brief.income)) checks.push({ id: "scope:income", kind: "scope", test: i => mayApply(homes[i], brief.people, brief.income), drop: brief.income ? [{ do: "income", year: null }] : [{ do: "people", count: null }] });
  for (const must of brief.musts) checks.push({ id: mustId(must), kind: "must", must, test: passes(facts, must), drop: dropMust(must) });
  if (brief.budget) {
    const { amount } = brief.budget, price = budgetIsPrice(brief, homes);
    checks.push({ id: "budget", kind: "budget", price, test: i => (price ? homes[i].price! : cost[i]) <= amount, drop: dropBudget });
  }
  checks.length = Math.min(checks.length, 30);
  const failed = new Int32Array(n), inside: number[] = []; let open = 0;
  for (let i = 0; i < n; i++) {
    const home = homes[i];
    // A home whose last day has passed is in no count.
    if (home.tenure !== brief.tenure || facts.ends[i] < now) { failed[i] = CLOSED; continue; } open++;
    if (home.price == null) { failed[i] = CLOSED; continue; }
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
  return { brief, checks, inside, failed, cost, fit, order, open };
}

const upTo: Say = { en: "Up to", "zh-Hans": "最多", "zh-Hant": "最多", fr: "Jusqu’à", es: "Hasta" };
export const upToLabel = (amount: string, lang: Lang) => `${upTo[lang]} ${amount}`;
const unpublished: Say = { en: " (not published, ask the publisher)", "zh-Hans": "（未公布，需询问）", "zh-Hant": "（未公布，需詢問）", fr: " (non publié, à demander)", es: " (no publicado, consultar)" };
/** The words for a check, as the condition it is. */
export function checkLabel({ market, stated, queued }: Facts, brief: Brief, { kind, must, hidden, price }: Check, lang: Lang): string {
  if (must) return mustLabel(must, market, lang) + (must.key === "feature" && must.want && !stated.has(must.feature) || must.key === "queue" && !queued ? unpublished[lang] : "");
  if (kind === "budget") { const amount = money(brief.budget!.amount, market); return price || lang !== "zh-Hans" && lang !== "zh-Hant" ? upToLabel(price ? amount : monthly(brief.budget!.amount, market, lang), lang) : `每月最多 ${amount}`; }
  if (hidden) { const names = hidden.map(group => groupName(group, lang)); return { en: `Homes only for ${or(names, lang)}`, "zh-Hans": `仅限${or(names, lang)}的房源`, "zh-Hant": `僅限${or(names, lang)}的物件`, fr: `Logements réservés ${or(names.map(name => `aux ${name}`), lang)}`, es: `Viviendas solo para ${or(names, lang)}` }[lang]; }
  const who = householdLabel(brief, market, lang);
  return { en: `Homes that are not for ${who}`, "zh-Hans": spaced(`不接受${who}的房源`), "zh-Hant": spaced(`不接受${who}的房源`), fr: `Logements non ouverts à ${who}`, es: `Viviendas que no admiten a ${who}` }[lang];
}
/** "2 people with $60,000 a year", as much of it as is known. */
export function householdLabel({ people, income }: Brief, market: Market, lang: Lang) {
  const year = income && money(income, market);
  return {
    en: `${people ? counted(lang, people, "person", "people") : "households"}${year ? ` with ${year} a year` : ""}`, "zh-Hans": [people && `${people} 人`, year && `年收入 ${year}`].filter(Boolean).join("、"), "zh-Hant": [people && `${people} 人`, year && `年收入 ${year}`].filter(Boolean).join("、"),
    fr: `${people ? counted(lang, people, "personne", "personnes") : "un foyer"}${year ? ` avec ${year} par an` : ""}`, es: `${people ? counted(lang, people, "persona", "personas") : "un hogar"}${year ? ` con ${year} al año` : ""}`,
  }[lang];
}
const everyone: Say = { en: "Open to anyone", "zh-Hans": "申请人不限", "zh-Hant": "申請人不限", fr: "Ouverts à tous", es: "Abiertas a todo el mundo" }, allowed: Say = { en: "Open to your household", "zh-Hans": "符合申请条件", "zh-Hant": "符合申請條件", fr: "Ouverts à votre foyer", es: "Abiertas a tu hogar" };
/** The same in the funnel, which names what is left. */
const stepLabel = (facts: Facts, brief: Brief, check: Check, lang: Lang) => check.hidden ? everyone[lang] : check.kind === "scope" ? allowed[lang] : checkLabel(facts, brief, check, lang);

/* ---------------------------------------------------------------- the decision */

const LEAST = .03; // the geometric mean needs something above zero
const CLOSE = 2; // points of fit that nobody would notice
const GOOD = .8; // the share of the best fit that a best value has to reach
const cheapest = (indices: number[], s: Search, fit: ArrayLike<number>, least: number) => indices.reduce((low, i) => fit[i] >= least && s.cost[i] < low ? s.cost[i] : low, Infinity);

/** Of the homes that only an income keeps away, the one whose limit is nearest to it. */
function nearestLimit({ homes }: Facts, { people, income }: Brief, back: number[]): FilterCost["limit"] {
  if (!income) return undefined;
  const all = back.flatMap(i => limitsFor(homes[i], people).map(row => ({ id: homes[i].id, ...offLimit(row, income) }))); if (!all.length) return undefined;
  const { id, amount, off } = all.reduce((a, b) => Math.abs(b.off) < Math.abs(a.off) ? b : a); return { id, amount: Math.round(amount), off: Math.round(off) };
}
function filterCosts(facts: Facts, s: Search, lang: Lang): FilterCost[] {
  const best = s.order[0], base = best == null ? undefined : cheapest(s.order, s, s.fit, s.fit[best] - CLOSE);
  const saving = (from: number, to: number) => from - to >= from * .03 ? Math.round(from - to) : undefined;
  const filters = s.checks.map((check, c): FilterCost => {
    const back = s.inside.filter(i => s.failed[i] === 1 << c);
    const saves = base == null || check.kind !== "must" ? undefined : saving(base, cheapest(back, s, s.fit, s.fit[best] - CLOSE));
    const limit = check.id === "scope:income" ? nearestLimit(facts, s.brief, back) : undefined;
    return { id: check.id, kind: check.kind, label: checkLabel(facts, s.brief, check, lang), rulesOut: back.length, ...(saves ? { saves } : {}), drop: check.drop, ...(limit ? { limit } : {}) };
  });
  // Nobody should read a wish as money to be saved, so an aim shows no saving.
  for (const aim of s.brief.aims) filters.push({ id: "aim:" + aim.id, kind: "aim", label: aimLabel(aim, s.brief.goTo, lang), rulesOut: 0, drop: dropAim(aim, s.brief) });
  const rank = { budget: 0, must: 1, aim: 2, scope: 3 };
  return filters.sort((a, b) => rank[a.kind] - rank[b.kind]);
}

export function describe(facts: Facts, s: Search, i: number, lang: Lang, frontier = false): Ranked {
  const home = facts.homes[i], scene = sceneOf(facts, s.brief), against = facts.prices.against(home);
  const reasons = s.brief.aims.filter(aim => aim.weight > 0).map(aim => {
    const row = knowledge[aim.id], { score, basis } = row.score(home, scene, aim.mode);
    // The trip to a place they named is always worth a line, also when it is an ordinary one.
    return { weight: aim.weight * Math.abs(score - .5) + aim.weight * .01 + (aim.id === "commute" && s.brief.goTo ? 1 : 0), reason: { aim: aim.id, score: Math.round(score * 100) / 100, fact: row.fact(home, scene, lang, aim.mode), basis, ask: row.ask(home, scene, lang) } };
  }).sort((a, b) => b.weight - a.weight).map(x => x.reason);
  return { id: home.id, fit: s.fit[i], cost: costOf(home, facts.market, s.brief.goTo, lang), ...(against == null ? {} : { against }), reasons, frontier };
}

/** Cheapest first, keeping only homes where more money buys a better fit. */
export function frontierOf(s: Search) {
  const line: number[] = []; let top = -1;
  for (const i of [...s.order].sort((a, b) => s.cost[a] - s.cost[b] || s.fit[b] - s.fit[a])) if (s.fit[i] > top) { line.push(i); top = s.fit[i]; }
  return line;
}

function missedBy(facts: Facts, s: Search, i: number, check: Check, lang: Lang): string | undefined {
  const home = facts.homes[i], { market } = facts;
  if (check.kind === "budget") {
    const over = s.cost[i] - s.brief.budget!.amount; if (!(over > 0 && over <= s.brief.budget!.amount * .08)) return undefined;
    const more = money(over, market); return { en: `${more} a month over your budget`, "zh-Hans": `每月超出预算 ${more}`, "zh-Hant": `每月超出預算 ${more}`, fr: `${more} par mois au-dessus de votre budget`, es: `${more} al mes por encima de tu presupuesto` }[lang];
  }
  const must = check.must; if (!must) return undefined;
  switch (must.key) {
    case "rooms": {
      const { min } = must; if (home.rooms == null || min == null || home.rooms >= min || min - home.rooms > 1) return undefined;
      const has = mustLabel({ key: "rooms", min: home.rooms, max: home.rooms, said: "" }, market, lang); return { en: `${has} instead of ${min}`, "zh-Hans": `${has}，不是 ${min} 个`, "zh-Hant": `${has}，不是 ${min} 個`, fr: `${has} au lieu de ${min}`, es: `${has} en lugar de ${min}` }[lang];
    }
    case "size": {
      if (home.size == null || home.size < must.min * .88) return undefined;
      const less = sizeLabel(must.min - home.size, market, lang); return { en: `${less} smaller than you asked`, "zh-Hans": `比你要的小 ${less}`, "zh-Hant": `比你要的小 ${less}`, fr: `${less} de moins que demandé`, es: `${less} menos de lo que pides` }[lang];
    }
    case "floor": {
      if (home.floor == null || home.floor < 0 || home.floor !== must.min - 1) return undefined;
      const { floor } = home; if (floor === 0) return { en: "At street level", "zh-Hans": "在底层", "zh-Hant": "在地面層", fr: "Au rez-de-chaussée", es: "En planta baja" }[lang];
      const has = floorName(floor, lang); return { en: `${has} instead of ${must.min}`, "zh-Hans": `${has}，差一层`, "zh-Hant": `${has}，差一層`, fr: `${has} au lieu du ${must.min}e`, es: `${has} en lugar de ${must.min}` }[lang];
    }
    case "commute": {
      const minutes = minutesTo(home, must.to, market); if (minutes == null || minutes > must.minutes * 1.25) return undefined;
      const more = minutes - must.minutes, to = must.to.name; return { en: `${more}\u00a0min longer to ${to}`, "zh-Hans": `到 ${to} 多 ${more}\u00a0分钟`, "zh-Hant": `到 ${to} 多 ${more}\u00a0分鐘`, fr: `${more}\u00a0min de plus jusqu’à ${to}`, es: `${more}\u00a0min más hasta ${to}` }[lang];
    }
    case "queue": {
      const more = (home.access.queueYears?.[0] ?? 0) - must.years; if (more > 2) return undefined;
      const years = counted(lang, more, ...yearWord[lang]); return { en: `Similar homes took ${years} more than you have`, "zh-Hans": `类似的房子比你多排了 ${years}`, "zh-Hant": `類似的房子比你多排了 ${years}`, fr: `${years} d’attente de plus que vous n’en avez`, es: `${years} de espera más de los que tienes` }[lang];
    }
    case "feature": {
      if (!must.want) return undefined; if (home.features[must.feature] === false) return lacks(must.feature, lang);
      const what = mustLabel(must, market, lang); return { en: `${what} is not stated`, "zh-Hans": `没有说明：${what}`, "zh-Hant": `沒有說明：${what}`, fr: `${what}\u00a0: non précisé`, es: `${what}: sin indicar` }[lang];
    }
    default: return undefined;
  }
}
/** A home that does not have it, which is not the same as somebody refusing it. Chinese says the two differently. */
const lacks = (feature: Feature, lang: Lang) => lang === "zh-Hans" || lang === "zh-Hant" ? feature === "pets" || feature === "furnished" || feature === "accessible" ? featureNames[feature][1][lang] : `${lang === "zh-Hans" ? "没有" : "沒有"}${featureNames[feature][0][lang]}` : featureNames[feature][1][lang];

/** The good and the bad of one home against the others, in facts. */
function sidesOf(facts: Facts, s: Search, i: number, lang: Lang): Pick<Choice, "gives" | "costs"> {
  const home = facts.homes[i], r = describe(facts, s, i, lang), usual = r.against, weight = (id: string) => s.brief.aims.find(a => a.id === id)?.weight ?? 0;
  const told = new Set(homeFacts(home, facts.market, lang)), known = r.reasons.filter(x => x.basis !== "unknown" && !told.has(x.fact)); // the card has the plain facts already
  // The trip to the place they named comes first, on whichever side it belongs, also when it is neither short nor long.
  const named = (x: Reason) => x.aim === "commute" && s.brief.goTo ? 1 : 0;
  const gives = known.filter(x => x.score > (named(x) ? .4 : .7)).sort((a, b) => named(b) - named(a) || b.score * weight(b.aim) - a.score * weight(a.aim)).slice(0, 3).map(x => x.fact);
  const costs = known.filter(x => x.score <= .4).sort((a, b) => named(b) - named(a) || weight(b.aim) * (1 - b.score) - weight(a.aim) * (1 - a.score)).slice(0, 2).map(x => x.fact);
  // An ordinary home still has something to say for itself.
  if (!gives.length) { const some = known.filter(x => x.score > .4).sort((a, b) => b.score - a.score)[0]; if (some) gives.push(some.fact); }
  const enough = r.cost.total * .05, once = (list: string[], fact: string) => { if (!gives.includes(fact) && !costs.includes(fact)) list.push(fact); };
  if (usual != null && usual < -enough) once(gives, cheaper[lang](money(-usual, facts.market)));
  if (usual != null && usual > enough) once(costs, dearer[lang](money(usual, facts.market)));
  if (home.access.queueYears && home.access.queueYears[0] >= 1 && !s.brief.aims.some(a => a.id === "soon")) once(costs, knowledge.soon.fact(home, sceneOf(facts, s.brief), lang));
  return { gives, costs };
}

/* Why each pick is one. Amounts are per month. */
const cheapestOne: Say = { en: "The cheapest that meets your conditions.", "zh-Hans": "符合你条件的里面最便宜的。", "zh-Hant": "符合你條件的裡面最便宜的。", fr: "Le moins cher qui répond à vos critères.", es: "La más barata que cumple tus criterios." };
const bestToday: Say = { en: "The best fit today, whatever it costs.", "zh-Hans": "先不看价格，今天最合适的一套。", "zh-Hant": "先不看價格，今天最合適的一間。", fr: "Le plus adapté aujourd’hui, sans regarder le prix.", es: "La que mejor encaja hoy, sin mirar el precio." };
const bestReached: Say = { en: "The best fit your budget reaches.", "zh-Hans": "你的预算够得着的最合适的一套。", "zh-Hant": "你的預算搆得著的最合適的一間。", fr: "Le plus adapté que votre budget permet.", es: "La que mejor encaja con lo que permite tu presupuesto." };
const bestInside: Tell<[left: string]> = { en: m => `The best fit you can afford, ${m} a month under your budget.`, "zh-Hans": m => `预算之内最合适的一套，每月还省下 ${m}。`, "zh-Hant": m => `預算之內最合適的一間，每月還省下 ${m}。`, fr: m => `Le plus adapté dans votre budget, avec ${m} de marge par mois.`, es: m => `La que mejor encaja en tu presupuesto, y te sobran ${m} al mes.` };
/* The same where the budget is held against the asking price and not against the month. */
const bestUnder: Tell<[left: string]> = { en: m => `The best fit you can afford, ${m} under your budget.`, "zh-Hans": m => `预算之内最合适的一套，比预算低 ${m}。`, "zh-Hant": m => `預算之內最合適的一間，比預算低 ${m}。`, fr: m => `Le plus adapté dans votre budget, avec ${m} de marge.`, es: m => `La que mejor encaja en tu presupuesto, y te sobran ${m}.` };
const stretchOver: Tell<[over: string, n: number]> = {
  en: (m, n) => `${m} over your budget buys ${points(n, "en")} more fit.`, "zh-Hans": (m, n) => `总价比预算多 ${m}，匹配度高 ${n} 分。`, "zh-Hant": (m, n) => `總價比預算多 ${m}，符合度高 ${n} 分。`,
  fr: (m, n) => `${m} au-dessus de votre budget, pour ${points(n, "fr")} de plus.`, es: (m, n) => `Por ${m} por encima de tu presupuesto, ${counted("es", n, "punto", "puntos")} más.`,
};
const points = (n: number, lang: Lang) => counted(lang, n, "point", "points");
const valueWhy: Tell<[saves: string, n: number]> = {
  en: (m, n) => `Saves ${m} a month for ${points(n, "en")} less fit. Above this, each point costs more.`, "zh-Hans": (m, n) => `每月省 ${m}，匹配度低 ${n} 分。再往上，每一分都更贵。`, "zh-Hant": (m, n) => `每月省 ${m}，符合度低 ${n} 分。再往上，每一分都更貴。`,
  fr: (m, n) => `Économise ${m} par mois pour ${points(n, "fr")} de moins. Au-delà, chaque point coûte plus cher.`, es: (m, n) => `Ahorra ${m} al mes por ${counted("es", n, "punto", "puntos")} menos. Por encima, cada punto cuesta más.`,
};
const stretchWhy: Tell<[over: string, n: number]> = {
  en: (m, n) => `${m} a month over your budget buys ${points(n, "en")} more fit.`, "zh-Hans": (m, n) => `每月比预算多 ${m}，匹配度高 ${n} 分。`, "zh-Hant": (m, n) => `每月比預算多 ${m}，符合度高 ${n} 分。`,
  fr: (m, n) => `${m} par mois au-dessus de votre budget, pour ${points(n, "fr")} de plus.`, es: (m, n) => `Por ${m} al mes por encima de tu presupuesto, ${counted("es", n, "punto", "puntos")} más.`,
};
function picksOf(facts: Facts, s: Search, line: number[], lang: Lang): Choice[] {
  const best = s.order[0]; if (best == null) return [];
  const { market } = facts, { budget } = s.brief, picks: Choice[] = [];
  const pick = (kind: Choice["kind"], i: number, why: string) => picks.push({ kind, id: facts.homes[i].id, why, ...sidesOf(facts, s, i, lang) });
  const whole = s.checks.some(c => c.id === "budget" && c.price), spends = (i: number) => whole ? facts.homes[i].price! : s.cost[i], inside = budget && budget.amount - spends(best);
  pick("best", best, !s.brief.aims.length ? cheapestOne[lang] : inside == null ? bestToday[lang] : inside >= budget!.amount * .02 ? (whole ? bestUnder : bestInside)[lang](money(inside, market)) : bestReached[lang]);
  const top = line[line.length - 1], low = line[0], width = s.cost[top] - s.cost[low], height = s.fit[top] - s.fit[low];
  if (line.length > 2 && width > 0 && height > 0) {
    const above = (i: number) => (s.fit[i] - s.fit[low]) / height - (s.cost[i] - s.cost[low]) / width;
    // A bargain that does not do what they asked for is no value, so only homes that serve nearly as well as the best can be it.
    const knee = line.filter(i => s.fit[i] >= s.fit[best] * GOOD).reduce((a, b) => above(b) > above(a) ? b : a), saves = s.cost[best] - s.cost[knee];
    if (knee !== best && saves >= s.cost[best] * .04) pick("value", knee, valueWhy[lang](money(saves, market), s.fit[best] - s.fit[knee]));
  }
  if (budget) {
    const bit = 1 << s.checks.findIndex(c => c.id === "budget"), limit = budget.amount * 1.12;
    const more = s.inside.filter(i => s.failed[i] === bit && spends(i) <= limit && s.fit[i] >= s.fit[best] + 6).sort((a, b) => s.fit[b] - s.fit[a] || s.cost[a] - s.cost[b])[0];
    if (more != null) pick("stretch", more, (whole ? stretchOver : stretchWhy)[lang](money(spends(more) - budget.amount, market), s.fit[more] - s.fit[best]));
  }
  return picks;
}

const offered: Record<Tenure, Tell<[city: string]>> = {
  rent: { en: c => `Homes to rent in ${c}`, "zh-Hans": c => `${c}的出租房源`, "zh-Hant": c => `${c}的出租物件`, fr: c => `Logements à louer à ${c}`, es: c => `Viviendas en alquiler en ${c}` },
  buy: { en: c => `Homes for sale in ${c}`, "zh-Hans": c => `${c}的在售房源`, "zh-Hant": c => `${c}的出售物件`, fr: c => `Logements à vendre à ${c}`, es: c => `Viviendas en venta en ${c}` },
};
const withPrice: Say = { en: "With a published price", "zh-Hans": "公布了价格", "zh-Hant": "已公布價格", fr: "Avec un prix publié", es: "Con precio publicado" };
export function decide(brief: Brief, homes: Home[], market: Market, now: Date = new Date(), lang: Lang = "en"): Decision {
  const facts = factsOf(homes, market), s = search(facts, brief, now.getTime()), line = frontierOf(s), front = new Set(line);
  const funnel = [{ label: spaced(offered[brief.tenure][lang](marketName(market, lang))), left: s.open }];
  if (s.inside.length < s.open) funnel.push({ label: withPrice[lang], left: s.inside.length });
  let bits = 0; s.checks.forEach((check, c) => { bits |= 1 << c; funnel.push({ label: stepLabel(facts, brief, check, lang), left: s.inside.filter(i => !(s.failed[i] & bits)).length }); });
  const picks = picksOf(facts, s, line, lang), taken = new Set(picks.map(p => p.id)), best = s.order[0];
  const nearly = s.inside.flatMap(i => {
    if (!s.failed[i] || s.failed[i] & (s.failed[i] - 1) || taken.has(homes[i].id) || (best != null && s.fit[i] <= s.fit[best])) return [];
    const misses = missedBy(facts, s, i, s.checks[31 - Math.clz32(s.failed[i])], lang); return misses ? [{ i, misses }] : [];
  }).sort((a, b) => s.fit[b.i] - s.fit[a.i] || s.cost[a.i] - s.cost[b.i]).slice(0, 6).map(({ i, misses }) => ({ ...describe(facts, s, i, lang), misses }));
  const filters = filterCosts(facts, s, lang), question = oneQuestion(facts, s, now.getTime(), lang), closest = s.order.length ? [] : closestTo(facts, s, lang);
  return {
    brief, funnel, ranked: s.order.map(i => describe(facts, s, i, lang, front.has(i))), nearly, picks, filters, prices: facts.prices.prices.map(price => ({ ...price, what: priceName(price.id, market, lang) })),
    swaps: betterLevers(facts, s, now.getTime(), lang), ...(closest.length ? { closest } : {}), ...(question ? { question } : {}),
  };
}
