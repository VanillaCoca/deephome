/** Short questions about the home that is open: how long the queue is, the last day, what the rent includes, how big, which floor. The answer is what the publisher states, and what nobody states is said to be unknown. */
import { isChinese, type Lang, type Say } from "../i18n";
import { and, capital, lower, spaced, type Tell } from "../i18n/say";
import { plain } from "./language";
import type { Home, Included, Market } from "./types";
import { closesAt, dayLabel, floorName, sizeLabel, yearsLabel } from "./words";

export type FactId = "queue" | "deadline" | "included" | "size" | "floor";
/* Each language in its own words, because the patterns of the reader are about wishes and turn some of these words into others. */
const asking = /[?？]\s*$|^[\s¿¡]*(?:and |but |so |ok |et |y |och )?(?:how|what|whats|when|which|on what|until when|by when|is|are|does|do|has|combien|quel(?:le)?s?|a quel|quand|jusqu|est ce|cuant[oa]s?|cual|cuando|hasta cuando|en que|que|incluye|esta|hur|nar|vad|vilken|ingar)\b|多久|多长|多大|多少|[几哪]|什么|吗|何时/;
const topics: [FactId, RegExp][] = [
  ["queue", /\b(?:how (?:long|many years|much (?:time|queue\w*|waiting))\b.*\b(?:queu\w*|wait\w*|line)|(?:queue|queu?e?ing|waiting) (?:time|list|line)|(?:how long|what) is the (?:queue|wait)|(?:temps|duree|delai|annees?|ans|liste|file) d attente|combien de temps.* attend\w*|cuant[oa]s?\b.*\b(?:espera\w*|cola)|(?:tiempo|anos|lista) de espera|hur lang(?:t|e)?\b.*\b(?:ko\w*|vanta\w*)|kotid\w*|hur manga ar\b.*\bko\w*)\b|(?:排队?|等)(?:要|得|需要)?(?:排|等)?(?:多久|几年|多长|多少年)|排队时间|(?:要|得)排队吗|队(?:伍)?(?:有)?多长/],
  ["deadline", /\b(?:deadline|(?:last|final) (?:day|date)|closing date|apply by|(?:until when|by when|when|how long)\b.*\b(?:apply|applications?|close[sd]?|expires?)|date limite|dernier (?:jour|delai)|jusqu a quand|quand\b.*\b(?:candidat\w*|postuler|cloture)|fecha limite|ultimo dia|hasta cuando|plazo|cuando\b.*\b(?:cierra|termina|solicit\w*)|sista (?:ansoknings)?(?:dag\w*|datum\w*)|nar\b.*\b(?:ansok\w*|stanger))\b|截止|最后(?:一天|期限)|(?:申请|报名)(?:可以)?(?:到|截至)?(?:什么时候|哪一?天|几号|何时)|(?:什么时候|哪一?天|几号|何时)(?:之?前)?(?:要|得)?(?:申请|报名)/],
  ["included", /\b(?:includ(?:e|es|ed|ing)|covered by the rent|part of the rent|compris(?:e|es)?|inclus(?:e|es)?|inclut|comprend|incluid[oa]s?|incluyen?|ingar)\b|(?:包含?|含|包括)(?:不包|不含|了)?(?:哪些|什么|水|电|网|暖|气)|(?:水|电|网|暖气?|气)(?:费|电)*(?:都|也|是)?(?:包|含)/],
  ["size", /\bhow (?:big|large|small|many (?:square|m2|sqm|sq))\b|\b(?:what|whats)(?: is)? (?:the |its )?(?:size|floor area|surface)\b|\bquelle(?: est)?(?: la| sa)? (?:surface|superficie|taille)|\bcombien de (?:m2|metres carres)|\bcuantos m(?:etros|2)|\b(?:que|cual es (?:la|su)) (?:superficie|tamano)|\bcomo de grande|\bhur stort?\b|多大|多少(?:平|坪)|几(?:平|坪)|面积/],
  ["floor", /\b(?:what|which) (?:floor|storey)\b|\bquel etage\b|\b(?:en )?que planta\b|\ben que piso\b|\bvilken vaning\b|(?:几|哪一?|第几|多少)(?:楼|层)/],
];
/** Such words ask what would be good, or for other homes, and not what this home is. */
const advice = /\b(?:do you have|are there|homes|flats|apartments|others?|y a t il des|hay (?:pisos|viviendas)|should|better|best|recommend|conseill\w*|deberia\w*|recomiend\w*|mejor)\b|应该|比较好|推荐|都(?:行|可以|好)|建议|有没有|别的|其他/;
/** The size or the floor of one part of a home is not the size or the floor of the home. */
const part = /\b(?:kitchen|bath ?rooms?|bed ?rooms?|living room|rooms?|balcony|terrace|yard|garden|cellar|windows?|building|cuisine|salle|salon|sejour|chambres?|pieces?|balcon|cave|fenetres?|immeuble|cocina|bano|dormitorios?|habitacion(?:es)?|terraza|patio|trastero|ventanas?|edificio|kok|badrum|sovrum|vardagsrum|fonster)\b|厨房|浴室|卫生间|客厅|卧室|房间|阳台|院子|花园|窗|这栋|整栋/;
export function factAsked(text: string): FactId | undefined {
  const words = plain(text).replace(/\s+/g, " ").trim(); if (words.length > 90 || !asking.test(words) || advice.test(words)) return undefined;
  const topic = topics.find(([, re]) => re.test(words))?.[0]; return (topic === "size" || topic === "floor") && part.test(words) ? undefined : topic;
}

