/** Everything that comes from outside is checked here: a brief from a browser, changes and words from the model. Nothing is trusted and what does not hold is left out. */
import { knowledge, startBrief } from "../engine";
import { metresBetween } from "../engine/knowledge";
import { numbersInWords } from "../engine/language";
import { numberOf } from "../engine/numbers";
import type { Access, AimId, Brief, Change, Feature, Home, LatLon, Market, Must, Place } from "../engine/types";
import { isChinese, type Lang } from "../i18n";
import { hasChinese, scriptOf, toSimplified } from "../i18n/chinese";

export interface MarketData { market: Market; homes: Home[] }

const FEATURES: Feature[] = ["balcony", "lift", "newBuild", "renovated", "pets", "laundry", "dishwasher", "parking", "storage", "yard", "furnished", "accessible", "airConditioning"];
const GROUPS: Access["only"] = ["students", "youth", "seniors", "income", "shortTerm"];
const AIMS = Object.keys(knowledge) as AimId[];
const between = (value: unknown, low: number, high: number): value is number => typeof value === "number" && Number.isFinite(value) && value >= low && value <= high;
const words = (value: unknown, most = 120) => typeof value === "string" ? value.slice(0, most) : "";
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** A place by name, so nobody has to be trusted with coordinates. */
const placeNamed = (name: unknown, market: Market): Place | undefined => typeof name !== "string" ? undefined : market.places.find(p => same(p.name, name) || p.also?.some(a => same(a, name))) ?? (same(name, market.centre.name) ? { ...market.centre, kind: "station" } : undefined);
function placeFrom(raw: any, market: Market): Place | undefined {
  if (!raw || typeof raw.name !== "string" || !Array.isArray(raw.at) || !between(raw.at[0], -90, 90) || !between(raw.at[1], -180, 180)) return undefined;
  return placeNamed(raw.name, market) ?? { name: raw.name.slice(0, 80), at: [raw.at[0], raw.at[1]] as LatLon, kind: "area" };
}
function mustFrom(raw: any, market: Market, place: (raw: any) => Place | undefined, areas?: Set<string>): Must | undefined {
  const said = words(raw?.said);
  switch (raw?.key) {
    case "rooms": { const min = between(raw.min, 0, 12) ? raw.min : undefined, max = between(raw.max, 0, 12) ? raw.max : undefined; return min == null && max == null ? undefined : { key: "rooms", ...(min == null ? {} : { min }), ...(max == null ? {} : { max }), said }; }
    case "size": return between(raw.min, 5, 1000) ? { key: "size", min: raw.min, said } : undefined;
    case "floor": return between(raw.min, 0, 80) ? { key: "floor", min: Math.round(raw.min), said } : undefined;
    case "area": case "notArea": { const names = (Array.isArray(raw.names) ? raw.names : []).filter((n: unknown) => typeof n === "string" && n.length < 80 && (!areas || areas.has(n.toLowerCase()))).slice(0, 12); return names.length ? { key: raw.key as "area" | "notArea", names, said } : undefined; }
    case "queue": return between(raw.years, 0, 60) ? { key: "queue", years: raw.years, said } : undefined;
    case "feature": return FEATURES.includes(raw.feature) && typeof raw.want === "boolean" ? { key: "feature", feature: raw.feature, want: raw.want, said } : undefined;
    case "commute": { const to = place(raw.to); return to && between(raw.minutes, 1, 240) ? { key: "commute", to, minutes: Math.round(raw.minutes), said } : undefined; }
    default: return undefined;
  }
}
const aimFrom = (raw: any) => AIMS.includes(raw?.id) && between(raw.weight, 0, 1) ? { id: raw.id as AimId, weight: raw.weight, said: words(raw.said), ...(raw.mode === "literal" || knowledge[raw.id as AimId].modes?.[raw.mode] ? { mode: raw.mode as string } : {}) } : undefined;

