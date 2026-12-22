/**
 * What the engine says. The cards already show homes, prices and counts, so the reply only says what they cannot: what
 * was understood differently, or what a change costs, and then the one question. Two sentences, unless somebody asks.
 */
import { normalize } from "../catalog/trace";
import { insisted, windows } from "./advise";
import { apply } from "./brief";
import { dropMust, factsOf, mustId, mustLabel, sceneOf } from "./decide";
import { isUnfair, refusal, statesIncome } from "./fair";
import { aimLabel, knowledge, money } from "./knowledge";
import { asksCost, asksWhy } from "./read";
import type { AimId, Change, Decision, Feature, Home, Market, Must, Reply, Swap } from "./types";

const lower = (text: string) => /^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text;
type Say = { changes: Change[]; before?: Decision; after: Decision; market: Market; homes: Home[]; zh: boolean };

/** What was understood differently from the words. */
function insight({ changes, before, after, market, homes, zh }: Say): string | undefined {
  const aims = changes.flatMap(c => c.do === "aim" && c.aim.said ? [c.aim] : []), light = aims.find(a => a.id === "light" && windows.test(normalize(a.said)));
  if (light && (light.mode === "literal" || insisted(light.said))) return zh ? "好，就按大窗户。发布方不公布窗户大小，看房时要问。" : "Big windows it is. Publishers do not state their size, so ask at the viewing.";
  if (light) return market.measures.includes("sun") ? zh ? "窗户再大，对着墙也是暗的，所以我按每一侧晒到太阳的时间来排。" : "Big windows stay dark when they face a wall, so I ranked by the hours of sun each side gets."
    : homes.some(h => h.floor != null) ? zh ? "采光看朝向和遮挡，不看窗户大小。这里还没有日照数据，先看楼层。" : "Which way a window faces matters more than its size. Sun is not measured here, so floors stand in."
    : zh ? "采光看朝向和遮挡，不看窗户大小。这里两样都没有公布，看房时要问朝哪边。" : "Which way a window faces matters more than its size. Neither is published here, so ask which way it looks.";
  const missing = aims.find(a => ["light", "quiet", "view", "daily"].includes(a.id) && !knowledge[a.id].needs.some(m => market.measures.includes(m)));
  if (missing) return zh ? `这里还量不了“${aimLabel(missing, undefined, true)}”，我记下了，看房时要问。` : `${aimLabel(missing)} is not measured here, so it cannot move the list. Ask at the viewing.`;
  // What people overlook about a balcony does not help somebody who asked for the sea.
  const fresh = aims.find(a => !before?.brief.aims.some(b => b.id === a.id && b.said) && (a.id !== "commute" || !after.brief.goTo) && !(a.id === "outdoors" && a.mode));
  return fresh && knowledge[fresh.id].overlooked[zh ? "zh" : "en"];
}
const quoted = (must: Must, market: Market, zh: boolean) => zh ? `“${mustLabel(must, market, true)}”` : `"${mustLabel(must, market)}"`;

