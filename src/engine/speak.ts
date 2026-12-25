/**
 * What the engine says. The cards already show homes, prices and counts, so the reply only says what they cannot: what
 * was understood differently, or what a change costs, and then the one question. Two sentences, unless somebody asks.
 * A reply is in the language of the sentence, which may not be the language of the page, so it takes ids and numbers from
 * a decision and never its words.
 */
import { isChinese, type Lang, type Say } from "../i18n";
import { and, capital, counted, lower, or, quoted, spaced, type Tell } from "../i18n/say";
import { closestIn, insisted, questionIn, windows } from "./advise";
import { apply } from "./brief";
import { dropMust, factsOf, householdLabel, mustId, mustLabel, sceneOf } from "./decide";
import { factAnswer, factAsked } from "./facts";
import { isUnfair, refusal, statesIncome } from "./fair";
import { aimLabel, knowledge } from "./knowledge";
import { plain, understood } from "./language";
import { marketName } from "./names";
import { priceName } from "./prices";
import { asksCost, asksPick, asksWhy } from "./read";
import type { Access, AimId, Change, Decision, FilterCost, Home, Market, Must, PriceId, Reply, Swap } from "./types";
import { groupName, money, monthly } from "./words";

type Scene = { changes: Change[]; before?: Decision; after: Decision; market: Market; homes: Home[]; lang: Lang; about?: Home; now?: number };

/* ---------------------------------------------------------------- what was understood differently from the words */

const literally: Say = {
  en: "Big windows it is. Publishers do not state their size, so ask at the viewing.", "zh-Hans": "好，就按大窗户。发布方不公布窗户大小，看房时要问。", "zh-Hant": "好，就按大窗戶。刊登方不會公布窗戶大小，看房時要問。",
  fr: "D’accord, de grandes fenêtres. Les annonces n’en donnent pas la taille, il faut la demander à la visite.", es: "De acuerdo, ventanas grandes. Los anuncios no dicen su tamaño, así que pregunta en la visita.",
};
const instead: Record<"sun" | "floor" | "nothing", Say> = {
  sun: {
    en: "Big windows stay dark when they face a wall, so I ranked by the hours of sun each side gets.", "zh-Hans": "窗户再大，对着墙也是暗的，所以我按每一侧晒到太阳的时间来排。", "zh-Hant": "窗戶再大，對著牆也是暗的，所以我按每一側曬到太陽的時間來排。",
    fr: "Une grande fenêtre face à un mur reste sombre, alors j’ai classé selon les heures de soleil de chaque côté.", es: "Una ventana grande frente a un muro sigue siendo oscura, así que ordené por las horas de sol de cada lado.",
  },
  floor: {
    en: "Which way a window faces matters more than its size. Sun is not measured here, so floors stand in.", "zh-Hans": "采光看朝向和遮挡，不看窗户大小。这里还没有日照数据，先看楼层。", "zh-Hant": "採光看朝向和遮擋，不看窗戶大小。這裡還沒有日照資料，先看樓層。",
    fr: "L’orientation d’une fenêtre compte plus que sa taille. Le soleil n’est pas mesuré ici, l’étage en tient lieu.", es: "Importa más hacia dónde mira una ventana que su tamaño. Aquí el sol no se mide, así que me guío por la planta.",
  },
  nothing: {
    en: "Which way a window faces matters more than its size. Neither is published here, so ask which way it looks.", "zh-Hans": "采光看朝向和遮挡，不看窗户大小。这里两样都没有公布，看房时要问朝哪边。", "zh-Hant": "採光看朝向和遮擋，不看窗戶大小。這裡兩樣都沒有公布，看房時要問朝哪邊。",
    fr: "L’orientation d’une fenêtre compte plus que sa taille. Ici, rien de cela n’est publié\u00a0: demandez de quel côté elle donne.", es: "Importa más hacia dónde mira una ventana que su tamaño. Aquí no se publica ninguna de las dos cosas, así que pregunta hacia dónde da.",
  },
};
const unmeasured: Tell<[aim: string]> = {
  en: a => `${a} is not measured here, so it cannot move the list. Ask at the viewing.`, "zh-Hans": a => `这里还量不了“${a}”，我记下了，看房时要问。`, "zh-Hant": a => `這裡還量不了「${a}」，我記下了，看房時要問。`,
  fr: a => `${a}\u00a0: ce n’est pas mesuré ici, donc la liste ne change pas. Posez la question à la visite.`, es: a => `${a}: aquí no se mide, así que no cambia la lista. Pregúntalo en la visita.`,
};
/** A condition that nobody here publishes hides no home, and that has to be said. For a wheelchair the next step has to be said too. */
const unstated: { accessible: Say; queue: Say; any: Tell<[what: string]> } = {
  queue: { en: "How long people queued is not published here, so your years rule nothing out. Ask the publisher.", "zh-Hans": "这里没有公布别人排了多久，所以没有按你的年数排除房子，要问发布方。", "zh-Hant": "這裡沒有公布別人排了多久，所以沒有按你的年數排除房子，要問刊登方。", fr: "Ici, les temps d’attente ne sont pas publiés, donc votre ancienneté n’écarte rien. Demandez à l’annonceur.", es: "Aquí no se publica cuánto esperó la gente, así que tus años no descartan nada. Pregunta al anunciante." },
  accessible: {
    en: "No publisher here states step-free access, so I left no home out for it. Ask about steps, door widths and the lift before you apply.", "zh-Hans": "这里没有发布方说明是否无障碍，所以没有因此排除房子。申请前要问清台阶、门宽和电梯。", "zh-Hant": "這裡沒有刊登方說明是否無障礙，所以沒有因此排除房子。申請前要問清楚台階、門寬和電梯。",
    fr: "Ici, aucun annonceur n’indique si l’accès est sans marches, donc je n’ai écarté aucun logement pour cela. Demandez les marches, la largeur des portes et l’ascenseur avant de candidater.", es: "Aquí ningún anunciante indica si el acceso es sin escalones, así que no he descartado ninguna vivienda por eso. Pregunta por escalones, ancho de puertas y ascensor antes de solicitarla.",
  },
  any: { en: w => `No publisher here states this: ${w}. So it rules nothing out, and you have to ask.`, "zh-Hans": w => `这里没有发布方说明${w}，所以没有因此排除房子，要问。`, "zh-Hant": w => `這裡沒有刊登方說明${w}，所以沒有因此排除房子，要問。`, fr: w => `Ici, aucun annonceur n’indique ceci\u00a0: ${w}. Rien n’est donc écarté, il faut demander.`, es: w => `Aquí ningún anunciante indica esto: ${w}. Por eso no descarta nada y hay que preguntar.` },
};
function insight({ changes, before, after, market, homes, lang }: Scene): string | undefined {
  const { stated, queued } = factsOf(homes, market), asked = changes.flatMap(c => c.do === "must" && c.must.key === "feature" && c.must.want && !stated.has(c.must.feature) ? [c.must] : []);
  if (asked.some(m => m.feature === "accessible")) return unstated.accessible[lang];
  if (!queued && changes.some(c => c.do === "must" && c.must.key === "queue")) return unstated.queue[lang];
  const aims = changes.flatMap(c => c.do === "aim" && c.aim.said ? [c.aim] : []), light = aims.find(a => a.id === "light" && windows.test(plain(a.said)));
  if (light && (light.mode === "literal" || insisted(light.said))) return literally[lang];
  if (light) return instead[market.measures.includes("sun") ? "sun" : homes.some(h => h.floor != null) ? "floor" : "nothing"][lang];
  const missing = aims.find(a => ["light", "quiet", "view", "daily"].includes(a.id) && !knowledge[a.id].needs.some(m => market.measures.includes(m)));
  if (missing) return unmeasured[lang](aimLabel(missing, undefined, lang));
  // What people overlook about a balcony or a supermarket does not help somebody who asked for the sea or a gym.
  const fresh = aims.find(a => !before?.brief.aims.some(b => b.id === a.id && b.said) && (a.id !== "commute" || !after.brief.goTo) && !((a.id === "outdoors" || a.id === "daily") && a.mode));
  if (fresh) return knowledge[fresh.id].overlooked[lang];
  const unknown = asked.find(m => m.feature !== "pets"); return unknown && unstated.any[lang](quotedMust(unknown, market, lang));
}

