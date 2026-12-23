/**
 * What the engine says. The cards already show homes, prices and counts, so the reply only says what they cannot: what
 * was understood differently, or what a change costs, and then the one question. Two sentences, unless somebody asks.
 * A reply is in the language of the sentence, which may not be the language of the page, so it takes ids and numbers from
 * a decision and never its words.
 */
import { isChinese, type Lang, type Say } from "../i18n";
import { capital, counted, lower, or, quoted, spaced, type Tell } from "../i18n/say";
import { closestIn, insisted, questionIn, windows } from "./advise";
import { apply } from "./brief";
import { dropMust, factsOf, householdLabel, mustId, mustLabel, sceneOf } from "./decide";
import { isUnfair, refusal, statesIncome } from "./fair";
import { aimLabel, knowledge } from "./knowledge";
import { plain, understood } from "./language";
import { marketName } from "./names";
import { priceName } from "./prices";
import { asksCost, asksWhy } from "./read";
import type { Access, AimId, Change, Decision, FilterCost, Home, Market, Must, PriceId, Reply, Swap } from "./types";
import { groupName, money, monthly } from "./words";

type Scene = { changes: Change[]; before?: Decision; after: Decision; market: Market; homes: Home[]; lang: Lang };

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
function insight({ changes, before, after, market, homes, lang }: Scene): string | undefined {
  const aims = changes.flatMap(c => c.do === "aim" && c.aim.said ? [c.aim] : []), light = aims.find(a => a.id === "light" && windows.test(plain(a.said)));
  if (light && (light.mode === "literal" || insisted(light.said))) return literally[lang];
  if (light) return instead[market.measures.includes("sun") ? "sun" : homes.some(h => h.floor != null) ? "floor" : "nothing"][lang];
  const missing = aims.find(a => ["light", "quiet", "view", "daily"].includes(a.id) && !knowledge[a.id].needs.some(m => market.measures.includes(m)));
  if (missing) return unmeasured[lang](aimLabel(missing, undefined, lang));
  // What people overlook about a balcony or a supermarket does not help somebody who asked for the sea or a gym.
  const fresh = aims.find(a => !before?.brief.aims.some(b => b.id === a.id && b.said) && (a.id !== "commute" || !after.brief.goTo) && !((a.id === "outdoors" || a.id === "daily") && a.mode));
  return fresh && knowledge[fresh.id].overlooked[lang];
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
const moved: Tell<[city: string]> = { en: c => `Now looking in ${c}. Budget and places start over.`, "zh-Hans": c => spaced(`现在看的是${c}，预算和地点要重新说。`), "zh-Hant": c => spaced(`現在看的是${c}，預算和地點要重新說。`), fr: c => `Je cherche maintenant à ${c}. Le budget et les lieux sont à redonner.`, es: c => `Ahora busco en ${c}. El presupuesto y los lugares empiezan de cero.` };
const opened: Tell<[n: number]> = { en: n => `That opens up ${counted("en", n, "more home", "more homes")}.`, "zh-Hans": n => `放开以后，多了 ${n} 套可选。`, "zh-Hant": n => `放寬以後，多了 ${n} 間可選。`, fr: n => `Cela ouvre ${counted("fr", n, "logement", "logements")} de plus.`, es: n => `Con eso ${n === 1 ? "aparece" : "aparecen"} ${counted("es", n, "vivienda", "viviendas")} más.` };
const dropped: Say = { en: "Done, that no longer counts.", "zh-Hans": "好，不再考虑这一条。", "zh-Hant": "好，不再考慮這一條。", fr: "C’est fait, ce critère ne compte plus.", es: "Hecho, eso ya no cuenta." };
const measured: Tell<[place: string]> = { en: p => `Trips are now measured door to door to ${p}.`, "zh-Hans": p => `现在按到 ${p} 门到门的时间来算。`, "zh-Hant": p => `現在按到 ${p} 門到門的時間來算。`, fr: p => `Les trajets sont maintenant mesurés porte à porte jusqu’à ${p}.`, es: p => `Los trayectos se miden ahora de puerta a puerta hasta ${p}.` };
const perHead: Say = { en: "Space now means floor area for each of you.", "zh-Hans": "现在按每个人能分到的面积来看空间。", "zh-Hant": "現在按每個人能分到的面積來看空間。", fr: "L’espace se compte maintenant en surface par personne.", es: "El espacio se cuenta ahora en metros por persona." };
const reserved: Say = { en: "Homes reserved for certain groups now follow what you told me.", "zh-Hans": "只给特定人群的房子也按你说的算进来了。", "zh-Hant": "只給特定族群的房子也按你說的算進來了。", fr: "Les logements réservés à certains publics sont maintenant filtrés selon votre situation.", es: "Las viviendas reservadas a ciertos grupos se ajustan ahora a tu situación." };
const heavier: Say = { en: "Done, that weighs more now.", "zh-Hans": "好，这一条现在更重要了。", "zh-Hant": "好，這一條現在更重要了。", fr: "C’est fait, ce critère pèse plus lourd.", es: "Hecho, eso pesa más ahora." };
function effect({ changes, before, after, market, homes, lang }: Scene): string | undefined {
  const last = [...changes].reverse(), must = last.flatMap(c => c.do === "must" ? [c.must] : []).map(m => ({ m, f: after.filters.find(f => f.id === mustId(m)) })).filter(x => x.f?.rulesOut).sort((a, b) => (b.f!.saves ?? 0) - (a.f!.saves ?? 0) || b.f!.rulesOut - a.f!.rulesOut)[0];
  if (must) { const { m, f } = must; return rulesOut[lang](quotedMust(m, market, lang), homesWord(f!.rulesOut, lang), f!.saves ? money(f!.saves, market) : undefined); }
  const stretch = after.picks.find(p => p.kind === "stretch"), budget = after.brief.budget;
  if (budget && changes.some(c => c.do === "budget" && c.amount)) {
    // After "cheaper", what matters is what the smaller budget gives up.
    if (before?.brief.budget && before.brief.market === after.brief.market && before.brief.budget.amount > budget.amount) return lowerBudget[before.ranked[0]?.id === after.ranked[0]?.id ? "same" : "gone"][lang];
    const cost = stretch && after.brief.tenure === "rent" ? costIn(stretch.id, after, market, homes) : undefined;
    return cost ? another[lang](money(cost - budget.amount, market)) : stretch ? undefined : nothingBetter[lang];
  }
  if (last.some(c => c.do === "market")) return moved[lang](marketName(market, lang));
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
function answer(said: string, { after, market, homes, lang }: Scene): string | undefined {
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

const swapNames: Record<Swap["id"], Say> = {
  "balcony-park": { en: "Accept a park nearby", "zh-Hans": "附近有公园也行", "zh-Hant": "附近有公園也行", fr: "Accepter un parc à proximité", es: "Aceptar un parque cerca" },
  "new-condition": { en: "Any year, good condition", "zh-Hans": "不限新旧，状况好就行", "zh-Hant": "不限新舊，屋況好就行", fr: "Toute année, en bon état", es: "De cualquier año, en buen estado" },
  "rooms-size": { en: "Look by size instead", "zh-Hans": "改按面积来找", "zh-Hant": "改按面積來找", fr: "Chercher plutôt par surface", es: "Buscar por superficie" },
  "floor-view": { en: "Look by open sky instead", "zh-Hans": "改看视野开不开阔", "zh-Hant": "改看視野開不開闊", fr: "Chercher plutôt un ciel dégagé", es: "Buscar por cielo despejado" },
  "area-minutes": { en: "Anywhere within 30\u00a0minutes", "zh-Hans": "30\u00a0分钟内能到就行", "zh-Hant": "30\u00a0分鐘內到得了就行", fr: "Partout à moins de 30\u00a0minutes", es: "En cualquier sitio a menos de 30\u00a0minutos" },
};
export const swapLabel = (swap: Pick<Swap, "id">, lang: Lang = "en") => swapNames[swap.id][lang];
const showUpTo: Tell<[amount: string]> = { en: a => `Show up to ${a}`, "zh-Hans": a => `看到 ${a}`, "zh-Hant": a => `看到 ${a}`, fr: a => `Voir jusqu’à ${a}`, es: a => `Ver hasta ${a}` };
const without: Tell<[what: string]> = { en: w => `Drop ${w}`, "zh-Hans": w => `去掉${w}`, "zh-Hant": w => `去掉${w}`, fr: w => `Retirer ${w}`, es: w => `Quitar ${w}` };
const mayApplyFor: Tell<[gone: number]> = {
  en: n => `These are the ones you may apply for${n ? `, so ${n} ${n === 1 ? "is" : "are"} gone` : ""}.`, "zh-Hans": n => `只留下你能申请的${n ? `，排除了 ${n} 套` : ""}。`, "zh-Hant": n => `只留下你能申請的${n ? `，排除了 ${n} 間` : ""}。`,
  fr: n => `Voici ceux auxquels vous pouvez candidater${n ? `, ${homesWord(n, "fr")} en moins` : ""}.`, es: n => `Estas son las que puedes solicitar${n ? `, ${homesWord(n, "es")} menos` : ""}.`,
};
const staysHere: Say = { en: "What you earn stays on this page and never changes the order.", "zh-Hans": "收入只留在这个页面里，不参与排序。", "zh-Hant": "收入只留在這個頁面裡，不參與排序。", fr: "Vos revenus restent sur cette page et ne changent jamais l’ordre.", es: "Lo que ganas se queda en esta página y nunca cambia el orden." };
const incomeAside: Say = { en: "I do not keep or rank by what you earn. Homes with an income limit show it.", "zh-Hans": "我不保存你的收入，也不按它排序。有收入限制的房子会写明。", "zh-Hant": "我不保存你的收入，也不按它排序。有收入限制的房子會寫明。", fr: "Je ne garde pas vos revenus et je ne classe pas d’après eux. Les logements sous plafond de revenus l’indiquent.", es: "No guardo lo que ganas ni ordeno por ello. Las viviendas con límite de ingresos lo indican." };
const lostOnly: Tell<[words: string]> = { en: w => `I did not understand ${w}, so nothing changed.`, "zh-Hans": w => `${w}我没听懂，搜索没有变。`, "zh-Hant": w => `${w}我沒聽懂，搜尋沒有變。`, fr: w => `Je n’ai pas compris ${w}, donc rien n’a changé.`, es: w => `No he entendido ${w}, así que no ha cambiado nada.` };
const lostToo: Tell<[words: string]> = { en: w => `I did not understand ${w}.`, "zh-Hans": w => `${w}我没听懂。`, "zh-Hant": w => `${w}我沒聽懂。`, fr: w => `Je n’ai pas compris ${w}.`, es: w => `No he entendido ${w}.` };
const already: Say = { en: "That is already counted, so nothing changed.", "zh-Hans": "这些已经算进去了，搜索没有变。", "zh-Hant": "這些已經算進去了，搜尋沒有變。", fr: "C’est déjà pris en compte, donc rien n’a changé.", es: "Eso ya se tiene en cuenta, así que no ha cambiado nada." };
const none: Say = { en: "No home meets all of that today", "zh-Hans": "今天没有房子全部符合", "zh-Hant": "今天沒有房子全部符合", fr: "Aucun logement ne réunit tout cela aujourd’hui", es: "Hoy ninguna vivienda cumple todo eso" };
const orElse: Tell<[what: string, n: number]> = { en: (w, n) => `Without ${w} there ${n === 1 ? "is" : "are"} ${n}.`, "zh-Hans": (w, n) => `去掉${w}就有 ${n} 套。`, "zh-Hant": (w, n) => `去掉${w}就有 ${n} 間。`, fr: (w, n) => `Sans ${w}, il y en a ${n}.`, es: (w, n) => `Sin ${w} hay ${n}.` };
const twoAtLeast: Say = { en: "At least two conditions have to give.", "zh-Hans": "至少要放宽两个条件。", "zh-Hant": "至少要放寬兩個條件。", fr: "Il faut assouplir au moins deux critères.", es: "Hay que ceder en al menos dos criterios." };
const theBudget: Say = { en: "the budget", "zh-Hans": "预算上限", "zh-Hant": "預算上限", fr: "le budget", es: "el presupuesto" };
const belong: Say = { en: "I belong, show them", "zh-Hans": "我符合，也看这些", "zh-Hant": "我符合，也看這些", fr: "C’est mon cas, les afficher", es: "Es mi caso, muéstralas" };
const onlyFor: Tell<[n: number, who: string]> = {
  en: (n, who) => `The ${n} that fit ${n === 1 ? "is" : "are"} only for ${who}.`, "zh-Hans": (n, who) => `符合的 ${n} 套只给${who}。`, "zh-Hant": (n, who) => `符合的 ${n} 間只給${who}。`,
  fr: (n, who) => n === 1 ? `Le seul qui convient est réservé ${who}.` : `Les ${n} qui conviennent sont réservés ${who}.`, es: (n, who) => n === 1 ? `La única que encaja es solo para ${who}.` : `Las ${n} que encajan son solo para ${who}.`,
};
/** Homes that would fit but are for somebody else: for a group, or for a household of another size or income. */
function reservedFor(filter: FilterCost, { after, market, lang }: Scene) {
  const n = filter.rulesOut, groups = filter.drop.flatMap(c => c.do === "belongsTo" ? c.groups : []).filter(g => !after.brief.belongsTo.includes(g)) as Access["only"];
  if (groups.length) { const names = groups.map(g => groupName(g, lang)); return onlyFor[lang](n, or(lang === "fr" ? names.map(name => `aux ${name}`) : names, lang)); }
  const who = householdLabel(after.brief, market, lang);
  return {
    en: `The ${n} that fit ${n === 1 ? "is" : "are"} not open to ${who}.`, "zh-Hans": spaced(`符合的 ${n} 套不接受${who}。`), "zh-Hant": spaced(`符合的 ${n} 間不接受${who}。`),
    fr: n === 1 ? `Le seul qui convient n’est pas ouvert à ${who}.` : `Les ${n} qui conviennent ne sont pas ouverts à ${who}.`, es: n === 1 ? `La única que encaja no admite a ${who}.` : `Las ${n} que encajan no admiten a ${who}.`,
  }[lang];
}

export function speak({ said = "", lang = "en", changes, before, after, market, homes, leftover = [] }: { said?: string; lang?: Lang; changes: Change[]; before?: Decision; after: Decision; market: Market; homes: Home[]; leftover?: string[] }): Reply {
  const scene: Scene = { changes, before, after, market, homes, lang }, zh = isChinese(lang), gap = zh ? "" : " ", stop = zh ? "。" : ".", out: string[] = [], actions: Reply["offers"] = [];
  // An offer that would leave the brief as it is has nothing to offer.
  const now = JSON.stringify(after.brief), reply = (offers: Reply["offers"]): Reply => ({ text: out.join(gap), offers: offers.filter(o => JSON.stringify(apply(after.brief, o.changes)) !== now) });
  const lost = or(leftover.slice(0, 2).map(words => quoted(words, lang)), lang);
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
    const told = asksCost(said) || asksWhy(said) ? answer(said, scene) : undefined;
    out.push(told ?? (lost ? lostOnly[lang](lost) : already[lang]));
    return reply(told ? actions.slice(0, 2) : []);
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
    return reply(filters.length ? filters.slice(0, 2).map(f => ({ label: f.kind === "scope" ? belong[lang] : without[lang](name(f)), changes: f.drop })) : after.brief.musts.slice(0, 2).map(m => ({ label: without[lang](quotedMust(m, market, lang)), changes: dropMust(m) })));
  }
  if (refused) return reply(actions.slice(0, 2));
  if (!out.length) { const first = insight(scene) ?? effect(scene); if (first) out.push(first); }
  if (lost) { out.push(lostToo[lang](lost)); return reply(actions.slice(0, 2)); }
  const asking = after.question, again = asking && asking.id === before?.question?.id && before.brief.market === after.brief.market && before.brief.tenure === after.brief.tenure;
  const asked = asking && !again ? questionIn(asking, after.brief.tenure, market, lang) : undefined;
  if (asked) { out.push(asked.ask); return reply(asked.options); }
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
