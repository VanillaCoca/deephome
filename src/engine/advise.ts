/** Better levers and the one question. Both search again and stay silent unless the answer is different. */
import { normalize } from "../catalog/trace";
import { apply } from "./brief";
import { mustLabel, search, type Facts, type Search } from "./decide";
import { minutesTo, money, sizeLabel } from "./knowledge";
import { median } from "./prices";
import type { Aim, Change, Closest, FilterCost, Must, Place, Question, Swap } from "./types";

const insists = /\b(?:really|insist|i mean|literally|must|need|definitely|absolutely|no matter what|verkligen|maste|vraiment|absolument)\b|一定|必须|真的|就要|就是要|非要/;
export const insisted = (said: string) => insists.test(normalize(said));
export const windows = /\b(?:windows?|fonster|fenetres?|vitrees?)\b|窗/;
const highFloor = /\b(?:floors?|penthouse|high up|vaning|hogst|etage)\b|楼|层/;
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const s_ = (n: number) => n === 1 ? "" : "s";

export function betterLevers(facts: Facts, s: Search, filters: FilterCost[], now: number): Swap[] {
  const { brief } = s, { homes, market } = facts, best = s.order[0];
  const found: { gain: number; swap: Swap }[] = [];
  /** Search with the swap in place. It has to bring at least three homes or save two percent for a home that is as good. */
  const attempt = (id: string, from: string, to: string, accept: Change[], why: (homes: number, saves: number) => string | undefined) => {
    const other = search(facts, apply(brief, accept), now), more = other.order.length - s.order.length;
    const least = best == null ? 0 : other.fit[best] - 2, lowest = (list: number[]) => list.reduce((low, i) => other.fit[i] >= least ? Math.min(low, other.cost[i]) : low, Infinity);
    const before = best == null ? Infinity : lowest(s.order), saves = best == null ? 0 : Math.round(before - lowest(other.order));
    const cheaper = saves >= before * .02 ? saves : 0;
    if (more < 3 && !cheaper) return;
    const line = why(more, cheaper); if (!line) return;
    found.push({ gain: more / Math.max(10, s.order.length) + (cheaper ? cheaper / before * 5 : 0), swap: { id, from: capital(from), to, why: line, effect: { homes: more, ...(cheaper ? { perMonth: -cheaper } : {}) }, accept } });
  };
  const savings = (saves: number) => saves ? `, and an equally good one costs ${money(saves, market)} a month less` : "";

  // A wish is already ranked by its measure, so only a must can stand in the way of something better.
  for (const must of brief.musts) {
    if (insisted(must.said)) continue;
    const drop: Change = { do: "dropMust", key: must.key, ...(must.key === "feature" ? { feature: must.feature } : {}) };
    if (must.key === "feature" && must.want && must.feature === "balcony" && s.inside.some(i => homes[i].place.park || homes[i].place.water)) {
      const close = s.inside.filter(i => !homes[i].features.balcony && Math.min(homes[i].place.park?.metres ?? 1e9, homes[i].place.water?.metres ?? 1e9) <= 300).length;
      attempt("balcony-park", "A balcony", "A park or water around the corner", [drop, { do: "aim", aim: { id: "outdoors", weight: .7, said: "a balcony or a park close by" } }],
        (_, saves) => close ? `${close} home${s_(close)} without a balcony ${close === 1 ? "has" : "have"} a park or water within 300 m${savings(saves)}.` : undefined);
    }
    if (must.key === "feature" && must.want && must.feature === "newBuild") {
      const premium = facts.prices.prices.find(p => p.what === "A new building");
      attempt("new-condition", "Newly built", "Good condition, any year", [drop, { do: "aim", aim: { id: "condition", weight: .6, said: "in good condition" } }],
        (more, saves) => premium ? `A new building costs about ${money(premium.perMonth, market)} a month here. Without it ${more} more home${s_(more)} fit.` : `${more} more home${s_(more)} fit${savings(saves)}.`);
    }
    if (must.key === "rooms" && must.min != null && must.min >= 2 && must.min > (brief.people ?? 1)) {
      const sizes = s.inside.filter(i => homes[i].rooms === must.min && homes[i].size).map(i => homes[i].size!), unit = market.sizeUnit === "sqft" ? 50 / 10.7639 : 5;
      if (sizes.length >= 5 && !brief.musts.some(m => m.key === "size")) {
        const min = Math.round(median(sizes) / unit) * unit;
        attempt("rooms-size", mustLabel(must, market), `${sizeLabel(min, market)} or more, any layout`, [drop, { do: "must", must: { key: "size", min, said: sizeLabel(min, market) } }],
          (more, saves) => more > 0 ? `Rooms divide space, they do not add it. ${more} more home${s_(more)} ${more === 1 ? "has" : "have"} that much space with fewer walls${savings(saves)}.` : `Rooms divide space, they do not add it. The same space in fewer rooms costs ${money(saves, market)} a month less.`);
      }
    }
    if (must.key === "floor" && must.min >= 3 && s.inside.some(i => homes[i].place.sky != null)) attempt("floor-view", mustLabel(must, market), "Open sky at the window", [drop, { do: "aim", aim: { id: "view", weight: .7, said: "open sky" } }],
      (more, saves) => `${more} more home${s_(more)} fit, and some on lower floors see more sky${savings(saves)}.`);
    if (must.key === "area" && !brief.goTo) {
      const place = areaPlace(facts, must);
      if (place) attempt("area-minutes", must.names.join(" or "), `30 min from ${place.name}`, [drop, { do: "must", must: { key: "commute", to: place, minutes: 30, said: `30 min from ${place.name}` } }, { do: "goTo", place }],
        (more, saves) => more > 0 ? `${more} more home${s_(more)} ${more === 1 ? "is" : "are"} within 30 minutes of ${place.name}${savings(saves)}.` : `Within 30 minutes of ${place.name} an equally good home costs ${money(saves, market)} a month less.`);
    }
  }
  return found.sort((a, b) => b.gain - a.gain).slice(0, 2).map(x => x.swap);
}
/** Nothing meets every condition. How far does one number have to move before something does? */
export function closestTo(facts: Facts, s: Search): Closest[] {
  const { homes, market } = facts, { budget } = s.brief, found: (Closest & { far: number })[] = [];
  s.checks.forEach((check, c) => {
    const back = s.inside.filter(i => s.failed[i] === 1 << c), { must } = check; if (!back.length) return;
    const offer = (limit: number, asked: number, reached: number[], says: Closest["says"], label: string, change: Change) => found.push({ label, says, homes: reached.length, changes: [change], far: Math.abs(limit - asked) / asked });
    if (check.kind === "budget" && budget && s.brief.tenure === "rent") {
      const least = Math.min(...back.map(i => s.cost[i])), step = 10 ** Math.max(1, Math.floor(Math.log10(least)) - 1) / 2, limit = Math.ceil(least / step) * step;
      offer(limit, budget.amount, back.filter(i => s.cost[i] <= limit), { en: `the cheapest costs ${money(least, market)} a month`, zh: `最便宜的每月 ${money(least, market)}` }, `Up to ${money(limit, market)}`, { do: "budget", amount: limit, said: money(limit, market) });
    } else if (must?.key === "commute") {
      const minutes = back.map(i => minutesTo(homes[i], must.to, market) ?? Infinity), least = Math.min(...minutes); if (least > 120) return;
      const limit = Math.ceil(least / 5) * 5, words = `${limit} min to ${must.to.name}`;
      offer(limit, must.minutes, back.filter((_, k) => minutes[k] <= limit), { en: `the closest is ${least} min from ${must.to.name}`, zh: `离 ${must.to.name} 最近的要 ${least} 分钟` }, words, { do: "must", must: { ...must, minutes: limit, said: words } });
    } else if (must?.key === "size") {
      const most = Math.max(...back.map(i => homes[i].size ?? 0)); if (!most) return;
      offer(most, must.min, back.filter(i => (homes[i].size ?? 0) >= most), { en: `the largest has ${sizeLabel(most, market)}`, zh: `最大的有 ${sizeLabel(most, market)}` }, `${sizeLabel(most, market)} or more`, { do: "must", must: { ...must, min: most, said: sizeLabel(most, market) } });
    }
  });
  return found.sort((a, b) => a.far - b.far).slice(0, 2).map(({ far: _, ...closest }) => closest);
}
/** Where a named area is: from the list of places, or from the middle of its homes. */
function areaPlace(facts: Facts, must: Extract<Must, { key: "area" }>): Place | undefined {
  const name = must.names[0], wanted = normalize(name), listed = facts.market.places.find(p => normalize(p.name) === wanted); if (listed) return listed;
  const at = facts.homes.filter((h, i) => h.at && facts.names[i].includes(` ${wanted} `)).map(h => h.at!);
  return at.length ? { name, kind: "area", at: [median(at.map(a => a[0])), median(at.map(a => a[1]))] } : undefined;
}