/** What the last change did, in money or homes. */
function effect({ changes, before, after, market, homes, zh }: Say): string | undefined {
  const last = [...changes].reverse(), must = last.flatMap(c => c.do === "must" ? [c.must] : []).map(m => ({ m, f: after.filters.find(f => f.id === mustId(m)) })).filter(x => x.f?.rulesOut).sort((a, b) => (b.f!.saves ?? 0) - (a.f!.saves ?? 0) || b.f!.rulesOut - a.f!.rulesOut)[0];
  if (must?.f) { const { m, f } = must, saves = f!.saves && money(f!.saves, market);
    return zh ? `${quoted(m, market, true)}排除了 ${f!.rulesOut} 套${saves ? `，每月大约多花 ${saves}` : ""}。` : `${quoted(m, market, false)} rules out ${f!.rulesOut} home${f!.rulesOut === 1 ? "" : "s"}${saves ? ` and costs about ${saves} a month` : ""}.`; }
  const stretch = after.picks.find(p => p.kind === "stretch"), budget = after.brief.budget;
  if (budget && changes.some(c => c.do === "budget" && c.amount)) {
    // After "cheaper", what matters is what the smaller budget gives up.
    if (before?.brief.budget && before.brief.market === after.brief.market && before.brief.budget.amount > budget.amount) return before.ranked[0]?.id === after.ranked[0]?.id ? zh ? "预算低一点，最合适的还是同一套。" : "The lower budget costs you nothing: the best home still fits." : zh ? "预算低一点，之前最合适的那套就超出了。" : "The home that was best no longer fits the lower budget.";
    const home = stretch && after.brief.tenure === "rent" ? factsCost(stretch.id, after, market, homes) : undefined;
    return home ? zh ? `每月再多 ${money(home - budget.amount, market)}，就有明显更合适的。` : `Another ${money(home - budget.amount, market)} a month would buy a clearly better home.` : stretch ? undefined : zh ? "再多花一成，今天也买不到明显更好的。" : "Paying a tenth more buys nothing clearly better today.";
  }
  const market_ = last.find(c => c.do === "market"); if (market_) return zh ? `现在看的是 ${market.name}，预算和地点要重新说。` : `Now looking in ${market.name}. Budget and places start over.`;
  const drop = last.find(c => c.do === "dropAim" || c.do === "dropMust" || c.do === "budget"); if (drop && before) { const more = after.ranked.length - before.ranked.length; return more > 0 ? zh ? `放开以后，多了 ${more} 套可选。` : `That opens up ${more} more home${more === 1 ? "" : "s"}.` : zh ? "好，不再考虑这一条。" : "Done, that no longer counts."; }
  if (last.some(c => c.do === "goTo" && c.place)) return zh ? `现在按到 ${after.brief.goTo?.name} 门到门的时间来算。` : `Trips are now measured door to door to ${after.brief.goTo?.name}.`;
  if (last.some(c => c.do === "people" && c.count)) return zh ? "现在按每个人能分到的面积来看空间。" : "Space now means floor area for each of you.";
  if (last.some(c => c.do === "belongsTo")) return zh ? "只给特定人群的房子也按你说的算进来了。" : "Homes reserved for certain groups now follow what you told me.";
  return last.some(c => c.do === "aim") ? zh ? "好，这一条现在更重要了。" : "Done, that weighs more now." : undefined;
}
const factsCost = (id: string, after: Decision, market: Market, homes: Home[]) => { const home = homes.find(h => h.id === id); return home && factsOf(homes, market).costs.get(after.brief.tenure + (after.brief.goTo?.at.join() ?? ""))?.[homes.indexOf(home)]; };

/** "Why", "compare" and "what does a balcony cost" get an answer from today's homes, up to three sentences. */
function answer(said: string, { after, market, homes, zh }: Say): string | undefined {
  const plain = normalize(said);
  if (asksCost(said)) {
    const about: [RegExp, string, Feature?][] = [[/balcon|balkong|阳台/, "A balcony", "balcony"], [/\bnew|新/, "A new building", "newBuild"], [/lift|elevator|hiss|电梯/, "A lift", "lift"], [/sun|light|bright|阳光|采光|日照/, "One more hour of sun in March"], [/quiet|calm|noise|安静/, "A calm street instead of a loud one"], [/floor|楼层/, "One floor higher"], [/central|centre|center|close|commute|市中心|近|通勤/, "10 minutes closer to " + market.centre.name], [/m2|size|space|bigger|sq|面积|平|大/, " more"]];
    const topic = about.find(([re]) => re.test(plain)), price = topic && after.prices.find(p => p.what === topic[1] || (topic[1] === " more" && p.what.endsWith(" more")));
    if (price) return zh ? `今天大约每月 ${money(price.perMonth, market)}，在 ${money(price.low, market)} 到 ${money(price.high, market)} 之间。这是从 ${price.homes} 套房子的租金里算出来的。` : `${price.what} costs about ${money(price.perMonth, market)} a month today, somewhere from ${money(price.low, market)} to ${money(price.high, market)}. That comes from ${price.homes} published rents.`;
    return zh ? "今天的租金里看不出它明确的价格，所以我不猜。" : "Today's rents do not show a clear price for that, so I will not guess.";
  }
  const [best, next] = [after.ranked[0], after.ranked[1]]; if (!best) return undefined;
  const scene = sceneOf(factsOf(homes, market), after.brief), name = (id: string) => homes.find(h => h.id === id)!;
  const facts = (id: string) => after.brief.aims.filter(a => knowledge[a.id].score(name(id), scene, a.mode).basis !== "unknown").sort((a, b) => b.weight - a.weight).slice(0, 2).map(a => knowledge[a.id].fact(name(id), scene, zh, a.mode)).map(f => zh ? f : lower(f)).join(zh ? "，" : ", ");
  const other = after.picks.find(p => p.kind === "value") ? after.ranked.find(r => r.id === after.picks.find(p => p.kind === "value")!.id)! : next;
  const first = zh ? `${name(best.id).title} 排在最前：${facts(best.id) || "它最符合你的条件"}，每月 ${money(best.cost.total, market)}。` : `${name(best.id).title} comes first: ${facts(best.id) || "it meets your conditions best"}, for ${money(best.cost.total, market)} a month.`;
  return other ? first + (zh ? `${name(other.id).title} 是 ${money(other.cost.total, market)}：${facts(other.id)}。` : ` ${name(other.id).title} costs ${money(other.cost.total, market)}: ${facts(other.id)}.`) : first;
}