/** A brief as a browser sends it. Everything unknown is dropped, nothing is trusted. */
export function briefFrom(raw: any, market: Market): Brief {
  if (!raw || typeof raw !== "object") return startBrief(market);
  const place = (p: any) => placeFrom(p, market), list = (value: unknown) => Array.isArray(value) ? value.slice(0, 30) : [], goTo = place(raw.goTo);
  return {
    market: market.id, tenure: raw.tenure === "buy" ? "buy" : "rent",
    ...(between(raw.budget?.amount, 1, 1e9) ? { budget: { amount: raw.budget.amount, said: words(raw.budget.said) } } : {}),
    musts: list(raw.musts).map(m => mustFrom(m, market, place)).filter(Boolean) as Must[],
    aims: list(raw.aims).map(aimFrom).filter(Boolean) as Brief["aims"],
    ...(goTo ? { goTo } : {}), ...(between(raw.people, 1, 12) ? { people: Math.round(raw.people) } : {}),
    belongsTo: list(raw.belongsTo).filter(g => GROUPS.includes(g)),
  };
}

const MUSTS: Must["key"][] = ["rooms", "size", "floor", "area", "notArea", "queue", "feature", "commute"];
const said = { type: "string", description: "The person's own words for this" };
const of = (kind: string, properties: Record<string, unknown>, required = Object.keys(properties)) => ({ type: "object", additionalProperties: false, properties: { do: { const: kind }, ...properties }, required: ["do", ...required] });
const must = (key: string, properties: Record<string, unknown>, required = Object.keys(properties)) => of("must", { must: { type: "object", additionalProperties: false, properties: { key: { const: key }, ...properties, said }, required: ["key", ...required, "said"] } });
const number = (minimum: number, maximum: number) => ({ type: "number", minimum, maximum });
/** What the model may ask for. The market, the tenure and an income are the person's alone to say. */
export const changeList = { type: "array", maxItems: 8, items: { anyOf: [
      of("budget", { amount: number(1, 1e9), said }),
      must("rooms", { min: number(0, 12), max: number(0, 12) }, []), must("size", { min: number(5, 1000) }), must("floor", { min: number(0, 80) }),
      must("area", { names: { type: "array", items: { type: "string" }, maxItems: 12 } }), must("notArea", { names: { type: "array", items: { type: "string" }, maxItems: 12 } }), must("queue", { years: number(0, 60) }), must("feature", { feature: { enum: FEATURES }, want: { type: "boolean" } }),
      must("commute", { to: { type: "string", description: "The exact name of a listed place" }, minutes: number(1, 240) }),
      of("dropMust", { key: { enum: MUSTS }, feature: { enum: FEATURES } }, ["key"]),
      of("aim", { aim: { type: "object", additionalProperties: false, properties: { id: { enum: AIMS }, weight: number(0, 1), mode: { type: "string" }, said }, required: ["id", "weight", "said"] } }),
      of("dropAim", { id: { enum: AIMS } }), of("goTo", { place: { type: "string", description: "The exact name of a listed place" } }), of("people", { count: number(1, 12) }),
    ] } } as const;
/** The model's changes, checked one by one in code. What does not hold is left out. */
export function changesFrom(raw: any, { market, homes }: MarketData): Change[] {
  const areas = new Set([...homes.flatMap(h => [h.area, h.city]), ...market.places.map(p => p.name)].map(n => n.toLowerCase()));
  return (Array.isArray(raw?.changes) ? raw.changes.slice(0, 8) : []).flatMap((c: any): Change[] => {
    switch (c?.do) {
      case "budget": return between(c.amount, 1, 1e9) ? [{ do: "budget", amount: Math.round(c.amount), said: words(c.said) }] : [];
      case "must": { const checked = mustFrom(c.must, market, name => placeNamed(name, market), areas); return checked ? [{ do: "must", must: checked }] : []; }
      case "dropMust": return MUSTS.includes(c.key) && (c.key !== "feature" || FEATURES.includes(c.feature)) ? [{ do: "dropMust", key: c.key, ...(c.key === "feature" ? { feature: c.feature } : {}) }] : [];
      case "aim": { const checked = aimFrom(c.aim); return checked ? [{ do: "aim", aim: checked }] : []; }
      case "dropAim": return AIMS.includes(c.id) ? [{ do: "dropAim", id: c.id }] : [];
      case "goTo": { const place = placeNamed(c.place, market); return place ? [{ do: "goTo", place }] : []; }
      case "people": return between(c.count, 1, 12) ? [{ do: "people", count: Math.round(c.count) }] : [];
      default: return [];
    }
  });
}

