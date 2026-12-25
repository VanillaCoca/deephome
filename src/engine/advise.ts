/** Better levers and the one question. Both search again and stay silent unless the answer is different. */
import { normalize } from "../catalog/trace";
import { isChinese, type Lang, type Say } from "../i18n";
import { capital, counted, de, or, spaced, type Tell } from "../i18n/say";
import { apply } from "./brief";
import { mustLabel, search, upToLabel, type Facts, type Search } from "./decide";
import { minutesTo } from "./knowledge";
import { plain } from "./language";
import { median } from "./prices";
import type { Aim, AimId, Brief, Change, Closest, Market, Must, Place, Question, Swap } from "./types";
import { money, monthly, sizeLabel, SQFT } from "./words";

/* The person's own words are kept as they typed them, so these know every language. */
const insists = /\b(?:really|insist|i mean|literally|must|need|definitely|absolutely|no matter what|verkligen|maste|vraiment|absolument|imperativement|(?:j )?insiste|je tiens a|litteralement|de verdad|realmente|en serio|si o si|insisto|absolutamente|literalmente|imprescindible)\b|一定|必须|真的|就要|就是要|非要|坚持/;
export const insisted = (said: string) => insists.test(plain(said));
/** Words for big windows, with or without accents, so it also works on words as they were typed. */
export const windows = /\b(?:windows?|f[oö]nster|fen[eê]tres?|vitr[eé]es?|vitres|baies?|ventan(?:as?|al(?:es)?)|cristaleras?)\b|窗/i;
const highFloor = /\b(?:floors?|penthouse|high up|vaning|hogst|etages?|plantas?|pisos?|aticos?|en hauteur|en alto|en altura)\b|楼|层/, saysView = /\b(?:views?|vues?|vistas?|utsikt|panorama)\b|视野|景/;

/* ---------------------------------------------------------------- better levers */

const more_ = (n: number, lang: Lang) => ({ en: `${counted(lang, n, "more home", "more homes")}`, "zh-Hans": `多 ${n} 套`, "zh-Hant": `多 ${n} 間`, fr: `${counted(lang, n, "logement", "logements")} de plus`, es: `${counted(lang, n, "vivienda", "viviendas")} más` })[lang];
/** The end of a sentence about more homes, when an equally good one also costs less. */
const savings = (amount: string, lang: Lang) => ({ en: `, and an equally good one costs ${amount} a month less`, "zh-Hans": `，同样合适的每月便宜 ${amount}`, "zh-Hant": `，同樣合適的每月便宜 ${amount}`, fr: `, et un logement tout aussi bien coûte ${amount} de moins par mois`, es: `, y una igual de buena cuesta ${amount} menos al mes` })[lang];
const sameForLess: Tell<[amount: string]> = { en: a => `An equally good home costs ${a} a month less.`, "zh-Hans": a => `同样合适的房子每月便宜 ${a}。`, "zh-Hant": a => `同樣合適的房子每月便宜 ${a}。`, fr: a => `Un logement tout aussi bien coûte ${a} de moins par mois.`, es: a => `Una vivienda igual de buena cuesta ${a} menos al mes.` };
const balcony: Record<"from" | "to" | "said", Say> = {
  from: { en: "A balcony", "zh-Hans": "阳台", "zh-Hant": "陽台", fr: "Un balcon", es: "Un balcón" },
  to: { en: "A park or water nearby", "zh-Hans": "附近的公园或水边", "zh-Hant": "附近的公園或水邊", fr: "Un parc ou de l’eau à proximité", es: "Un parque o el agua cerca" },
  said: { en: "a balcony or a park close by", "zh-Hans": "阳台或附近的公园", "zh-Hant": "陽台或附近的公園", fr: "un balcon ou un parc à proximité", es: "un balcón o un parque cerca" },
};
const condition: Record<"from" | "to" | "said", Say> = {
  from: { en: "Newly built", "zh-Hans": "新建", "zh-Hant": "新建", fr: "Construction neuve", es: "Obra nueva" },
  to: { en: "Good condition, any year", "zh-Hans": "状况良好，不限年份", "zh-Hant": "屋況良好，不限年份", fr: "En bon état, quelle que soit l’année", es: "En buen estado, de cualquier año" },
  said: { en: "in good condition", "zh-Hans": "状况好", "zh-Hant": "屋況好", fr: "en bon état", es: "en buen estado" },
};
const sky: Record<"to" | "said", Say> = {
  to: { en: "An open view of the sky", "zh-Hans": "开阔的天空视野", "zh-Hant": "開闊的天空視野", fr: "Une vue dégagée sur le ciel", es: "Vista despejada del cielo" },
  said: { en: "open sky", "zh-Hans": "开阔的天空", "zh-Hant": "開闊的天空", fr: "un ciel dégagé", es: "cielo despejado" },
};
const divides: Say = { en: "Rooms divide space, they do not add it.", "zh-Hans": "房间只是把空间隔开，并不会变大。", "zh-Hant": "房間只是把空間隔開，並不會變大。", fr: "Les pièces divisent l’espace, elles n’en ajoutent pas.", es: "Las habitaciones dividen el espacio, no lo aumentan." };