/* ---------------------------------------------------------------- what the last change did, in money or homes */

const quotedMust = (must: Must, market: Market, lang: Lang) => quoted(mustLabel(must, market, lang), lang);
const homesWord = (n: number, lang: Lang) => ({ en: () => counted(lang, n, "home", "homes"), "zh-Hans": () => `${n} 套`, "zh-Hant": () => `${n} 間`, fr: () => counted(lang, n, "logement", "logements"), es: () => counted(lang, n, "vivienda", "viviendas") })[lang]();
const rulesOut: Tell<[what: string, homes: string, saves?: string]> = {
  en: (w, n, m) => `${w} rules out ${n}${m ? ` and costs about ${m} a month` : ""}.`, "zh-Hans": (w, n, m) => `${w}排除了 ${n}${m ? `，每月大约多花 ${m}` : ""}。`, "zh-Hant": (w, n, m) => `${w}排除了 ${n}${m ? `，每月大約多花 ${m}` : ""}。`,
  fr: (w, n, m) => `${w} écarte ${n}${m ? ` et coûte environ ${m} par mois` : ""}.`, es: (w, n, m) => `${w} descarta ${n}${m ? ` y cuesta unos ${m} al mes` : ""}.`,
};
const lowerBudget: Record<"same" | "gone", Say> = {
  same: { en: "The lower budget costs you nothing: the best home still fits.", "zh-Hans": "预算低一点，最合适的还是同一套。", "zh-Hant": "預算低一點，最合適的還是同一間。", fr: "Ce budget plus bas ne vous coûte rien\u00a0: le logement le plus adapté y entre toujours.", es: "El presupuesto más bajo no te cuesta nada: la que mejor encaja sigue dentro." },
  gone: { en: "The home that was best no longer fits the lower budget.", "zh-Hans": "预算低一点，之前最合适的那套就超出了。", "zh-Hant": "預算低一點，之前最合適的那間就超出了。", fr: "Le logement qui convenait le mieux dépasse ce budget plus bas.", es: "La vivienda que mejor encajaba ya no entra en el presupuesto más bajo." },
};
const another: Tell<[more: string]> = { en: m => `Another ${m} a month would buy a clearly better home.`, "zh-Hans": m => `每月再多 ${m}，就有明显更合适的。`, "zh-Hant": m => `每月再多 ${m}，就有明顯更合適的。`, fr: m => `Avec ${m} de plus par mois, il y a nettement mieux.`, es: m => `Con ${m} más al mes hay una claramente mejor.` };
const nothingBetter: Say = { en: "Paying a tenth more buys nothing clearly better today.", "zh-Hans": "再多花一成，今天也买不到明显更好的。", "zh-Hant": "再多花一成，今天也找不到明顯更好的。", fr: "Payer dix pour cent de plus n’apporte rien de nettement mieux aujourd’hui.", es: "Pagar un diez por ciento más no da hoy nada claramente mejor." };
/** Another market, and what became of the budget and the places: a budget stays unless the money there is another one, places never do. */
const moved: { to: Tell<[city: string]>; kept: Tell<[budget: string]>; money: Say; places: Say } = {
  to: { en: c => `Now looking in ${c}.`, "zh-Hans": c => spaced(`现在看的是${c}。`), "zh-Hant": c => spaced(`現在看的是${c}。`), fr: c => `Je cherche maintenant à ${c}.`, es: c => `Ahora busco en ${c}.` },
  kept: { en: b => `Your budget of ${b} stays.`, "zh-Hans": b => `预算 ${b} 保留。`, "zh-Hant": b => `預算 ${b} 保留。`, fr: b => `Votre budget de ${b} reste.`, es: b => `Tu presupuesto de ${b} se mantiene.` },
  money: { en: "Rents there are in another currency, so the budget starts over.", "zh-Hans": "那里用另一种货币，预算要重新说。", "zh-Hant": "那裡用另一種貨幣，預算要重新說。", fr: "La monnaie n’est pas la même, donc le budget est à redonner.", es: "Allí se paga en otra moneda, así que el presupuesto empieza de cero." },
  places: { en: "Places start over.", "zh-Hans": "地点要重新说。", "zh-Hant": "地點要重新說。", fr: "Les lieux sont à redonner.", es: "Los lugares empiezan de cero." },
};
/** Places to leave out, and how many homes that takes away today. */
const leftOut: Tell<[places: string, homes: number]> = {
  en: (p, n) => n ? `I left out ${p}, which takes away ${homesWord(n, "en")}.` : `I left out ${p}. That takes no home away today.`, "zh-Hans": (p, n) => spaced(n ? `已排除 ${p}，少了 ${n} 套。` : `已排除 ${p}，今天没有因此减少房子。`), "zh-Hant": (p, n) => spaced(n ? `已排除 ${p}，少了 ${n} 間。` : `已排除 ${p}，今天沒有因此減少房子。`),
  fr: (p, n) => n ? `J’ai écarté ${p}, soit ${homesWord(n, "fr")} de moins.` : `J’ai écarté ${p}. Aujourd’hui, cela n’enlève aucun logement.`, es: (p, n) => n ? `He dejado fuera ${p}, ${homesWord(n, "es")} menos.` : `He dejado fuera ${p}. Hoy eso no quita ninguna vivienda.`,
};
const opened: Tell<[n: number]> = { en: n => `That opens up ${counted("en", n, "more home", "more homes")}.`, "zh-Hans": n => `放开以后，多了 ${n} 套可选。`, "zh-Hant": n => `放寬以後，多了 ${n} 間可選。`, fr: n => `Cela ouvre ${counted("fr", n, "logement", "logements")} de plus.`, es: n => `Con eso ${n === 1 ? "aparece" : "aparecen"} ${counted("es", n, "vivienda", "viviendas")} más.` };
const dropped: Say = { en: "Done, that no longer counts.", "zh-Hans": "好，不再考虑这一条。", "zh-Hant": "好，不再考慮這一條。", fr: "C’est fait, ce critère ne compte plus.", es: "Hecho, eso ya no cuenta." };
const measured: Tell<[place: string]> = { en: p => `Trips are now measured door to door to ${p}.`, "zh-Hans": p => `现在按到 ${p} 门到门的时间来算。`, "zh-Hant": p => `現在按到 ${p} 門到門的時間來算。`, fr: p => `Les trajets sont maintenant mesurés porte à porte jusqu’à ${p}.`, es: p => `Los trayectos se miden ahora de puerta a puerta hasta ${p}.` };
const perHead: Say = { en: "Space now means floor area for each of you.", "zh-Hans": "现在按每个人能分到的面积来看空间。", "zh-Hant": "現在按每個人能分到的面積來看空間。", fr: "L’espace se compte maintenant en surface par personne.", es: "El espacio se cuenta ahora en metros por persona." };
const reserved: Say = { en: "Homes reserved for certain groups now follow what you told me.", "zh-Hans": "只给特定人群的房子也按你说的算进来了。", "zh-Hant": "只給特定族群的房子也按你說的算進來了。", fr: "Les logements réservés à certains publics sont maintenant filtrés selon votre situation.", es: "Las viviendas reservadas a ciertos grupos se ajustan ahora a tu situación." };
const anyIncome: Say = { en: "Income limits are no longer checked, so compare each one with your income before you apply.", "zh-Hans": "不再检查收入要求了，申请前要自己核对每一套的限制。", "zh-Hant": "不再檢查收入要求了，申請前要自己核對每一間的限制。", fr: "Les plafonds de revenus ne sont plus vérifiés, comparez chacun avec vos revenus avant de candidater.", es: "Los límites de ingresos ya no se comprueban, así que compara cada uno con los tuyos antes de solicitarla." };
/** What is said when nothing else is worth saying, so that no change is answered with silence. */
const updated: Tell<[homes: number]> = { en: n => `Done, ${counted("en", n, "home meets", "homes meet")} your conditions now.`, "zh-Hans": n => `好了，现在有 ${n} 套符合你的条件。`, "zh-Hant": n => `好了，現在有 ${n} 間符合你的條件。`, fr: n => `C’est fait, ${counted("fr", n, "logement répond", "logements répondent")} maintenant à vos critères.`, es: n => `Hecho, ahora ${counted("es", n, "vivienda cumple", "viviendas cumplen")} tus criterios.` };
const heavier: Say = { en: "Done, that weighs more now.", "zh-Hans": "好，这一条现在更重要了。", "zh-Hant": "好，這一條現在更重要了。", fr: "C’est fait, ce critère pèse plus lourd.", es: "Hecho, eso pesa más ahora." };
function effect({ changes, before, after, market, homes, lang }: Scene): string | undefined {
  if (changes.some(c => c.do === "market") && before?.brief.market !== after.brief.market) {
    const was = before?.brief, now = after.brief.budget, out = [moved.to[lang](marketName(market, lang))];
    if (now && was?.budget?.amount === now.amount) out.push(moved.kept[lang](money(now.amount, market))); else if (was?.budget && !now) out.push(moved.money[lang]);
    if (was && (was.goTo && !after.brief.goTo || was.musts.some(m => ["area", "notArea", "commute"].includes(m.key)) && !after.brief.musts.some(m => ["area", "commute"].includes(m.key)))) out.push(moved.places[lang]);
    return out.join(isChinese(lang) ? "" : " ");
  }
  const away = changes.flatMap(c => c.do === "must" && c.must.key === "notArea" ? [c.must] : []).pop();
  const gone = away && after.filters.find(f => f.id === mustId(away))?.rulesOut || 0;
  if (away && after.ranked.length && (gone || !changes.some(c => c.do === "must" && c.must !== away))) return leftOut[lang](isChinese(lang) ? away.names.join("、") : and(away.names, lang), gone);
  const last = [...changes].reverse(), must = last.flatMap(c => c.do === "must" ? [c.must] : []).map(m => ({ m, f: after.filters.find(f => f.id === mustId(m)) })).filter(x => x.f?.rulesOut).sort((a, b) => (b.f!.saves ?? 0) - (a.f!.saves ?? 0) || b.f!.rulesOut - a.f!.rulesOut)[0];
  if (must) { const { m, f } = must; return rulesOut[lang](quotedMust(m, market, lang), homesWord(f!.rulesOut, lang), f!.saves ? money(f!.saves, market) : undefined); }
  const stretch = after.picks.find(p => p.kind === "stretch"), budget = after.brief.budget;
  if (budget && changes.some(c => c.do === "budget" && c.amount)) {
    // After "cheaper", what matters is what the smaller budget gives up.
    if (before?.brief.budget && before.brief.market === after.brief.market && before.brief.budget.amount > budget.amount) return lowerBudget[before.ranked[0]?.id === after.ranked[0]?.id ? "same" : "gone"][lang];
    const cost = stretch && after.brief.tenure === "rent" ? costIn(stretch.id, after, market, homes) : undefined;
    return cost ? another[lang](money(cost - budget.amount, market)) : stretch ? undefined : nothingBetter[lang];
  }
  if (last.some(c => c.do === "income" && !c.year)) return anyIncome[lang];
  if (before && last.some(c => c.do === "dropAim" || c.do === "dropMust" || c.do === "budget")) { const more = after.ranked.length - before.ranked.length; return more > 0 ? opened[lang](more) : dropped[lang]; }
  if (last.some(c => c.do === "goTo" && c.place)) return measured[lang](after.brief.goTo!.name);
  if (last.some(c => c.do === "people" && c.count)) return perHead[lang];
  if (last.some(c => c.do === "belongsTo")) return reserved[lang];
  return last.some(c => c.do === "aim") ? heavier[lang] : undefined;
}
const costIn = (id: string, after: Decision, market: Market, homes: Home[]) => { const home = homes.find(h => h.id === id); return home && factsOf(homes, market).costs.get(after.brief.tenure + (after.brief.goTo?.at.join() ?? ""))?.[homes.indexOf(home)]; };