const rooms = /房|室|居|bed|rooms?\b|pièces?|chambres?|habitacion|dormitorio|cuartos?/giu;
const counted: Record<string, number> = { 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, second: 2, third: 3, fourth: 4, deuxième: 2, troisième: 3, segundo: 2, segunda: 2, tercer: 3, tercera: 3 };
const pieces = (text: string) => [...text.normalize("NFKC").toLowerCase().matchAll(/[\u3400-\u9fff]+|[\p{L}\d]+/gu)].flatMap(([word]) => /[\u3400-\u9fff]/.test(word) && word.length > 2 ? Array.from({ length: word.length - 1 }, (_, i) => word.slice(i, i + 2)) : [word]);
const hurry = /[尽儘]快|[马馬]上|急|[赶趕]|早点|早點|立刻|\d\s*(?:个|個)?[天周週月]|[一二两兩三四五六七八九十下这這本](?:个|個)?[周週月]|月底|截止|soon|asap|hurry|urgent|quick|right away|now\b|days?\b|weeks?\b|months?\b|before|by (?:the|next)|janu|febr|march|april|may\b|june|july|augu|sept|octo|nove|dece|vite|rapide|jours?\b|semaine|mois|avant|janvier|février|mars\b|pronto|rápid|urge|días?\b|semana|mes(?:es)?\b|antes|enero|febrero|marzo|cuanto antes/i;
/** Whether words that are given as somebody's own are in the main theirs. A wish with an invented reason is an invented wish. */
export function quotes(said: string, own: string) { const all = pieces(said), low = own.normalize("NFKC").toLowerCase(); return all.length > 0 && all.filter(piece => low.includes(piece)).length / all.length >= .6; }
/** Words with which somebody says that stairs are not possible for them. */
const upstairs = /lift|elevator|hiss|ascen|step.?free|stairs|wheelchair|walker|crutch|电梯|電梯|无障碍|無障礙|楼梯|樓梯|轮椅|輪椅|拐杖|腿脚|escal|roulant|béquille|rampe|marches|ruedas|muletas/i;
/**
 * Whether a hard limit comes from the person. A limit takes homes away, so a number in it has to be one they said, give
 * or take the living room that some places count and others do not. What only follows from their life is a wish.
 */
export function saidSo(change: Change, own: string): boolean {
  if (change.do === "aim") return quotes(change.aim.said, own) && (change.aim.id !== "soon" || hurry.test(own));
  if (change.do !== "must" && change.do !== "budget") return true;
  const spelled = (text: string) => [...numbersIn(text), ...[...text.toLowerCase().matchAll(/[一二两兩三四五六]|\p{Script=Latin}+/gu)].flatMap(m => counted[m[0]] ?? [])];
  const said = spelled(own), has = (n: number | undefined, off = 0, among = said) => n == null || among.some(s => Math.abs(s - n) <= off + n * 1e-6);
  if (change.do === "budget") return has(change.amount);
  const { must } = change;
  switch (must.key) {
    case "rooms": { const counts = [...own.matchAll(rooms)].flatMap(m => spelled(own.slice(Math.max(0, m.index - 12), m.index + m[0].length))); return has(must.min, 1, counts) && has(must.max, 1, counts); }
    case "size": return said.some(s => Math.abs(s - must.min) <= 1 || Math.abs(s * .0929 - must.min) <= 1);
    case "floor": return has(must.min, 1);
    case "queue": return has(must.years) || must.years === 0 && /z[eé]ro|cero|never|jamais|nunca|[没沒][有]?排|[没沒](?:有)?(?:登记|登記|报名|報名|注册|註冊)/i.test(own);
    case "commute": return has(must.minutes) || /小时|小時|hours?\b|heures?\b|horas?\b/i.test(own) && has(must.minutes / 60);
    case "feature": return must.feature !== "lift" && must.feature !== "accessible" || upstairs.test(own);
    default: return true;
  }
}

/* ---------------------------------------------------------------- the words of the model */