export function betterLevers(facts: Facts, s: Search, now: number, lang: Lang): Swap[] {
  const { brief } = s, { homes, market } = facts, best = s.order[0], space = isChinese(lang) ? "" : " ";
  const found: { gain: number; swap: Swap }[] = [];
  /** Search with the swap in place. It has to bring at least three homes or save two percent for a home that is as good. */
  const attempt = (id: Swap["id"], from: string, to: string, accept: Change[], why: (homes: number, saves: number) => string | undefined) => {
    const other = search(facts, apply(brief, accept), now), more = other.order.length - s.order.length;
    const least = best == null ? 0 : other.fit[best] - 2, lowest = (list: number[]) => list.reduce((low, i) => other.fit[i] >= least ? Math.min(low, other.cost[i]) : low, Infinity);
    const before = best == null ? Infinity : lowest(s.order), saves = best == null ? 0 : Math.round(before - lowest(other.order));
    const cheaper = saves >= before * .02 ? saves : 0;
    if (more < 3 && !cheaper) return;
    const line = why(more, cheaper); if (!line) return;
    found.push({ gain: more / Math.max(10, s.order.length) + (cheaper ? cheaper / before * 5 : 0), swap: { id, from: capital(from), to, why: line, effect: { homes: more, ...(cheaper ? { perMonth: -cheaper } : {}) }, accept } });
  };
  const less = (saves: number) => saves ? savings(money(saves, market), lang) : "", instead = (saves: number) => sameForLess[lang](money(saves, market));

  // A wish is already ranked by its measure, so only a must can stand in the way of something better.
  for (const must of brief.musts) {
    if (insisted(must.said)) continue;
    const drop: Change = { do: "dropMust", key: must.key, ...(must.key === "feature" ? { feature: must.feature } : {}) };
    if (must.key === "feature" && must.want && must.feature === "balcony" && s.inside.some(i => homes[i].place.park || homes[i].place.water)) {
      const close = s.inside.filter(i => !homes[i].features.balcony && Math.min(homes[i].place.park?.metres ?? 1e9, homes[i].place.water?.metres ?? 1e9) <= 300).length;
      attempt("balcony-park", balcony.from[lang], balcony.to[lang], [drop, { do: "aim", aim: { id: "outdoors", weight: .7, said: balcony.said[lang] } }], (_, saves) => close ? {
        en: `${counted(lang, close, "home without a balcony has", "homes without a balcony have")} a park or water within 300\u00a0m${less(saves)}.`, "zh-Hans": `有 ${close} 套房子没有阳台，但 300\u00a0米内就有公园或水边${less(saves)}。`, "zh-Hant": `有 ${close} 間房子沒有陽台，但 300\u00a0公尺內就有公園或水邊${less(saves)}。`,
        fr: `${counted(lang, close, "logement sans balcon a", "logements sans balcon ont")} un parc ou de l’eau à moins de 300\u00a0m${less(saves)}.`, es: `${counted(lang, close, "vivienda sin balcón tiene", "viviendas sin balcón tienen")} un parque o el agua a menos de 300\u00a0m${less(saves)}.`,
      }[lang] : undefined);
    }
    if (must.key === "feature" && must.want && must.feature === "newBuild") {
      const premium = facts.prices.prices.find(p => p.id === "newBuild"), extra = premium && money(premium.perMonth, market);
      attempt("new-condition", condition.from[lang], condition.to[lang], [drop, { do: "aim", aim: { id: "condition", weight: .6, said: condition.said[lang] } }], (n, saves) => [
        extra && { en: `A new building costs about ${extra} a month here.`, "zh-Hans": `这里的新楼每月大约贵 ${extra}。`, "zh-Hant": `這裡的新大樓每月大約貴 ${extra}。`, fr: `Ici, un immeuble neuf coûte environ ${extra} de plus par mois.`, es: `Aquí un edificio nuevo cuesta unos ${extra} más al mes.` }[lang],
        n <= 0 ? instead(saves) : { en: `Without it ${more_(n, lang)} ${n === 1 ? "fits" : "fit"}${extra ? "" : less(saves)}.`, "zh-Hans": `不限新建，就${more_(n, lang)}合适的${extra ? "" : less(saves)}。`, "zh-Hant": `不限新建，就${more_(n, lang)}合適的${extra ? "" : less(saves)}。`, fr: `Sans ce critère, ${more_(n, lang)} ${n < 2 ? "convient" : "conviennent"}${extra ? "" : less(saves)}.`, es: `Sin ese criterio ${n === 1 ? "encaja" : "encajan"} ${more_(n, lang)}${extra ? "" : less(saves)}.` }[lang],
      ].filter(Boolean).join(space));
    }
    if (must.key === "rooms" && must.min != null && must.min >= 2 && must.min > (brief.people ?? 1)) {
      const sizes = s.inside.filter(i => homes[i].rooms === must.min && homes[i].size).map(i => homes[i].size!), unit = market.sizeUnit === "sqft" ? 50 / SQFT : 5;
      if (sizes.length >= 5 && !brief.musts.some(m => m.key === "size")) {
        const min = Math.round(median(sizes) / unit) * unit, size = sizeLabel(min, market, lang);
        attempt("rooms-size", mustLabel(must, market, lang), { en: `${size} or more, any layout`, "zh-Hans": spaced(`${size}以上，不限户型`), "zh-Hant": spaced(`${size}以上，不限格局`), fr: `${size} ou plus, quel que soit le plan`, es: `${size} o más, con cualquier distribución` }[lang], [drop, { do: "must", must: { key: "size", min, said: size } }],
          (n, saves) => { const amount = money(saves, market); return divides[lang] + space + (n > 0
            ? { en: `${more_(n, lang)} ${n === 1 ? "has" : "have"} that much space with fewer walls${less(saves)}.`, "zh-Hans": `墙少一点、面积一样大的，${more_(n, lang)}${less(saves)}。`, "zh-Hant": `牆少一點、面積一樣大的，${more_(n, lang)}${less(saves)}。`, fr: `${more_(n, lang)} ${n < 2 ? "offre" : "offrent"} la même surface avec moins de murs${less(saves)}.`, es: `${more_(n, lang)} ${n === 1 ? "tiene" : "tienen"} ese espacio con menos paredes${less(saves)}.` }[lang]
            : { en: `The same space in fewer rooms costs ${amount} a month less.`, "zh-Hans": `同样的面积、少一点房间，每月便宜 ${amount}。`, "zh-Hant": `同樣的面積、少一點房間，每月便宜 ${amount}。`, fr: `La même surface en moins de pièces coûte ${amount} de moins par mois.`, es: `El mismo espacio en menos habitaciones cuesta ${amount} menos al mes.` }[lang]); });
      }
    }
    if (must.key === "floor" && must.min >= 3 && s.inside.some(i => homes[i].place.sky != null)) attempt("floor-view", mustLabel(must, market, lang), sky.to[lang], [drop, { do: "aim", aim: { id: "view", weight: .7, said: sky.said[lang] } }], (n, saves) => n <= 0
      ? { en: "Some lower floors see more sky.", "zh-Hans": "有些低楼层看到的天空更多。", "zh-Hant": "有些低樓層看到的天空更多。", fr: "Certains étages plus bas voient plus de ciel.", es: "Algunas plantas más bajas ven más cielo." }[lang] + space + instead(saves)
      : { en: `${more_(n, lang)} ${n === 1 ? "fits" : "fit"}, and some on lower floors see more sky${less(saves)}.`, "zh-Hans": `${more_(n, lang)}合适的，有些低楼层看到的天空更多${less(saves)}。`, "zh-Hant": `${more_(n, lang)}合適的，有些低樓層看到的天空更多${less(saves)}。`, fr: `${more_(n, lang)} ${n < 2 ? "convient" : "conviennent"}, et certains étages plus bas voient plus de ciel${less(saves)}.`, es: `${n === 1 ? "Encaja" : "Encajan"} ${more_(n, lang)}, y algunas plantas más bajas ven más cielo${less(saves)}.` }[lang]);
    if (must.key === "area" && !brief.goTo) {
      const place = areaPlace(facts, must); if (!place) continue;
      const { name } = place, label = { en: `30\u00a0min from ${name}`, "zh-Hans": `离 ${name} 30\u00a0分钟`, "zh-Hant": `離 ${name} 30\u00a0分鐘`, fr: `À 30\u00a0min ${de(name)}`, es: `A 30\u00a0min de ${name}` }[lang];
      attempt("area-minutes", isChinese(lang) ? must.names.join("、") : or(must.names, lang), label, [drop, { do: "must", must: { key: "commute", to: place, minutes: 30, said: label } }, { do: "goTo", place }], (n, saves) => { const amount = money(saves, market); return n > 0
        ? { en: `${more_(n, lang)} ${n === 1 ? "is" : "are"} within 30\u00a0minutes of ${name}${less(saves)}.`, "zh-Hans": `30\u00a0分钟内能到 ${name} 的，${more_(n, lang)}${less(saves)}。`, "zh-Hant": `30\u00a0分鐘內到得了 ${name} 的，${more_(n, lang)}${less(saves)}。`, fr: `${more_(n, lang)} ${n < 2 ? "est" : "sont"} à moins de 30\u00a0minutes ${de(name)}${less(saves)}.`, es: `${more_(n, lang)} ${n === 1 ? "está" : "están"} a menos de 30\u00a0minutos de ${name}${less(saves)}.` }[lang]
        : { en: `Within 30\u00a0minutes of ${name} an equally good home costs ${amount} a month less.`, "zh-Hans": `离 ${name} 30\u00a0分钟以内，同样合适的每月便宜 ${amount}。`, "zh-Hant": `離 ${name} 30\u00a0分鐘以內，同樣合適的每月便宜 ${amount}。`, fr: `À moins de 30\u00a0minutes ${de(name)}, un logement tout aussi bien coûte ${amount} de moins par mois.`, es: `A menos de 30\u00a0minutos de ${name}, una vivienda igual de buena cuesta ${amount} menos al mes.` }[lang]; });
    }
  }
  return found.sort((a, b) => b.gain - a.gain).slice(0, 2).map(x => x.swap);
}