/* ---------------------------------------------------------------- questions about the result */

/** What a question is about, in the words the reader works with. */
const topics: [RegExp, PriceId][] = [[/balcon|balkong|阳台/, "balcony"], [/\bnew|nybyg|新/, "newBuild"], [/lift|elevator|hiss|电梯/, "lift"], [/sun|light|bright|ljus|阳光|采光|日照|太阳/, "sun"], [/quiet|calm|nois|tyst|安静|吵/, "calm"], [/floor|vaning|楼层|高一层/, "floor"], [/central|centre|center|centrum|close|near|commute|市中心|近|通勤/, "closer"], [/m2|size|space|spacious|big|sq|storre|面积|平|大/, "size"]];
const priced: Tell<[what: string, about: string, low: string, high: string, rents: number]> = {
  en: (w, a, l, h, n) => `${w} costs about ${a} a month today, somewhere from ${l} to ${h}. That comes from ${counted("en", n, "published rent", "published rents")}.`,
  "zh-Hans": (w, a, l, h, n) => `${w}，今天大约每月多 ${a}，在 ${l} 到 ${h} 之间。这是从 ${n} 套房子的租金里算出来的。`, "zh-Hant": (w, a, l, h, n) => `${w}，今天大約每月多 ${a}，在 ${l} 到 ${h} 之間。這是從 ${n} 間房子的租金裡算出來的。`,
  fr: (w, a, l, h, n) => `${w}, c’est environ ${a} par mois aujourd’hui, entre ${l} et ${h}. Ce chiffre vient de ${counted("fr", n, "loyer publié", "loyers publiés")}.`, es: (w, a, l, h, n) => `${w} cuesta hoy unos ${a} al mes, entre ${l} y ${h}. El dato sale de ${counted("es", n, "alquiler publicado", "alquileres publicados")}.`,
};
const noGuess: Say = { en: "Today’s rents do not show a clear price for that, so I will not guess.", "zh-Hans": "今天的租金里看不出它明确的价格，所以我不猜。", "zh-Hant": "今天的租金裡看不出它明確的價格，所以我不猜。", fr: "Les loyers du jour ne donnent pas de prix clair pour cela, alors je ne devine pas.", es: "Los alquileres de hoy no muestran un precio claro para eso, así que no voy a adivinar." };
const comesFirst: Tell<[name: string, facts: string, cost: string]> = {
  en: (h, f, c) => `${h} comes first: ${f || "it meets your conditions best"}, for ${c}.`, "zh-Hans": (h, f, c) => `${h} 排在最前：${f || "它最符合你的条件"}，${c}。`, "zh-Hant": (h, f, c) => `${h} 排在最前面：${f || "它最符合你的條件"}，${c}。`,
  fr: (h, f, c) => `${h} arrive en tête\u00a0: ${f || "c’est celui qui répond le mieux à vos critères"}, pour ${c}.`, es: (h, f, c) => `${h} va primero: ${f || "es la que mejor cumple tus criterios"}, por ${c}.`,
};
const theOther: Tell<[name: string, facts: string, cost: string]> = {
  en: (h, f, c) => `${h} costs ${c}${f && `: ${f}`}.`, "zh-Hans": (h, f, c) => `${h} 是 ${c}${f && `：${f}`}。`, "zh-Hant": (h, f, c) => `${h} 是 ${c}${f && `：${f}`}。`, fr: (h, f, c) => `${h} coûte ${c}${f && `\u00a0: ${f}`}.`, es: (h, f, c) => `${h} cuesta ${c}${f && `: ${f}`}.`,
};
/** "Why", "compare" and "what does a balcony cost" get an answer from today's homes, up to three sentences. */
function answer(said: string, { after, market, homes, lang, about, now }: Scene): string | undefined {
  const fact = factAnswer(said, about, market, lang, now); if (fact) return fact;
  if (asksCost(said)) {
    const words = understood(said), topic = topics.find(([re]) => re.test(words)), price = topic && after.prices.find(p => p.id === topic[1]), [about, low, high] = price ? [price.perMonth, price.low, price.high].map(n => money(n, market)) : [];
    return price ? priced[lang](priceName(price.id, market, lang), about, low, high, price.homes) : noGuess[lang];
  }
  const [best, next] = [after.ranked[0], after.ranked[1]]; if (!best) return undefined;
  const scene = sceneOf(factsOf(homes, market), after.brief), home = (id: string) => homes.find(h => h.id === id)!;
  const facts = (id: string) => after.brief.aims.filter(a => knowledge[a.id].score(home(id), scene, a.mode).basis !== "unknown").sort((a, b) => b.weight - a.weight).slice(0, 2).map(a => lower(knowledge[a.id].fact(home(id), scene, lang, a.mode))).join(isChinese(lang) ? "，" : ", ");
  const value = after.picks.find(p => p.kind === "value"), other = value ? after.ranked.find(r => r.id === value.id)! : next;
  const first = comesFirst[lang](home(best.id).title, facts(best.id), monthly(best.cost.total, market, lang));
  return other ? first + (isChinese(lang) ? "" : " ") + theOther[lang](home(other.id).title, facts(other.id), money(other.cost.total, market)) : first;
}