const things: [Included, RegExp, Say][] = [
  ["electricity", /\b(?:electric\w*|power|electricite|courant|luz|electricidad|el(?= ingar)|elen)\b|\bingar el\b|电/, { en: "electricity", "zh-Hans": "电费", "zh-Hant": "電費", fr: "l’électricité", es: "la electricidad" }],
  ["heat", /\b(?:heat\w*|chauffage|calefaccion|varme\w*)\b|暖/, { en: "heat", "zh-Hans": "暖气", "zh-Hant": "暖氣", fr: "le chauffage", es: "la calefacción" }],
  ["water", /\b(?:water|eau|agua|vatten|vattnet)\b|水/, { en: "water", "zh-Hans": "水费", "zh-Hant": "水費", fr: "l’eau", es: "el agua" }],
  ["internet", /\b(?:internet|wi ?fi|broadband|bredband)\b|网/, { en: "internet", "zh-Hans": "网络", "zh-Hant": "網路", fr: "internet", es: "internet" }],
];
const texts = {
  waited: { en: y => `Similar homes went to people who had queued for ${y}.`, "zh-Hans": y => `类似的房子给了排队 ${y}的人。`, "zh-Hant": y => `類似的房子分配給了排隊 ${y}的人。`, fr: y => `Des logements similaires sont allés à des personnes qui attendaient depuis ${y}.`, es: y => `Viviendas similares fueron para personas con ${y} de espera.` } as Tell<[years: string]>,
  quick: { en: "This one asks for little or no waiting time.", "zh-Hans": "这一套几乎不用等。", "zh-Hant": "這一間幾乎不用等。", fr: "Celui-ci demande peu ou pas d’attente.", es: "Esta pide poca o ninguna espera." },
  noYears: { en: "It goes through the public queue, and the waiting time is not published.", "zh-Hans": "它通过公共排队分配，排队时间没有公布。", "zh-Hant": "它透過公共排隊分配，排隊時間沒有公布。", fr: "Il passe par la file d’attente publique, et le temps d’attente n’est pas publié.", es: "Va por la lista de espera pública y el tiempo de espera no está publicado." },
  lottery: { en: "It is given out by lottery, so years in a queue do not count.", "zh-Hans": "它是抽签分配的，不看排队年数。", "zh-Hant": "它是抽籤分配的，不看排隊年數。", fr: "Il est attribué par tirage au sort, l’ancienneté dans une file ne compte pas.", es: "Se adjudica por sorteo, así que los años de espera no cuentan." },
  open: { en: "There is no queue, it goes to the first who applies.", "zh-Hans": "不用排队，先到先得。", "zh-Hant": "不用排隊，先到先得。", fr: "Il n’y a pas de file d’attente, le premier dossier l’emporte.", es: "No hay lista de espera, es por orden de llegada." },
  application: { en: "It goes by application to the publisher, and a waiting time is not published.", "zh-Hans": "要向发布方申请，等待时间没有公布。", "zh-Hant": "要向刊登方申請，等待時間沒有公布。", fr: "Il faut déposer une candidature auprès de l’annonceur, et aucun temps d’attente n’est publié.", es: "Se solicita al anunciante y el tiempo de espera no está publicado." },
  until: { en: d => `The last day to apply is ${d}.`, "zh-Hans": d => `申请截止到 ${d}。`, "zh-Hant": d => `申請截止到 ${d}。`, fr: d => `Le dernier jour pour candidater est le ${d}.`, es: d => `El último día para solicitarla es el ${d}.` } as Tell<[day: string]>,
  closed: { en: d => `Applications closed on ${d}.`, "zh-Hans": d => `申请已于 ${d}截止。`, "zh-Hant": d => `申請已於 ${d}截止。`, fr: d => `Les candidatures ont pris fin le ${d}.`, es: d => `El plazo terminó el ${d}.` } as Tell<[day: string]>,
  noDay: { en: "The last day to apply is not published.", "zh-Hans": "申请截止日期没有公布。", "zh-Hant": "申請截止日期沒有公布。", fr: "Le dernier jour pour candidater n’est pas publié.", es: "El último día para solicitarla no está publicado." },
  yes: { en: w => `Yes, the rent includes ${w}.`, "zh-Hans": w => `包括，房租里含${w}。`, "zh-Hant": w => `包括，房租裡含${w}。`, fr: w => `Oui, le loyer comprend ${w}.`, es: w => `Sí, el alquiler incluye ${w}.` } as Tell<[what: string]>,
  unlisted: { en: (w, all) => `The publisher does not list ${w} as included. The rent includes ${all}.`, "zh-Hans": (w, all) => `发布方没有写明包含${w}。房租里含${all}。`, "zh-Hant": (w, all) => `刊登方沒有寫明包含${w}。房租裡含${all}。`, fr: (w, all) => `L’annonceur n’indique pas ${w} dans le loyer. Le loyer comprend ${all}.`, es: (w, all) => `El anunciante no indica que incluya ${w}. El alquiler incluye ${all}.` } as Tell<[what: string, all: string]>,
  includes: { en: all => `The rent includes ${all}.`, "zh-Hans": all => `房租里含${all}。`, "zh-Hant": all => `房租裡含${all}。`, fr: all => `Le loyer comprend ${all}.`, es: all => `El alquiler incluye ${all}.` } as Tell<[all: string]>,
  nothing: { en: "The publisher does not state what the rent includes.", "zh-Hans": "发布方没有说明房租包含什么。", "zh-Hant": "刊登方沒有說明房租包含什麼。", fr: "L’annonceur n’indique pas ce que le loyer comprend.", es: "El anunciante no indica qué incluye el alquiler." },
  size: { en: s => `The home has ${s}.`, "zh-Hans": s => `面积是 ${s}。`, "zh-Hant": s => `面積是 ${s}。`, fr: s => `La surface est de ${s}.`, es: s => `La superficie es de ${s}.` } as Tell<[size: string]>,
  noSize: { en: "The size is not published.", "zh-Hans": "面积没有公布。", "zh-Hant": "面積沒有公布。", fr: "La surface n’est pas publiée.", es: "La superficie no está publicada." },
  floor: { en: f => `The publisher states: ${f}.`, "zh-Hans": f => `发布方写的是${f}。`, "zh-Hant": f => `刊登方寫的是${f}。`, fr: f => `L’annonceur indique\u00a0: ${f}.`, es: f => `El anunciante indica: ${f}.` } as Tell<[floor: string]>,
  noFloor: { en: "The floor is not published.", "zh-Hans": "楼层没有公布。", "zh-Hant": "樓層沒有公布。", fr: "L’étage n’est pas publié.", es: "La planta no está publicada." },
  noHome: { en: "Open a home first, then I can answer that from its data.", "zh-Hans": "先打开一套房子，我再按它的数据回答。", "zh-Hant": "先打開一間房子，我再按它的資料回答。", fr: "Ouvrez d’abord un logement, et je répondrai d’après ses données.", es: "Abre primero una vivienda y te respondo con sus datos." },
} satisfies Record<string, Say | Tell<[string]> | Tell<[string, string]>>;