/* ---------------------------------------------------------------- the nearest miss */

const budgetUpTo: Tell<[amount: string]> = { en: a => `Budget up to ${a}`, "zh-Hans": a => `预算最多 ${a}`, "zh-Hant": a => `預算最多 ${a}`, fr: a => `Budget jusqu’à ${a}`, es: a => `Presupuesto de hasta ${a}` };
/** What the nearest home is and the step that reaches it, in words. The reply may be in another language than the page, so it asks again. */
export function closestIn({ kind, nearest, homes, changes }: Omit<Closest, "label" | "says">, market: Market, lang: Lang): Closest {
  const [step] = changes, must = step.do === "must" ? step.must : undefined, label = must ? mustLabel(must, market, lang) : budgetUpTo[lang](money(step.do === "budget" ? step.amount! : nearest, market));
  const size = sizeLabel(nearest, market, lang), to = must?.key === "commute" ? must.to.name : "", cost = monthly(nearest, market, lang);
  const says = kind === "budget" ? { en: `the cheapest costs ${cost}`, "zh-Hans": `最便宜的${cost}`, "zh-Hant": `最便宜的${cost}`, fr: `le moins cher coûte ${cost}`, es: `la más barata cuesta ${cost}` }
    : kind === "size" ? { en: `the largest has ${size}`, "zh-Hans": `最大的有 ${size}`, "zh-Hant": `最大的有 ${size}`, fr: `le plus grand fait ${size}`, es: `la más grande tiene ${size}` }
    : { en: `the closest is ${nearest}\u00a0min from ${to}`, "zh-Hans": `离 ${to} 最近的要 ${nearest}\u00a0分钟`, "zh-Hant": `離 ${to} 最近的要 ${nearest}\u00a0分鐘`, fr: `le plus proche est à ${nearest}\u00a0min ${de(to)}`, es: `la más cercana está a ${nearest}\u00a0min de ${to}` };
  return { kind, nearest, label, says: says[lang], homes, changes };
}
/** Nothing meets every condition. How far does one number have to move before something does? */
export function closestTo(facts: Facts, s: Search, lang: Lang): Closest[] {
  const { homes, market } = facts, { budget } = s.brief, found: { far: number; closest: Omit<Closest, "label" | "says"> }[] = [];
  s.checks.forEach((check, c) => {
    const back = s.inside.filter(i => s.failed[i] === 1 << c), { must } = check; if (!back.length) return;
    const offer = (kind: Closest["kind"], nearest: number, limit: number, asked: number, reached: number[], change: Change) => found.push({ far: Math.abs(limit - asked) / asked, closest: { kind, nearest, homes: reached.length, changes: [change] } });
    if (check.kind === "budget" && budget && s.brief.tenure === "rent") {
      const least = Math.min(...back.map(i => s.cost[i])), step = 10 ** Math.max(1, Math.floor(Math.log10(least)) - 1) / 2, limit = Math.ceil(least / step) * step;
      offer("budget", least, limit, budget.amount, back.filter(i => s.cost[i] <= limit), { do: "budget", amount: limit, said: money(limit, market) });
    } else if (must?.key === "commute") {
      const minutes = back.map(i => minutesTo(homes[i], must.to, market) ?? Infinity), least = Math.min(...minutes); if (least > 120) return;
      const limit = Math.ceil(least / 5) * 5, next = { ...must, minutes: limit };
      offer("commute", least, limit, must.minutes, back.filter((_, k) => minutes[k] <= limit), { do: "must", must: { ...next, said: mustLabel(next, market, lang) } });
    } else if (must?.key === "size") {
      const most = Math.max(...back.map(i => homes[i].size ?? 0)); if (!most) return;
      offer("size", most, most, must.min, back.filter(i => (homes[i].size ?? 0) >= most), { do: "must", must: { ...must, min: most, said: sizeLabel(most, market, lang) } });
    }
  });
  return found.sort((a, b) => a.far - b.far).slice(0, 2).map(({ closest }) => closestIn(closest, market, lang));
}
/** Where a named area is: from the list of places, or from the middle of its homes. */
function areaPlace(facts: Facts, must: Extract<Must, { key: "area" }>): Place | undefined {
  const name = must.names[0], wanted = normalize(name), listed = facts.market.places.find(p => normalize(p.name) === wanted); if (listed) return listed;
  const at = facts.homes.filter((h, i) => h.at && facts.names[i].includes(` ${wanted} `)).map(h => h.at!);
  return at.length ? { name, kind: "area", at: [median(at.map(a => a[0])), median(at.map(a => a[1]))] } : undefined;
}