/* ---------------------------------------------------------------- the reply */

/* Offers are buttons, so each says what it does in a few formal words, also to somebody who has not read the reply. */
const swapNames: Record<Swap["id"], Say> = {
  "balcony-park": { en: "Accept a park instead of a balcony", "zh-Hans": "用附近公园代替阳台", "zh-Hant": "以附近公園代替陽台", fr: "Accepter un parc au lieu d’un balcon", es: "Aceptar un parque en lugar de balcón" },
  "new-condition": { en: "Include older homes in good condition", "zh-Hans": "包含状况良好的旧房", "zh-Hant": "包含屋況良好的舊屋", fr: "Inclure l’ancien en bon état", es: "Incluir viviendas antiguas en buen estado" },
  "rooms-size": { en: "Search by size instead of rooms", "zh-Hans": "按面积搜索，不限房间数", "zh-Hant": "按面積搜尋，不限房間數", fr: "Chercher par surface, sans nombre de pièces", es: "Buscar por superficie, no por habitaciones" },
  "floor-view": { en: "Search by view instead of floor", "zh-Hans": "按视野搜索，不限楼层", "zh-Hant": "按視野搜尋，不限樓層", fr: "Chercher par vue, sans condition d’étage", es: "Buscar por vistas, no por planta" },
  "area-minutes": { en: "Include homes within 30\u00a0minutes", "zh-Hans": "包含 30\u00a0分钟内可达的房源", "zh-Hant": "包含 30\u00a0分鐘內可達的物件", fr: "Inclure les logements à moins de 30\u00a0minutes", es: "Incluir viviendas a menos de 30\u00a0minutos" },
};
export const swapLabel = (swap: Pick<Swap, "id">, lang: Lang = "en") => swapNames[swap.id][lang];
const showUpTo: Tell<[amount: string]> = { en: a => `Raise the budget to ${a}`, "zh-Hans": a => `预算提高到 ${a}`, "zh-Hant": a => `預算提高到 ${a}`, fr: a => `Porter le budget à ${a}`, es: a => `Subir el presupuesto a ${a}` };
const without: Tell<[what: string]> = { en: w => `Remove ${w}`, "zh-Hans": w => `移除${w}`, "zh-Hant": w => `移除${w}`, fr: w => `Retirer ${w}`, es: w => `Quitar ${w}` };
const mayApplyFor: Tell<[gone: number]> = {
  en: n => `These are the ones you may apply for${n ? `, so ${n} ${n === 1 ? "is" : "are"} gone` : ""}.`, "zh-Hans": n => `只留下你能申请的${n ? `，排除了 ${n} 套` : ""}。`, "zh-Hant": n => `只留下你能申請的${n ? `，排除了 ${n} 間` : ""}。`,
  fr: n => `Voici ceux auxquels vous pouvez candidater${n ? `, ${homesWord(n, "fr")} en moins` : ""}.`, es: n => `Estas son las que puedes solicitar${n ? `, ${homesWord(n, "es")} menos` : ""}.`,
};
const staysHere: Say = { en: "What you earn stays on this page and never changes the order.", "zh-Hans": "收入只留在这个页面里，不参与排序。", "zh-Hant": "收入只留在這個頁面裡，不參與排序。", fr: "Vos revenus restent sur cette page et ne changent jamais l’ordre.", es: "Lo que ganas se queda en esta página y nunca cambia el orden." };
const incomeAside: Say = { en: "I do not keep or rank by what you earn. Homes with an income limit show it.", "zh-Hans": "我不保存你的收入，也不按它排序。有收入限制的房子会写明。", "zh-Hant": "我不保存你的收入，也不按它排序。有收入限制的房子會寫明。", fr: "Je ne garde pas vos revenus et je ne classe pas d’après eux. Les logements sous plafond de revenus l’indiquent.", es: "No guardo lo que ganas ni ordeno por ello. Las viviendas con límite de ingresos lo indican." };
/* Words that no home can answer yet are where the interesting part starts, so the reply asks what is behind them. */
const lostOnly: Tell<[words: string]> = {
  en: w => `I cannot tie ${w} to a home yet. What bothers you most about where you live now?`, "zh-Hans": w => `${w}我还对应不到具体的房子。现在住的地方，最让你不满意的是什么？`, "zh-Hant": w => `${w}我還對應不到具體的房子。現在住的地方，最讓你不滿意的是什麼？`,
  fr: w => `Je ne sais pas encore relier ${w} à un logement. Qu’est-ce qui vous gêne le plus là où vous vivez\u00a0?`, es: w => `Todavía no sé relacionar ${w} con una vivienda. ¿Qué es lo que más te molesta de donde vives ahora?`,
};
const lostToo: Tell<[words: string]> = {
  en: w => `I have not used ${w} yet. What would it change in your day?`, "zh-Hans": w => `${w}还没有用上，它对你的日常意味着什么？`, "zh-Hant": w => `${w}還沒有用上，它對你的日常意味著什麼？`,
  fr: w => `Je n’ai pas encore utilisé ${w}. Qu’est-ce que cela changerait dans vos journées\u00a0?`, es: w => `Aún no he usado ${w}. ¿Qué cambiaría en tu día a día?`,
};
const greeting = /^\W*(?:(?:hi|hello|hey|good (?:morning|afternoon|evening)|hej|bonjour|bonsoir|salut|hola|buen[oa]s(?: (?:dias|tardes|noches))?)(?: (?:there|deephome|you|a tous|que tal))?|你好|您好|嗨|哈[喽啰]|在吗|早上好|晚上好)[\W啊呀吗]*$/;
const welcome: Say = {
  en: "Hello. Leave the conditions aside for a moment: what makes you want to move?", "zh-Hans": "你好。先不用想条件，说说是什么让你想换个地方住？", "zh-Hant": "你好。先不用想條件，說說是什麼讓你想換個地方住？",
  fr: "Bonjour. Laissez les critères de côté un instant\u00a0: qu’est-ce qui vous donne envie de déménager\u00a0?", es: "Hola. Deja los criterios a un lado por un momento: ¿qué te hace querer mudarte?",
};
/** What usually drives people out of a home, each as an answer to those questions and as what follows from it. */
const troubles: [AimId, Say][] = [
  ["quiet", { en: "Too noisy", "zh-Hans": "现在的家太吵", "zh-Hant": "現在的家太吵", fr: "Trop bruyant", es: "Demasiado ruido" }], ["light", { en: "Too dark", "zh-Hans": "光线太暗", "zh-Hant": "光線太暗", fr: "Trop sombre", es: "Poca luz" }],
  ["space", { en: "Too small", "zh-Hans": "空间太小", "zh-Hant": "空間太小", fr: "Trop petit", es: "Poco espacio" }], ["commute", { en: "Too far from work", "zh-Hans": "通勤太远", "zh-Hant": "通勤太遠", fr: "Trop loin du travail", es: "Lejos del trabajo" }],
];
const already: Say = { en: "That is already counted, so nothing changed.", "zh-Hans": "这些已经算进去了，搜索没有变。", "zh-Hant": "這些已經算進去了，搜尋沒有變。", fr: "C’est déjà pris en compte, donc rien n’a changé.", es: "Eso ya se tiene en cuenta, así que no ha cambiado nada." };
const none: Say = { en: "No home meets all of that today", "zh-Hans": "今天没有房子全部符合", "zh-Hant": "今天沒有房子全部符合", fr: "Aucun logement ne réunit tout cela aujourd’hui", es: "Hoy ninguna vivienda cumple todo eso" };
const orElse: Tell<[what: string, n: number]> = { en: (w, n) => `Without ${w} there ${n === 1 ? "is" : "are"} ${n}.`, "zh-Hans": (w, n) => `去掉${w}就有 ${n} 套。`, "zh-Hant": (w, n) => `去掉${w}就有 ${n} 間。`, fr: (w, n) => `Sans ${w}, il y en a ${n}.`, es: (w, n) => `Sin ${w} hay ${n}.` };
const twoAtLeast: Say = { en: "At least two conditions have to give.", "zh-Hans": "至少要放宽两个条件。", "zh-Hant": "至少要放寬兩個條件。", fr: "Il faut assouplir au moins deux critères.", es: "Hay que ceder en al menos dos criterios." };
const theBudget: Say = { en: "the budget", "zh-Hans": "预算上限", "zh-Hant": "預算上限", fr: "le budget", es: "el presupuesto" };
const includeGroup: Tell<[who: string]> = { en: w => `Include homes for ${w}`, "zh-Hans": w => `包含仅限${w}的房源`, "zh-Hant": w => `包含僅限${w}的物件`, fr: w => `Inclure les logements réservés ${w}`, es: w => `Incluir viviendas solo para ${w}` };
const includeLimits: Record<"income" | "people", Say> = {
  income: { en: "Include homes with other income limits", "zh-Hans": "包含其他收入要求的房源", "zh-Hant": "包含其他收入要求的物件", fr: "Inclure d’autres plafonds de revenus", es: "Incluir otros límites de ingresos" },
  people: { en: "Include homes for other household sizes", "zh-Hans": "包含其他人数要求的房源", "zh-Hant": "包含其他人數要求的物件", fr: "Inclure d’autres tailles de foyer", es: "Incluir otros tamaños de hogar" },
};
/** The income is outside every limit: how many homes would fit, and how far the nearest limit is. `under` when the income is too low for it. */
const outside: Record<"under" | "over", Tell<[n: number, year: string, limit: string, off: string]>> = {
  under: {
    en: (n, y, l, o) => `${counted("en", n, "home", "homes")} would fit, but ${n === 1 ? "its income limits do" : "their income limits do"} not include ${y} a year. The nearest limit starts at ${l}, ${o} above that.`, "zh-Hans": (n, y, l, o) => `有 ${n} 套本来合适，但收入要求不含年收入 ${y}。最接近的从 ${l} 起，差 ${o}。`, "zh-Hant": (n, y, l, o) => `有 ${n} 間本來合適，但收入要求不含年收入 ${y}。最接近的從 ${l} 起，差 ${o}。`,
    fr: (n, y, l, o) => `${counted("fr", n, "logement conviendrait", "logements conviendraient")}, mais les revenus demandés n’incluent pas ${y} par an. Le seuil le plus proche est de ${l}, soit ${o} de plus.`, es: (n, y, l, o) => `${n === 1 ? "Encajaría" : "Encajarían"} ${counted("es", n, "vivienda", "viviendas")}, pero los ingresos que piden no incluyen ${y} al año. El límite más cercano empieza en ${l}, ${o} más.`,
  },
  over: {
    en: (n, y, l, o) => `${counted("en", n, "home", "homes")} would fit, but ${n === 1 ? "its income limits do" : "their income limits do"} not include ${y} a year. The nearest limit ends at ${l}, ${o} below that.`, "zh-Hans": (n, y, l, o) => `有 ${n} 套本来合适，但收入要求不含年收入 ${y}。最接近的上限是 ${l}，你的收入高出 ${o}。`, "zh-Hant": (n, y, l, o) => `有 ${n} 間本來合適，但收入要求不含年收入 ${y}。最接近的上限是 ${l}，你的收入高出 ${o}。`,
    fr: (n, y, l, o) => `${counted("fr", n, "logement conviendrait", "logements conviendraient")}, mais les revenus demandés n’incluent pas ${y} par an. Le plafond le plus proche est de ${l}, soit ${o} de moins.`, es: (n, y, l, o) => `${n === 1 ? "Encajaría" : "Encajarían"} ${counted("es", n, "vivienda", "viviendas")}, pero los ingresos que piden no incluyen ${y} al año. El límite más cercano llega hasta ${l}, ${o} menos.`,
  },
};
const onlyFor: Tell<[n: number, who: string]> = {
  en: (n, who) => `The ${n} that fit ${n === 1 ? "is" : "are"} only for ${who}.`, "zh-Hans": (n, who) => `符合的 ${n} 套只给${who}。`, "zh-Hant": (n, who) => `符合的 ${n} 間只給${who}。`,
  fr: (n, who) => n === 1 ? `Le seul qui convient est réservé ${who}.` : `Les ${n} qui conviennent sont réservés ${who}.`, es: (n, who) => n === 1 ? `La única que encaja es solo para ${who}.` : `Las ${n} que encajan son solo para ${who}.`,
};
/** The groups that a condition would let in, beyond the ones they belong to. */
const groupsOf = (filter: FilterCost, { after }: Scene) => filter.drop.flatMap(c => c.do === "belongsTo" ? c.groups : []).filter(g => !after.brief.belongsTo.includes(g)) as Access["only"];
/** A condition about who may apply, as an offer. It never asks anybody to say that they belong to a group. */
function including(filter: FilterCost, scene: Scene) {
  const { lang } = scene, names = groupsOf(filter, scene).map(g => groupName(g, lang));
  return names.length ? includeGroup[lang](or(lang === "fr" ? names.map(name => `aux ${name}`) : names, lang)) : includeLimits[filter.drop.some(c => c.do === "people") ? "people" : "income"][lang];
}
/** Homes that would fit but are for somebody else: for a group, or for a household of another size or income. */
function reservedFor(filter: FilterCost, scene: Scene) {
  const { after, market, lang } = scene, n = filter.rulesOut, groups = groupsOf(filter, scene), { limit } = filter;
  if (limit) return outside[limit.off > 0 ? "under" : "over"][lang](n, money(after.brief.income!, market), money(limit.amount, market), money(Math.abs(limit.off), market));
  if (groups.length) { const names = groups.map(g => groupName(g, lang)); return onlyFor[lang](n, or(lang === "fr" ? names.map(name => `aux ${name}`) : names, lang)); }
  const who = householdLabel(after.brief, market, lang);
  return {
    en: `The ${n} that fit ${n === 1 ? "is" : "are"} not open to ${who}.`, "zh-Hans": spaced(`符合的 ${n} 套不接受${who}。`), "zh-Hant": spaced(`符合的 ${n} 間不接受${who}。`),
    fr: n === 1 ? `Le seul qui convient n’est pas ouvert à ${who}.` : `Les ${n} qui conviennent ne sont pas ouverts à ${who}.`, es: n === 1 ? `La única que encaja no admite a ${who}.` : `Las ${n} que encajan no admiten a ${who}.`,
  }[lang];
}

