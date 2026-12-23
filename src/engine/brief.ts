/** The brief: how it starts, how a change is made to it and what the capsule shows of it. */
import type { Lang, Say } from "../i18n";
import { and } from "../i18n/say";
import { aimLabel } from "./knowledge";
import { dropAim, dropBudget, dropMust, mustId, mustLabel } from "./decide";
import type { Brief, Change, FilterCost, Market } from "./types";
import { groupName, money } from "./words";

/** Nobody wants a cupboard two hours away. These two count a little from the start, can be seen and can be removed. */
export const startBrief = (market: Market): Brief => ({
  market: market.id, tenure: "rent", musts: [], belongsTo: [],
  aims: [{ id: "space", weight: .15, said: "" }, { id: "commute", weight: .15, said: "" }],
});

export function apply(brief: Brief, changes: Change[]): Brief {
  let b: Brief = { ...brief, musts: [...brief.musts], aims: [...brief.aims], belongsTo: [...brief.belongsTo] };
  for (const c of changes) switch (c.do) {
    // Another market has other money and other places. What the person wants from a home stays.
    case "market": if (c.market !== b.market) b = { ...b, market: c.market, budget: undefined, income: undefined, goTo: undefined, musts: b.musts.filter(m => m.key !== "area" && m.key !== "commute") }; break;
    case "tenure": if (c.tenure !== b.tenure) b = { ...b, tenure: c.tenure, budget: undefined }; break;
    case "budget": b.budget = c.amount == null || !(c.amount > 0) ? undefined : { amount: Math.round(c.amount), said: c.said }; break;
    case "must": {
      const { must } = c, same = b.musts.findIndex(m => mustId(m) === mustId(must));
      if (same < 0) b.musts.push(must); else b.musts[same] = must;
      break;
    }
    case "dropMust": b.musts = b.musts.filter(m => m.key !== c.key || (m.key === "feature" && c.feature != null && m.feature !== c.feature)); break;
    case "aim": {
      const aim = { ...c.aim, weight: Math.max(0, Math.min(1, c.aim.weight)) }, same = b.aims.findIndex(a => a.id === aim.id);
      if (same < 0) b.aims.push(aim); else b.aims[same] = aim;
      break;
    }
    case "dropAim": b.aims = b.aims.filter(a => a.id !== c.id); break;
    case "goTo": b.goTo = c.place ?? undefined; break;
    case "people": b.people = c.count == null || c.count < 1 ? undefined : Math.round(c.count); break;
    case "income": b.income = c.year == null || !(c.year > 0) ? undefined : Math.round(c.year); break;
    case "belongsTo": b.belongsTo = [...new Set(c.groups)]; break;
  }
  if (!b.budget) delete b.budget; if (!b.goTo) delete b.goTo; if (!b.people) delete b.people; if (!b.income) delete b.income;
  return b;
}

const alsoFor = (who: string, lang: Lang) => ({ en: `Also for ${who}`, "zh-Hans": `也包括只给${who}的`, "zh-Hant": `也包括只給${who}的`, fr: `Aussi pour ${who}`, es: `También para ${who}` })[lang];
const toBuy: Say = { en: "To buy", "zh-Hans": "买房", "zh-Hant": "買房", fr: "À acheter", es: "Para comprar" };
/** Budget first, then what matters most. A must counts like a strong wish. */
export function chips(brief: Brief, market: Market, lang: Lang = "en"): { id: string; label: string; kind: FilterCost["kind"]; drop: Change[] }[] {
  const wishes = [
    ...brief.musts.map((must, i) => ({ rank: .85 - i / 1000, chip: { id: mustId(must), label: mustLabel(must, market, lang), kind: "must" as const, drop: dropMust(must) } })),
    ...brief.aims.filter(aim => aim.weight > 0 && !(aim.id === "pets" && brief.musts.some(m => m.key === "feature" && m.feature === "pets"))).map((aim, i) => ({ rank: aim.weight - i / 1000, chip: { id: "aim:" + aim.id, label: aimLabel(aim, brief.goTo, lang), kind: "aim" as const, drop: dropAim(aim, brief) } })),
  ].sort((a, b) => b.rank - a.rank).map(x => x.chip);
  return [
    ...(brief.budget ? [{ id: "budget", label: money(brief.budget.amount, market), kind: "budget" as const, drop: dropBudget }] : []),
    ...wishes,
    ...(brief.belongsTo.length ? [{ id: "scope:access", label: alsoFor(and(brief.belongsTo.map(g => groupName(g, lang)), lang), lang), kind: "scope" as const, drop: [{ do: "belongsTo" as const, groups: [] }] }] : []),
    ...(brief.tenure === "buy" ? [{ id: "scope:tenure", label: toBuy[lang], kind: "scope" as const, drop: [{ do: "tenure" as const, tenure: "rent" as const }] }] : []),
  ];
}