/* ---------------------------------------------------------------- the one question */

const asks: Record<Question["id"] | "price" | "travel" | "all", Say> = {
  budget: { en: "What can you spend each month?", "zh-Hans": "每个月最多能花多少？", "zh-Hant": "每個月最多能花多少？", fr: "Combien pouvez-vous dépenser par mois\u00a0?", es: "¿Cuánto puedes gastar al mes?" },
  /* The budget is held against everything we add to the rent, so the question names it, and only what this market has a figure for. */
  travel: { en: "What can you spend each month on rent and travel?", "zh-Hans": "每个月房租加交通最多能花多少？", "zh-Hant": "每個月房租加交通最多能花多少？", fr: "Combien pouvez-vous dépenser par mois pour le loyer et les transports\u00a0?", es: "¿Cuánto puedes gastar al mes en alquiler y transporte?" },
  all: { en: "What can you spend each month, everything included?", "zh-Hans": "每个月最多能花多少，水电交通都算上？", "zh-Hant": "每個月最多能花多少，水電交通都算進去？", fr: "Combien pouvez-vous dépenser par mois, tout compris\u00a0?", es: "¿Cuánto puedes gastar al mes, con todo incluido?" },
  price: { en: "What can you spend?", "zh-Hans": "最多能花多少？", "zh-Hant": "最多能花多少？", fr: "Combien pouvez-vous dépenser\u00a0?", es: "¿Cuánto puedes gastar?" },
  windows: { en: "What should big windows give you?", "zh-Hans": "你想要大窗户带来什么？", "zh-Hant": "你想要大窗戶帶來什麼？", fr: "Qu’attendez-vous de grandes fenêtres\u00a0?", es: "¿Qué esperas de unas ventanas grandes?" },
  floor: { en: "What should a high floor give you?", "zh-Hans": "你想要高楼层带来什么？", "zh-Hant": "你想要高樓層帶來什麼？", fr: "Qu’attendez-vous d’un étage élevé\u00a0?", es: "¿Qué esperas de una planta alta?" },
  people: { en: "How many of you will live there?", "zh-Hans": "几个人住？", "zh-Hant": "幾個人住？", fr: "Combien de personnes y habiteront\u00a0?", es: "¿Cuántas personas vivirán ahí?" },
  goTo: { en: "Where do you go most days?", "zh-Hans": "你平时最常去哪里？", "zh-Hant": "你平常最常去哪裡？", fr: "Où allez-vous presque tous les jours\u00a0?", es: "¿Adónde vas casi todos los días?" },
};
const meanings: Partial<Record<Question["id"], Partial<Record<AimId, Say>>>> = {
  windows: {
    light: { en: "Sunlight", "zh-Hans": "阳光", "zh-Hant": "陽光", fr: "Du soleil", es: "Sol" }, view: { en: "A view", "zh-Hans": "视野", "zh-Hant": "視野", fr: "Une belle vue", es: "Vistas" },
    space: { en: "A feeling of space", "zh-Hans": "空间感", "zh-Hant": "空間感", fr: "Une impression d’espace", es: "Sensación de amplitud" },
  },
  floor: {
    view: { en: "A view", "zh-Hans": "视野", "zh-Hant": "視野", fr: "Une belle vue", es: "Vistas" }, quiet: { en: "Quiet", "zh-Hans": "安静", "zh-Hant": "安靜", fr: "Du calme", es: "Tranquilidad" },
    light: { en: "Sunlight", "zh-Hans": "阳光", "zh-Hant": "陽光", fr: "Du soleil", es: "Sol" },
  },
};
const peopleLabel = (n: number, lang: Lang) => ({ en: () => counted(lang, n, "person", "people"), "zh-Hans": () => `${n} 人`, "zh-Hant": () => `${n} 人`, fr: () => counted(lang, n, "personne", "personnes"), es: () => counted(lang, n, "persona", "personas") })[lang]();
function optionLabel(id: Question["id"], changes: Change[], market: Market, lang: Lang): string {
  const last = changes[changes.length - 1];
  if (last.do === "budget") return upToLabel(money(last.amount!, market), lang);
  if (last.do === "goTo") return last.place!.name;
  if (last.do === "aim") return meanings[id]![last.aim.id]![lang];
  return peopleLabel(last.do === "people" ? last.count! : 1, lang);
}
/** A question with its answers in words. Also for a reply in another language than the page. */
export const questionIn = ({ id, options }: { id: Question["id"]; options: { changes: Change[] }[] }, tenure: Brief["tenure"], market: Market, lang: Lang): Question =>
  ({ id, ask: asks[id !== "budget" ? id : tenure === "buy" ? "price" : !market.living.transitPass ? "budget" : market.living.electricityPerM2 ? "all" : "travel"][lang], options: options.map(({ changes }) => ({ label: optionLabel(id, changes, market, lang), changes })) });