const swapNames: Record<string, [string, string]> = { "balcony-park": ["Accept a park nearby", "附近有公园也行"], "new-condition": ["Any year, good condition", "不限新旧，状况好就行"], "rooms-size": ["Look by size instead", "改按面积来找"], "floor-view": ["Look by open sky instead", "改看视野开不开阔"], "area-minutes": ["Anywhere within 30 minutes", "30 分钟内能到就行"] };
export const swapLabel = (swap: Swap, zh: boolean) => swapNames[swap.id]?.[zh ? 1 : 0] ?? swap.to;
const questions: [RegExp, string][] = [[/^What can you spend each month/, "每个月最多能花多少，水电交通都算上？"], [/^What can you spend/, "最多能花多少？"], [/big windows/, "你想要大窗户带来什么？"], [/high floor/, "你想要高楼层带来什么？"], [/^How many/, "几个人住？"], [/^Where do you go/, "你平时最常去哪里？"]];
const options: Record<string, string> = { Sunlight: "阳光", "A view": "视野", "A feeling of space": "空间感", "The view": "视野", "Less noise": "安静", "More sun": "阳光", "Just me": "就我一个" };
const zhOption = (label: string) => options[label] ?? label.replace(/^Up to /, "最多 ").replace(/^(\d) of us$/, "$1 个人").replace(/^(\d+) min to (.+)$/, "$1 分钟到 $2").replace(/^(.+) or more$/, "$1 以上");

export function speak({ said = "", language, changes, before, after, market, homes, leftover = [] }: { said?: string; language: string; changes: Change[]; before?: Decision; after: Decision; market: Market; homes: Home[]; leftover?: string[] }): Reply {
  const zh = language === "zh", all: Say = { changes, before, after, market, homes, zh }, out: string[] = [], actions: Reply["offers"] = [];
  // An offer that would leave the brief as it is has nothing to offer.
  const now = JSON.stringify(after.brief), reply = (offers: Reply["offers"]): Reply => ({ text: out.join(zh ? "" : " "), offers: offers.filter(o => JSON.stringify(apply(after.brief, o.changes)) !== now) });
  const lost = leftover.slice(0, 2).map(w => zh ? `“${w}”` : `"${w}"`).join(zh ? "和" : " or ");
  const refused = isUnfair(said), swap = after.swaps.find(x => !before?.swaps.some(y => y.id === x.id)) ?? after.swaps[0], stretch = after.picks.find(p => p.kind === "stretch");
  if (swap) actions.push({ label: swapLabel(swap, zh), changes: swap.accept });
  const over = stretch && after.brief.tenure === "rent" ? factsCost(stretch.id, after, market, homes) : undefined;
  if (over) { const step = 10 ** Math.max(1, Math.floor(Math.log10(over)) - 1) / 2, amount = Math.ceil(over / step) * step; actions.push({ label: zh ? `看到 ${money(amount, market)}` : `Show up to ${money(amount, market)}`, changes: [{ do: "budget", amount, said: money(amount, market) }] }); }
  const costly = after.filters.filter(f => f.saves && f.kind === "must").sort((a, b) => b.saves! - a.saves!)[0], must = costly && after.brief.musts.find(m => mustId(m) === costly.id);
  if (must) actions.push({ label: zh ? `去掉${quoted(must, market, true)}` : `Drop ${quoted(must, market, false)}`, changes: costly.drop });

  if (refused) out.push(refusal(zh));
  else if (after.brief.income && changes.some(c => c.do === "income")) { const n = after.filters.find(f => f.id === "scope:income")?.rulesOut ?? 0; out.push(zh ? `只留下你能申请的${n ? `，排除了 ${n} 套` : ""}。收入只留在这个页面里，不参与排序。` : `These are the ones you may apply for${n ? `, so ${n} ${n === 1 ? "is" : "are"} gone` : ""}. What you earn stays on this page and never changes the order.`); }
  else if (statesIncome(said)) out.push(zh ? "我不保存你的收入，也不按它排序。有收入限制的房子会写明。" : "I do not keep or rank by what you earn. Homes with an income limit show it.");
  if (!changes.length && !out.length && said) {
    const told = asksCost(said) || asksWhy(said) ? answer(said, all) : undefined;
    out.push(told ?? (lost ? zh ? `${lost}我没听懂，搜索没有变。` : `I did not understand ${lost}, so nothing changed.` : zh ? "这些已经算进去了，搜索没有变。" : "That is already counted, so nothing changed."));
    return reply(told ? actions.slice(0, 2) : []);
  }
  if (!after.ranked.length) {
    // The single condition that hides most homes is the one worth talking about.
    const filters = after.filters.filter(f => f.rulesOut).sort((a, b) => b.rulesOut - a.rulesOut), first = filters[0];
    const name = (f: typeof first) => { const m = after.brief.musts.find(m => f.id === mustId(m)); return f.kind === "budget" ? zh ? "预算上限" : "the budget" : m ? quoted(m, market, zh) : f.label; };
    if (refused) return reply([]);
    const near = after.closest?.[0];
    if (near && first?.kind !== "scope") {
      out.push(zh ? `今天没有房子全部符合，${near.says.zh}。` : `No home meets all of that today. T${near.says.en.slice(1)}.`);
      const drop = filters.find(f => f.kind === "must");
      return reply([...after.closest!.map(c => ({ label: zh ? zhOption(c.label) : c.label, changes: c.changes })), ...(drop ? [{ label: zh ? `去掉${name(drop)}` : `Drop ${name(drop)}`, changes: drop.drop }] : [])].slice(0, 3));
    }
    if (first?.kind === "scope") out.push(zh ? `符合的 ${first.rulesOut} 套都只给特定人群，比如学生或收入有限的家庭。` : `The ${first.rulesOut} that fit ${first.rulesOut === 1 ? "is" : "are"} ${lower(first.label.replace(/^Homes /, ""))}.`);
    else if (first) out.push(zh ? `今天没有房子全部符合。去掉${name(first)}就有 ${first.rulesOut} 套。` : `No home meets all of that today. Without ${name(first)} there ${first.rulesOut === 1 ? "is" : "are"} ${first.rulesOut}.`);
    else out.push(zh ? "今天没有房子全部符合，至少要放宽两个条件。" : "No home meets all of that today. At least two conditions have to give.");
    return reply((filters.length ? filters.slice(0, 2).map(f => ({ label: f.kind === "scope" ? zh ? "我符合，也看这些" : "I belong, show them" : zh ? `去掉${name(f)}` : `Drop ${name(f)}`, changes: f.drop }))
      : after.brief.musts.slice(0, 2).map(m => ({ label: zh ? `去掉${quoted(m, market, true)}` : `Drop ${quoted(m, market, false)}`, changes: dropMust(m) }))));
  }
  if (refused) return reply(actions.slice(0, 2));
  if (!out.length) { const first = insight(all) ?? effect(all); if (first) out.push(first); }
  if (lost) { out.push(zh ? `${lost}我没听懂。` : `I did not understand ${lost}.`); return reply(actions.slice(0, 2)); }
  const asked = after.question && after.question.ask !== before?.question?.ask ? after.question : undefined;
  if (asked) {
    out.push(zh ? questions.find(([re]) => re.test(asked.ask))?.[1] ?? asked.ask : asked.ask);
    return reply(asked.options.map(o => ({ label: zh ? zhOption(o.label) : o.label, changes: o.changes })));
  }
  return reply(actions.slice(0, 2));
}