export function speak({ said = "", lang = "en", changes, before, after, market, homes, leftover = [], about, now: at }: { said?: string; lang?: Lang; changes: Change[]; before?: Decision; after: Decision; market: Market; homes: Home[]; leftover?: string[]; /** The home that is open, for questions about it. */ about?: Home; now?: Date }): Reply {
  const scene: Scene = { changes, before, after, market, homes, lang, about, now: at?.getTime() }, zh = isChinese(lang), gap = zh ? "" : " ", stop = zh ? "。" : ".", out: string[] = [], actions: Reply["offers"] = [];
  // An offer that would leave the brief as it is has nothing to offer.
  const now = JSON.stringify(after.brief), reply = (offers: Reply["offers"]): Reply => ({ text: out.join(gap), offers: offers.filter(o => JSON.stringify(apply(after.brief, o.changes)) !== now) });
  const lost = or(leftover.filter(words => !asksPick(words)).slice(0, 2).map(words => quoted(words, lang)), lang);
  const refused = isUnfair(said), swap = after.swaps.find(x => !before?.swaps.some(y => y.id === x.id)) ?? after.swaps[0], stretch = after.picks.find(p => p.kind === "stretch");
  if (swap) actions.push({ label: swapLabel(swap, lang), changes: swap.accept });
  const over = stretch && after.brief.tenure === "rent" ? costIn(stretch.id, after, market, homes) : undefined;
  if (over) { const step = 10 ** Math.max(1, Math.floor(Math.log10(over)) - 1) / 2, amount = Math.ceil(over / step) * step; actions.push({ label: showUpTo[lang](money(amount, market)), changes: [{ do: "budget", amount, said: money(amount, market) }] }); }
  const costly = after.filters.filter(f => f.saves && f.kind === "must").sort((a, b) => b.saves! - a.saves!)[0], must = costly && after.brief.musts.find(m => mustId(m) === costly.id);
  if (must) actions.push({ label: without[lang](quotedMust(must, market, lang)), changes: costly.drop });

  if (refused) out.push(refusal[lang]);
  else if (after.brief.income && changes.some(c => c.do === "income")) { if (after.ranked.length) out.push(mayApplyFor[lang](after.filters.find(f => f.id === "scope:income")?.rulesOut ?? 0)); out.push(staysHere[lang]); }
  else if (statesIncome(said)) out.push(incomeAside[lang]);
  if (!changes.length && !out.length && said) {
    const told = factAsked(said) || asksCost(said) || asksWhy(said) || asksPick(said) ? answer(said, scene) : undefined, hello = !told && greeting.test(plain(said));
    out.push(told ?? (hello ? welcome[lang] : lost ? lostOnly[lang](lost) : already[lang]));
    return reply(told ? actions.slice(0, 2) : hello || lost ? troubles.filter(([id]) => !after.brief.aims.some(a => a.id === id && a.said)).map(([id, label]) => ({ label: label[lang], changes: [{ do: "aim", aim: { id, weight: .7, said: label[lang] } }] })) : []);
  }
  if (!after.ranked.length) {
    // The single condition that hides most homes is the one worth talking about.
    const filters = after.filters.filter(f => f.rulesOut).sort((a, b) => b.rulesOut - a.rulesOut), first = filters[0];
    const name = (f: FilterCost) => { const m = after.brief.musts.find(m => f.id === mustId(m)); return m ? quotedMust(m, market, lang) : f.kind === "budget" ? theBudget[lang] : f.label; };
    if (refused) return reply([]);
    if (after.closest?.length && first?.kind !== "scope") {
      const closest = after.closest.map(c => closestIn(c, market, lang)), drop = filters.find(f => f.kind === "must");
      out.push(zh ? `${none[lang]}，${closest[0].says}。` : `${none[lang]}. ${capital(closest[0].says)}.`);
      return reply([...closest.map(c => ({ label: c.label, changes: c.changes })), ...(drop ? [{ label: without[lang](name(drop)), changes: drop.drop }] : [])].slice(0, 3));
    }
    if (first?.kind === "scope") out.push(reservedFor(first, scene)); else out.push(none[lang] + stop + gap + (first ? orElse[lang](name(first), first.rulesOut) : twoAtLeast[lang]));
    return reply(filters.length ? filters.slice(0, 2).map(f => ({ label: f.kind === "scope" ? including(f, scene) : without[lang](name(f)), changes: f.drop })) : after.brief.musts.slice(0, 2).map(m => ({ label: without[lang](quotedMust(m, market, lang)), changes: dropMust(m) })));
  }
  if (refused) return reply(actions.slice(0, 2));
  if (!out.length) { const first = before && before.brief.market !== after.brief.market ? effect(scene) : insight(scene) ?? effect(scene); if (first) out.push(first); }
  if (lost) { out.push(lostToo[lang](lost)); return reply(actions.slice(0, 2)); }
  const asking = after.question, again = asking && asking.id === before?.question?.id && before.brief.market === after.brief.market && before.brief.tenure === after.brief.tenure;
  const asked = asking && !again ? questionIn(asking, after.brief.tenure, market, lang) : undefined;
  if (asked) { out.push(asked.ask); return reply(asked.options); }
  if (!out.length) out.push(updated[lang](after.ranked.length));
  return reply(actions.slice(0, 2));
}