export function factAnswer(said: string, home: Home | undefined, market: Market, lang: Lang, now = Date.now()): string | undefined {
  const id = factAsked(said); if (!id) return undefined; if (!home) return texts.noHome[lang];
  const gap = isChinese(lang) ? "" : " ", { access, size, floor, floors, includes } = home;
  switch (id) {
    case "queue": {
      if (access.kind !== "queue") return texts[access.kind][lang];
      return access.queueYears ? texts.waited[lang](yearsLabel(access.queueYears, lang)) + (access.quick ? gap + texts.quick[lang] : "") : access.quick ? texts.quick[lang] : texts.noYears[lang];
    }
    case "deadline": {
      const at = closesAt(home, market); if (at === Infinity) return texts.noDay[lang];
      return texts[at < now ? "closed" : "until"][lang](dayLabel(new Date(at - 1000).toISOString(), market, lang));
    }
    case "included": {
      const words = plain(said), asked = things.filter(([, re]) => re.test(words)), name = (list: typeof things) => spaced(and(list.map(([, , say]) => say[lang]), lang)), listed = things.filter(([thing]) => includes.includes(thing));
      if (!listed.length) return texts.nothing[lang]; const missing = asked.filter(([thing]) => !includes.includes(thing));
      return !asked.length ? texts.includes[lang](name(listed)) : missing.length ? texts.unlisted[lang](name(missing), name(listed)) : texts.yes[lang](name(asked));
    }
    case "size": return size == null ? texts.noSize[lang] : texts.size[lang](sizeLabel(size, market, lang));
    case "floor": return floor == null ? texts.noFloor[lang] : capital(texts.floor[lang](lower(floorName(floor, lang, floors))));
  }
}