/* ---------------------------------------------------------------- the sentence above the list */

export function compare(before: Decision, after: Decision): { arrived: string[]; left: string[]; stayed: number; bestChanged: boolean; line: string } {
  const old = new Set(before.ranked.map(r => r.id)), now = new Set(after.ranked.map(r => r.id));
  const arrived = [...now].filter(id => !old.has(id)), left = [...old].filter(id => !now.has(id)), stayed = now.size - arrived.length;
  const was = before.ranked[0], is = after.ranked[0], bestChanged = was?.id !== is?.id;
  const counts = arrived.length && left.length ? `${arrived.length} new, ${left.length} gone.` : arrived.length ? `${arrived.length} new.` : left.length ? `${left.length} gone, ${stayed} left.` : bestChanged ? "The same homes in a new order." : "The same homes.";
  let why = "";
  if (!is) why = "Nothing meets every condition.";
  else if (bestChanged && was) {
    const there = after.ranked.find(r => r.id === was.id);
    if (!there) why = `The best one changed because the last one no longer ${after.brief.budget && was.cost.total > after.brief.budget.amount ? "fits the budget" : "meets your conditions"}.`;
    else {
      const weight = (id: AimId) => after.brief.aims.find(a => a.id === id)?.weight ?? 0;
      const reason = is.reasons.map(r => ({ r, gain: weight(r.aim) * (r.score - (there.reasons.find(x => x.aim === r.aim)?.score ?? .5)) })).sort((a, b) => b.gain - a.gain)[0];
      why = reason && reason.gain > .005 ? `The best one changed: ${lower(reason.r.fact)}.` : is.cost.total < there.cost.total ? "The best one changed because it costs less." : "The best one changed.";
    }
  } else if (is && was) why = "The best one is the same.";
  return { arrived, left, stayed, bestChanged, line: [counts, why].filter(Boolean).join(" ") };
}