/* ---------------------------------------------------------------- the sentence above the list */

const arrivals: Tell<[came: number, went: number, stayed: number]> = {
  en: (c, w, s) => c && w ? `${c} new, ${w} gone.` : c ? `${c} new.` : `${w} gone, ${s} left.`, "zh-Hans": (c, w, s) => c && w ? `新增 ${c} 套，减少 ${w} 套。` : c ? `新增 ${c} 套。` : `减少 ${w} 套，还剩 ${s} 套。`, "zh-Hant": (c, w, s) => c && w ? `新增 ${c} 間，減少 ${w} 間。` : c ? `新增 ${c} 間。` : `減少 ${w} 間，還剩 ${s} 間。`,
  fr: (c, w, s) => c && w ? `${counted("fr", c, "nouveau", "nouveaux")}, ${`${w} en moins`}.` : c ? `${counted("fr", c, "nouveau", "nouveaux")}.` : `${`${w} en moins`}, il en reste ${s}.`,
  es: (c, w, s) => c && w ? `${counted("es", c, "nueva", "nuevas")}, ${w} fuera.` : c ? `${counted("es", c, "nueva", "nuevas")}.` : `${w} fuera, ${s === 1 ? "queda" : "quedan"} ${s}.`,
};
const sameHomes: Record<"order" | "same", Say> = {
  order: { en: "The same homes in a new order.", "zh-Hans": "还是这些房子，顺序变了。", "zh-Hant": "還是這些房子，順序變了。", fr: "Les mêmes logements, dans un nouvel ordre.", es: "Las mismas viviendas en otro orden." }, same: { en: "The same homes.", "zh-Hans": "还是这些房子。", "zh-Hant": "還是這些房子。", fr: "Les mêmes logements.", es: "Las mismas viviendas." },
};
const bestIs: Record<"none" | "same" | "budget" | "conditions" | "cheaper" | "changed", Say> = {
  none: { en: "Nothing meets every condition.", "zh-Hans": "没有房子符合全部条件。", "zh-Hant": "沒有房子符合全部條件。", fr: "Rien ne répond à tous les critères.", es: "Ninguna cumple todos los criterios." },
  same: { en: "The best one is the same.", "zh-Hans": "最合适的还是同一套。", "zh-Hant": "最合適的還是同一間。", fr: "Le plus adapté reste le même.", es: "La que mejor encaja es la misma." },
  budget: { en: "The best one changed because the last one no longer fits the budget.", "zh-Hans": "最合适的换了，因为之前那套超出了预算。", "zh-Hant": "最合適的換了，因為之前那間超出了預算。", fr: "Le plus adapté a changé, car le précédent dépasse le budget.", es: "La que mejor encaja ha cambiado porque la anterior ya no entra en el presupuesto." },
  conditions: { en: "The best one changed because the last one no longer meets your conditions.", "zh-Hans": "最合适的换了，因为之前那套不再符合你的条件。", "zh-Hant": "最合適的換了，因為之前那間不再符合你的條件。", fr: "Le plus adapté a changé, car le précédent ne répond plus à vos critères.", es: "La que mejor encaja ha cambiado porque la anterior ya no cumple tus criterios." },
  cheaper: { en: "The best one changed because it costs less.", "zh-Hans": "最合适的换了，因为它更便宜。", "zh-Hant": "最合適的換了，因為它更便宜。", fr: "Le plus adapté a changé, car il coûte moins cher.", es: "La que mejor encaja ha cambiado porque cuesta menos." },
  changed: { en: "The best one changed.", "zh-Hans": "最合适的换了。", "zh-Hant": "最合適的換了。", fr: "Le plus adapté a changé.", es: "La que mejor encaja ha cambiado." },
};
const changedFor: Tell<[fact: string]> = { en: f => `The best one changed: ${f}.`, "zh-Hans": f => `最合适的换了：${f}。`, "zh-Hant": f => `最合適的換了：${f}。`, fr: f => `Le plus adapté a changé\u00a0: ${f}.`, es: f => `La que mejor encaja ha cambiado: ${f}.` };
/** Both decisions in the language of the line, because it repeats a fact from the second. */
export function compare(before: Decision, after: Decision, lang: Lang = "en"): { arrived: string[]; left: string[]; stayed: number; bestChanged: boolean; line: string } {
  const old = new Set(before.ranked.map(r => r.id)), now = new Set(after.ranked.map(r => r.id));
  const arrived = [...now].filter(id => !old.has(id)), left = [...old].filter(id => !now.has(id)), stayed = now.size - arrived.length;
  const was = before.ranked[0], is = after.ranked[0], bestChanged = was?.id !== is?.id;
  const counts = arrived.length || left.length ? arrivals[lang](arrived.length, left.length, stayed) : sameHomes[bestChanged ? "order" : "same"][lang];
  let why = "";
  if (!is) why = bestIs.none[lang];
  else if (bestChanged && was) {
    const there = after.ranked.find(r => r.id === was.id);
    if (!there) why = bestIs[after.brief.budget && was.cost.total > after.brief.budget.amount ? "budget" : "conditions"][lang];
    else {
      const weight = (id: AimId) => after.brief.aims.find(a => a.id === id)?.weight ?? 0;
      const reason = is.reasons.map(r => ({ r, gain: weight(r.aim) * (r.score - (there.reasons.find(x => x.aim === r.aim)?.score ?? .5)) })).sort((a, b) => b.gain - a.gain)[0];
      why = reason && reason.gain > .005 ? changedFor[lang](lower(reason.r.fact)) : bestIs[is.cost.total < there.cost.total ? "cheaper" : "changed"][lang];
    }
  } else if (is && was) why = bestIs.same[lang];
  return { arrived, left, stayed, bestChanged, line: [counts, why].filter(Boolean).join(isChinese(lang) ? "" : " ") };
}