const some: Record<string, number> = { dozen: 12, half: .5, twice: 2, double: 2, triple: 3, douzaine: 12, moitie: .5, demi: .5, docena: 12, mitad: .5, medio: .5, media: .5, doble: 2, million: 1e6, millions: 1e6, millones: 1e6 };
/** Every number in a text, whether in digits, in Chinese or in the words of one of the other languages. */
export function numbersIn(text: string): number[] {
  // "12 000", "12,000" and "12.000" are one number, and "3,8" is 3.8.
  const plain = text.normalize("NFKC").replace(/(?<=\d)[\s\u00a0\u202f,.](?=\d{3}(?!\d))/g, "").replace(/(?<=\d),(?=\d)/g, ".").replace(/\b(?:k?m)2\b/gi, "").toLowerCase();
  const digits = [...plain.matchAll(/\d+(?:\.\d+)?(?:\s*(?:k\b|[万千]))?/g)].map(m => /k$/.test(m[0]) ? parseFloat(m[0]) * 1000 : numberOf(m[0]) ?? parseFloat(m[0]));
  const bare = plain.normalize("NFD").replace(/[\u0300-\u036f]/g, ""), written = [...numbersInWords(bare), ...[...bare.matchAll(/\b[a-z]+\b/g)].flatMap(m => some[m[0]] ?? [])];
  const chinese = [...toSimplified(plain).matchAll(/(?<![\d第])[二两三四五六七八九十百千万][一二两三四五六七八九十百千万]*(?=\s*(?:套|个|元|克朗|分钟|小时|平|公里|米|年|成|倍|%|层|楼|间|百|千|万))|一[百千万][一二两三四五六七八九十百千万]*/g)].flatMap(m => numberOf(m[0]) ?? []);
  return [...digits, ...written, ...chinese];
}
/** Capital letters that are no claim about a home: days, months, and what we call ourselves. */
const harmless = /^(?:DeepHome|OK|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December|Christmas|Easter|English|French|Spanish|Chinese|Swedish|Finnish|Canadian|American)$/;
/** Somebody who talks says "about 25 000" for 24 738, and that is true enough. */
const near = (said: number, given: number) => Math.abs(given - said) < 1e-6 || said >= 1000 && said % 100 === 0 && Math.abs(given - said) <= given * .015;
/** One sentence of the model holds when each number and each name in it was given to it. One, two and three may count what it just said, and a question claims nothing. */
export function sound(text: string, given: string, lang?: Lang) {
  // Chinese in the other script reads like somebody else's product.
  if (lang && isChinese(lang) && hasChinese(text) && (scriptOf(text) ?? lang) !== lang) return false;
  if (/[?？]["”’」』»)）]*\s*$/.test(text)) return true;
  // "A dozen or so minutes" is a number too, and nobody gave it.
  if (/[十百][几幾多][^一-龥]{0,2}(?:分|小时|小時|公里|米|公尺|平|套|間|间|年|欧|歐|美|加|克)|[几幾][十百千]/.test(text)) return false;
  const allowed = [1, 2, 3, ...numbersIn(given)]; if (numbersIn(text).some(n => !allowed.some(a => near(n, a)))) return false;
  const known = given.toLowerCase();
  return [...text.matchAll(/(?<=[\p{L}\d,’')]\s)\p{Lu}[\p{L}]{2,}/gu)].every(m => harmless.test(m[0]) || known.includes(m[0].toLowerCase()));
}

/** Words that turn from the home just named to another one, or to several. */
const elsewhere = /另|其他|其它|第[二三][套间間]|前者|后者|後者|刚才|剛才|[两兩三]套|[两兩三][间間](?!房)|\b(?:others?|another|the second|the third|both|former|latter|(?:the|these) two|autres?|les deux|ces deux|(?:la|le) (?:seconde?|première|premier|deuxième)|ce(?:lle|lui)-ci|otr[ao]s?|la (?:segunda|tercera|primera)|ambas|(?:las|estas) dos)\b/iu;
const digits = String.raw`(?<![\p{Script=Latin}\d])(?:\d{1,3}(?:[ ,.\u00a0\u202f]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d+)?)(?!\d)`, amount = new RegExp(String.raw`[$€]\s?${digits}|${digits}\s?[k万千]?\s?(?:[$€]|(?:kr|sek|cad|usd|eur|euros?|couronnes?|coronas?|kronor|dollars?|dólares)\b|克朗|欧元|歐元|加元|美元)`, "giu");
/** The sums of money in a text. "270 sq ft" is in the facts, and "$270 less" still is not. */
const sums = (text: string) => [...text.normalize("NFKC").matchAll(amount)].flatMap(m => numbersIn(m[0].replace(/[$€]/g, " ")));
/** A draw is only spoken of where homes go by one, except to say that this is none. */
const draw = /抽签|抽籤|摇号|搖號|\blotter(?:y|ies)\b|\btirages?\b|\bsorteos?\b|\bloteries?\b/i, noDraw = /(?:不是|并非|並非|不靠|没有|沒有|非)\s*(?:抽签|抽籤|摇号|搖號)|\b(?:not|no|never|pas|ni|sin)\b[^.,;]{0,24}(?:lotter|tirage|sorteo|loterie)/i;
/** "Two of them have a second bedroom", and "the only one": counts that have to come from the facts. */
const partOf = /(?:其中(?:只)?(?:有)?\s*|\bdont\s+|\bof (?:which|them|those),?\s+|\bde (?:las|los) que\s+)(\d+|[一二两兩三四五六七八九]|une?|deux|trois|one|two|three|una?|dos|tres)(?![\p{Script=Latin}\d])(?!\s*(?:分|min|%|公|米|k|chambres?|pièces?|(?:bed)?rooms?|habitaciones|dormitorios|[个個间間]?[是为為]?(?:[卧臥]室|房[间間])))/iu, only = /唯一|\bonly (?:one|home|flat|apartment|place|option)\b|\bseule?s? (?:logement|appartement|option|choix)\b|\b(?:le seul|la seule|the only one|el único|la única) (?:qui|that|which|que)\b|\búnic[ao]s?\b/i;
const small: Record<string, number> = { 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, un: 1, une: 1, deux: 2, trois: 3, one: 1, two: 2, three: 3, una: 1, dos: 2, tres: 3 }, countKeys = /^(?:homesThatFit|homesThatFitBefore|homesThatFitNow|homesNow|homesByRooms|homesThatAskLittleOrNoWaiting|howMany|rulesOut)$/;
/** What a sentence says about the last day, in days from today. */
const closing = /截止|报名|報名|deadline|clos(?:es|ing)|apply by|ferme|clôtur|candidature|cierra|plazo|solicitud/i, dayWords: [RegExp, number][] = [[/今天|今日|今晚|今夜|\btoday\b|\btonight\b|this evening|aujourd[’']hui|\bce soir\b|cette nuit|\bhoy\b|esta (?:noche|tarde)/i, 0], [/明天|明日|\btomorrow\b|\bdemain\b|\bmañana\b/i, 1], [/后天|後天|day after tomorrow|après-demain|pasado mañana/i, 2]];
const noStairs = /(?:不用|不必|无需|無需|不需要|没有|沒有|免)(?:再)?(?:爬|走)?[楼樓]梯|no stairs|without (?:any )?stairs|sans escaliers?|pas d[’']escaliers?|sin escaleras/i, inFloors = /[一二两兩三四五六七八九十\d]\s?[楼樓](?![梯上下层層])/;
const compared = /更便宜|最便宜|更低|最低|便宜一|低一截|最[划劃]算|最[实實]惠|\bcheap(?:er|est)\b|(?:moins|plus) ch(?:er|ère)|(?:loyer|prix)[^.,;]{0,25} (?:moins|plus) (?:élevé|bas|avantageux|abordable)|más barat[ao]|(?:alquiler|precio)[^.,;]{0,25} más (?:baj|económic|asequible)|\blowest\b|\blower rent/i;
/** How many rooms or bedrooms a sentence gives a home. One is left alone, because "one more room" counts nothing. */
const roomsSaid = /(?<![\p{L}\d.,])(\d|deux|trois|quatre|cinq|two|three|four|five|dos|tres|cuatro|cinco)[\s-]+(?:(pièces?|estancias|rooms?)|(chambres?|bedrooms?|dormitorios|habitaciones))(?!\p{L})|([二两兩三四五六\d])\s*(?:[个個间間]\s*)?(?:(房[间間]|居室)|(卧室|臥室|睡房))/giu, spelledOut: Record<string, number> = { deux: 2, trois: 3, quatre: 4, cinq: 5, two: 2, three: 3, four: 4, five: 5, dos: 2, tres: 3, cuatro: 4, cinco: 5, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6 };
/** Whether the rooms a sentence names can be those of this home. Where every room counts, the living room is one of them and no bedroom. */
function roomsHold(text: string, { rooms }: Home, counting: Market["counts"]) {
  return rooms == null || [...text.normalize("NFKC").matchAll(roomsSaid)].every(m => { const n = spelledOut[(m[1] ?? m[4]).toLowerCase()] ?? Number(m[1] ?? m[4]), beds = Boolean(m[3] ?? m[6]); return n < 2 || (counting === "bedrooms" ? n === rooms || !beds && n === rooms + 1 : beds ? n === Math.floor(rooms) - 1 : Math.abs(n - rooms) < 1); });
}
/** The cheapest of all, against merely cheaper than the one before. */
const utmost = /最|\b(?:le|la|les) (?:moins|plus)\b|\b(?:el|la|los|las) (?:\p{L}+ )?más\b|\bcheapest\b|\blowest\b/iu, largest = /最[宽寬]敞|(?:空[间間]|面[积積])最大|最大的(?:一[套间間]|房)|\ble plus (?:spacieux|grand)\b|\bthe (?:largest|biggest) (?:home|flat|apartment|place|one|of)\b|\bmost spacious\b|\bmás (?:amplio|amplia|espacios[oa])\b/i, sizes = /\d+(?:[.,]\d+)?\s?(?:m²|m2|㎡|平|sq)/gi;
/** A comparison of prices or sizes without the numbers cannot be checked, so it is only fine with both figures next to it. "Cheaper, 10 449 kr" also stands when the sentence before gave the other price. */
export const comparesBlindly = (text: string, before = "") => compared.test(text) && sums(text).length + (sums(text).length && !utmost.test(text) ? sums(before).length : 0) < 2 || largest.test(text) && (text.match(sizes) ?? []).length < 2;
/** Words about the machine behind the conversation, which mean nothing to the person. */
export const showsMachine = (text: string) => /[系][统統](?:里|裡|中|上|[无無]法|不能|[没沒]有|[显顯]示|找不到)|[数數][据據][库庫]|(?:[显顯]示|出示).{0,6}卡片|\b(?:the|my|our) (?:system|database)\b|\b(?:le|mon|notre) système\b|base de données|\b(?:el|mi|nuestro) sistema\b|base de datos/i.test(text);
/** Asks for the years in the queue, which somebody has told already. */
export const asksYears = (text: string) => asking.test(text) && /(?:ann[ée]es?|\bans\b|\bzéro\b)[^?]{0,40}(?:file|attente)|(?:file|attente)[^?]{0,40}(?:ann[ée]es?|\bans\b|depuis combien)|排[^？?]{0,8}(?:多少年|[几幾]年|多久|多[长長])|[队隊][龄齡]|排[队隊]年|years?[^?]{0,40}(?:queue|waiting)|how long[^?]{0,40}(?:queue|waiting)|años[^?]{0,40}(?:cola|espera|lista)|(?:cola|lista)[^?]{0,40}años/i.test(text);
const plain = (text: string) => text.normalize("NFKC").replace(/\s+/g, " ").toLowerCase();
/** "The waiting time is not published" is wrong for a home whose publisher says that it asks for little or none, or what similar ones took. */
const noWaitTold = /(?:等待|等候|排[队隊]|[轮輪]候)[^，。；,;]{0,10}(?:[没沒]有?|未)(?:公布|公[开開]|[说說]明|注明|[写寫])|(?:[没沒]有?|未)(?:公布|公[开開]|[说說]明)[^，。；,;]{0,8}(?:等待|等候|排[队隊]|[轮輪]候)|\bwait(?:ing)?\b[^.,;]{0,30}\b(?:not|n[’']t|un)\s?(?:been )?(?:published|stated|given|known)|\bnot (?:say|publish|state)[^.,;]{0,30}\bwait|attente[^.,;]{0,30}\b(?:pas|non) (?:été )?(?:publi|communiqu|indiqu|précis|connu)|espera[^.,;]{0,30}\bno (?:est[áa] |se ha |se |figura)?(?:public|indic|sabe|conoc)|\bno (?:se )?(?:publica|indica|dice)[^.,;]{0,30}espera/iu;
const littleWait = /几乎不用等|幾乎不用等|几乎不需要等|幾乎不需要等|little or no wait|peu ou pas d[’']attente|poca o ninguna espera/i;
/** "All of them are in one area": it sees four homes of many, so this only holds when the facts say that there is one area. */
const everywhere = /\b(?:tou(?:te)?s|surtout|principalement|essentiellement|la plupart|all|mostly|mainly|most (?:of|homes|flats|places)|every|todos|todas|sobre todo|la mayor[ií]a|principalmente)\b|都在|全在|全都|全部|大多|大部分|主要在|基本(?:都|上)|集中在/i, homesWord = /logements?|appartements?|\b(?:ils|elles) sont|\b(?:homes|flats|apartments|options|they|them)\b|viviendas|pisos|est[áa]n|[房套]|[选選][择擇]|[它牠][们們]/i, theseFew = /\b(?:all|the) (?:two|three)\b|\bles (?:deux|trois)\b|\bl[ao]s (?:dos|tres)\b|[这這]?[两兩三][套间間]/i;

const asking = /[?？]["”’」』»)）]*\s*$/;
const schooling = /schools?\b|kindergarten|daycare|[ée]coles?\b|coll[èe]ge|lyc[ée]e|maternelle|cr[èe]che|escuela|colegio|instituto|guarder[ií]a|skola\b|koulu|学校|學校|[小中上放]学|[小中上放]學|幼[儿兒]园|幼[儿兒]園/iu;
/** The place of the school somebody told us about: where they go, when one of their sentences names it together with a school. A question tells nothing. */
export const theirSchool = (own: string, goTo?: Place) => goTo && (own.match(/[^.。!！?？\n]+[.。!！?？\n]?/g) ?? []).some(s => !asking.test(s) && schooling.test(s) && [goTo.name, ...(goTo.also ?? [])].some(name => plain(s).includes(plain(name)))) ? goTo : undefined;
/** The schools next to homes that are too far from that place to be the same one. */
export function otherSchools(homes: Home[], place: Place) {
  const near = new Set<string>(), far = new Set<string>(); for (const { at, place: around } of homes) if (at && around?.school) (metresBetween(at, place.at) < 2000 ? near : far).add(around.school.name);
  return [...far].filter(name => !near.has(name));
}
/** Whether a sentence asks once more which school it is ("again"), or takes one next to a home for theirs ("wrong"). */
export function doubtsSchool(text: string, place: Place, others: string[]): "again" | "wrong" | undefined {
  const low = plain(text), named = others.some(name => low.includes(plain(name))), there = low.includes(plain(place.name));
  if (asking.test(text) ? named || schooling.test(text) && there && /vraiment|\bbien\b|really|actually|realmente|de verdad|真的|[确確][实實]|是不是|是否/i.test(text) : (named || schooling.test(text) && there) && /savoir si|vérifier si|whether|saber si|是否|[还還]是/i.test(text)) return "again";
  return named && /^[\s"“«¿¡]*(?:yes|oui|sí|是的|[对對没沒][错錯]?[，,。]|就是)/i.test(text) ? "wrong" : undefined;
}
const alone = (words: string) => `(?<!\\p{L})(?:${words})(?!\\p{L})`;
/** Words that say whether somebody is a man or a woman. Children and couples are not meant, so 子女 and 女儿 stand. */
const sexes = [
  new RegExp(`${alone("man|men|male|husband|boyfriend|he|him|his|homme|mari|copain|hombre|var[oó]n|marido|novio")}|男(?![女孩])|丈夫|老公|先生`, "iu"),
  new RegExp(`${alone("woman|women|female|wife|girlfriend|she|her|hers|femme|[ée]pouse|copine|mujer|esposa|novia")}|(?<![子儿兒男])女(?![儿兒孩])|她|妻子|老婆|太太`, "iu"),
];
/** A line about somebody without the parts that call them a man or a woman when their own words did not. "Me and my girlfriend" does not say who "me" is. */
export function withoutGuess(line: string, own: string) {
  const guess = (part: string) => sexes.some(sex => sex.test(part) && !sex.test(own)); if (!guess(line)) return line;
  return line.replace(/\s*[（(][^（()）]*[）)]/g, part => guess(part) ? "" : part).split(/(?<=[，；;。])|(?<=[,.])\s+/).filter(part => !guess(part)).join(" ").replace(/(?<=[，；。]) /g, "").replace(/[，,；;。.\s]+$/, "");
}
/**
 * Keeps what was given apart by home, so that a queue, a price or a street of one home is never told about another one.
 * `note` takes everything the model gets. `holds` checks a sentence against the home it is about: the one it names, or
 * else the one named last in the same answer.
 */
export function ledger(homes: Home[], lang?: Lang, daysLeft: (home: Home) => number | undefined = () => undefined, counting: Market["counts"] = "rooms") {
  const names = new Map(homes.map(h => [h.id, plain(h.title)])), titles = [...new Set(names.values())], about = new Map<string, string>();
  let common = "", all = "", person = "", oneArea = false; const areas = [...Map.groupBy(homes.flatMap(h => [...new Set([h.area, h.city])]).filter(Boolean), plain)].filter(([, all]) => all.length < homes.length / 2).map(([name]) => name), counts = new Set<number>(), seen = new Set<string>(), draws = homes.some(h => h.access.kind === "lottery");
  const count = (value: unknown): void => { if (typeof value === "number") counts.add(value); else if (value && typeof value === "object") Object.values(value).forEach(count); };
  const add = (title: string, text: string) => about.set(title, `${about.get(title) ?? ""}\n${text}`);
  /** The homes a text names, in full or by the street alone when that street is among those the model got. */
  const named = (text: string) => {
    const low = plain(text), whole = titles.filter(t => { const at = low.indexOf(t); return at >= 0 && !/^[\p{L}\d]/u.test(low.slice(at + t.length)); });
    return whole.length ? whole : [...about.keys()].filter(t => { const street = t.replace(/\s+\d.*$/, ""); return street.length > 4 && low.includes(street); });
  };
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") { const title = names.get((value as { id?: string }).id ?? ""); if (title) { seen.add((value as { id: string }).id); add(title, JSON.stringify(value)); } else for (const [key, inside] of Object.entries(value)) { if (countKeys.test(key)) count(inside); if (key === "areasInAll") oneArea = inside === 1; walk(inside); } }
    else if (typeof value === "string") { let last: string[] = []; for (const part of value.split(/(?<=[。！？!?\n])|(?<=[.])\s/)) { const here = named(part); if (here.length) last = here; if (last.length) for (const title of last) add(title, part); else common += `\n${part}`; } }
    else if (value != null) common += `\n${value}`;
  };
  return {
    note(value: unknown) { all += `\n${typeof value === "string" ? value : JSON.stringify(value)}`; walk(value); },
    /** The homes whose facts were given. */
    seen: seen as ReadonlySet<string>,
    /** What the person said. They may name any number, and it can be said back to them. */
    heard(text: string) { person += `\n${text}`; all += `\n${text}`; common += `\n${text}`; },
    /** A check for one answer, sentence after sentence. `home` ties it to one home from the start. */
    reader(home?: Home) {
      let last = home ? [names.get(home.id)!] : [], before = "";
      const from = (titles: string[]) => [common, ...titles.map(t => `${t}\n${about.get(t) ?? ""}`)].join("\n");
      const holds = (text: string, source: string) => sound(text, source, lang) && sums(text).every(sum => [...sums(source), ...numbersIn(person)].some(given => near(sum, given)));
      return (text: string) => {
        const here = named(text), who = here.length ? here : last, several = elsewhere.test(text) || here.some(t => !about.has(t));
        // Without a name it speaks about homes in general or about one of them. Then all its numbers have to come from the same place, so that no range is made up out of several homes.
        const ok = several ? holds(text, all) : who.length ? holds(text, from(who)) : holds(text, common) || [...about.keys()].some(t => holds(text, from([t])));
        if (!ok || /[?？]["”’」』»)）]*\s*$/.test(text)) return ok;
        const them = who.length && !several ? homes.filter(h => who.includes(names.get(h.id)!)) : [], day = closing.test(text) ? dayWords.findLast(([word]) => word.test(text))?.[1] : undefined;
        if (comparesBlindly(text, before) || showsMachine(text) || !draws && draw.test(text) && !noDraw.test(text)) return false;
        const part = partOf.exec(text)?.[1].toLowerCase(); if (part && !counts.has(small[part] ?? Number(part)) || only.test(text) && !counts.has(1)) return false;
        if (everywhere.test(text) && homesWord.test(text) && !theseFew.test(text) && !oneArea && areas.some(area => plain(text).includes(area))) return false;
        if (noWaitTold.test(text) && (them.length ? them.every(h => h.access.quick || h.access.queueYears) : here.length < 2 && littleWait.test(text))) return false;
        if (them.length === 1 && !roomsHold(text, them[0], counting)) return false;
        if (them.length && (noStairs.test(text) && !them.some(h => h.floor === 0 || h.features.lift) || inFloors.test(text) && them.every(h => h.floor != null) || day != null && !them.some(h => daysLeft(h) === day))) return false;
        if (here.length) last = here; before = text; return true;
      };
    },
  };
}