export function oneQuestion(facts: Facts, s: Search, now: number, lang: Lang): Question | undefined {
  const { brief } = s, { market } = facts, word = (id: Question["id"], options: Change[][]) => questionIn({ id, options: options.map(changes => ({ changes })) }, brief.tenure, market, lang);
  if (!brief.budget) {
    const costs = (s.order.length >= 4 ? s.order : s.inside).map(i => brief.tenure === "buy" ? facts.homes[i].price! : s.cost[i]).sort((a, b) => a - b); if (costs.length < 4) return undefined;
    const step = 10 ** Math.max(0, Math.floor(Math.log10(costs[costs.length >> 1])) - 1) * 5, amounts = [...new Set([.25, .5, .75].map(q => Math.ceil(costs[Math.floor(q * costs.length)] / step) * step))];
    return word("budget", amounts.map(amount => [{ do: "budget", amount, said: money(amount, market) }]));
  }
  if (!s.order.length) return undefined;
  const top = (changes: Change[]) => search(facts, apply(brief, changes), now).order.slice(0, 3).join();
  /** Only worth asking when two answers lead to different homes. */
  const ask = (id: Question["id"], options: Change[][]) => options.length > 1 && new Set(options.map(top)).size > 1 ? word(id, options) : undefined;
  const reading = (question: Question["id"], aim: Aim, id: AimId): Change[] => [...(id === aim.id ? [] : [{ do: "dropAim" as const, id: aim.id }]), { do: "aim", aim: { id, weight: aim.weight, said: meanings[question]![id]![lang] } }];
  for (const aim of brief.aims) {
    const said = plain(aim.said); if (!said || aim.mode || insisted(aim.said)) continue;
    if (aim.id === "light" && windows.test(said) && market.measures.includes("sun")) { const q = ask("windows", (["light", "view", "space"] as const).map(id => reading("windows", aim, id))); if (q) return q; }
    if (aim.id === "view" && highFloor.test(said) && !saysView.test(said)) { const q = ask("floor", (["view", "quiet", "light"] as const).map(id => reading("floor", aim, id))); if (q) return q; }
    if (aim.id === "space" && !brief.people) { const q = ask("people", [1, 2, 3, 4].map(count => [{ do: "people", count }])); if (q) return q; }
    if (aim.id === "commute" && !brief.goTo) {
      const places = market.places.filter(p => p.kind === "campus" || p.kind === "work").slice(0, 3);
      const q = ask("goTo", [...places, { name: market.centre.name, at: market.centre.at, kind: "station" } as Place].map(place => [{ do: "goTo", place }])); if (q) return q;
    }
  }
  return undefined;
}