export function oneQuestion(facts: Facts, s: Search, now: number): Question | undefined {
  const { brief } = s, { market } = facts;
  if (!brief.budget) {
    const costs = (s.order.length >= 4 ? s.order : s.inside).map(i => brief.tenure === "buy" ? facts.homes[i].price! : s.cost[i]).sort((a, b) => a - b); if (costs.length < 4) return undefined;
    const step = 10 ** Math.max(0, Math.floor(Math.log10(costs[costs.length >> 1])) - 1) * 5, amounts = [...new Set([.25, .5, .75].map(q => Math.ceil(costs[Math.floor(q * costs.length)] / step) * step))];
    return { ask: brief.tenure === "buy" ? "What can you spend?" : "What can you spend each month, everything included?", options: amounts.map(amount => ({ label: `Up to ${money(amount, market)}`, changes: [{ do: "budget", amount, said: money(amount, market) }] })) };
  }
  if (!s.order.length) return undefined;
  const top = (changes: Change[]) => search(facts, apply(brief, changes), now).order.slice(0, 3).join();
  /** Only worth asking when two answers lead to different homes. */
  const ask = (text: string, options: Question["options"]): Question | undefined => options.length > 1 && new Set(options.map(o => top(o.changes))).size > 1 ? { ask: text, options } : undefined;
  const reading = (aim: Aim, id: Aim["id"], label: string): Question["options"][number] => ({ label, changes: [...(id === aim.id ? [] : [{ do: "dropAim" as const, id: aim.id }]), { do: "aim", aim: { id, weight: aim.weight, said: label } }] });
  for (const aim of brief.aims) {
    const said = normalize(aim.said); if (!said || aim.mode || insisted(aim.said)) continue;
    if (aim.id === "light" && windows.test(said) && market.measures.includes("sun")) { const q = ask("What should big windows give you?", [reading(aim, "light", "Sunlight"), reading(aim, "view", "A view"), reading(aim, "space", "A feeling of space")]); if (q) return q; }
    if (aim.id === "view" && highFloor.test(said) && !/\bviews?\b|视野|景/.test(said)) { const q = ask("What should a high floor give you?", [reading(aim, "view", "The view"), reading(aim, "quiet", "Less noise"), reading(aim, "light", "More sun")]); if (q) return q; }
    if (aim.id === "space" && !brief.people) { const q = ask("How many of you will live there?", [1, 2, 3, 4].map(count => ({ label: count === 1 ? "Just me" : `${count} of us`, changes: [{ do: "people", count }] }))); if (q) return q; }
    if (aim.id === "commute" && !brief.goTo) {
      const places = market.places.filter(p => p.kind === "campus" || p.kind === "work").slice(0, 3);
      const q = ask("Where do you go most days?", [...places, { name: market.centre.name, at: market.centre.at, kind: "station" } as Place].map(place => ({ label: place.name, changes: [{ do: "goTo", place }] }))); if (q) return q;
    }
  }
  return undefined;
}
