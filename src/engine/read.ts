/**
 * Reads a sentence into changes, without a model, in English, Chinese, French and Spanish, and Swedish for the basics.
 * French and Spanish are turned into the English of these patterns first (see language.ts), Traditional into Simplified.
 * Every pattern takes its words out of the sentence, so whatever is left at the end was not understood and says so.
 */
import { normalize, Traced, type Range } from "../catalog/trace";
import type { Lang, Say } from "../i18n";
import { hasChinese } from "../i18n/chinese";
import { lower, quoted, spaced } from "../i18n/say";
import { insisted, windows } from "./advise";
import { apply } from "./brief";
import { costOf, mustLabel } from "./decide";
import { income, incomeOf, unfair } from "./fair";
import { aimIds, aimLabel, knowledge } from "./knowledge";
import { carriesNothing, english, fold, languageOf, plain, understood, type Tongue } from "./language";
import { marketName, namesOf } from "./names";
import { amount, numberOf, small } from "./numbers";
import type { Access, Aim, AimId, Brief, Change, Feature, Home, Market, Must, Place } from "./types";
import { money, roomsLabel } from "./words";

/** `homes` is optional and lets the reader know every neighbourhood that has homes today. `lang` is the language of the page. */
export interface Context { brief: Brief; market: Market; markets: Market[]; about?: Home; homes?: Home[]; lang?: Lang }

/* ---------------------------------------------------------------- places */

const countryWords: Record<string, string> = { US: "usa|united states|america|the states|etats unis|ee ?uu|美国", GB: "uk|united kingdom|england|britain|angleterre|inglaterra|英国", SE: "sweden|sverige|suede|瑞典" };
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const word = (name: string) => /[\u4e00-\u9fff]/.test(name) ? esc(name) : `\\b${esc(name)}\\b`;
const countryPatterns = new Map<string, string>();
function countryPattern(code: string) {
  if (!countryPatterns.has(code)) {
    const names = new Set<string>();
    for (const language of ["en", "zh", "zh-Hant", "fr", "es", "sv"]) try { const name = new Intl.DisplayNames([language], { type: "region" }).of(code); if (name) names.add(plain(name)); } catch { /* an unknown code has no name */ }
    countryPatterns.set(code, [...names].filter(n => n.length > 1 && n !== code.toLowerCase()).map(word).concat(countryWords[code] ? [`\\b(?:${countryWords[code].split("|").filter(w => !/[\u4e00-\u9fff]/.test(w)).join("|")})\\b`] : []).join("|") || "(?!)");
  }
  return countryPatterns.get(code)!;
}
const cityPattern = (market: Market) => namesOf(market).map(word).join("|");

interface Mention { name: string; place?: Place; area: boolean }
interface Places { re: RegExp; by: Map<string, Mention> }
const placeCache = new WeakMap<Market, { homes?: Home[]; places: Places }>();
/** Ordinary words that are also the name of some neighbourhood. */
const ordinary = new Set("centrum,center,centre,central,centro,city,park,parc,parque,station,gare,university,campus,downtown,garden,lake,hill,school,city centre,city center,town centre,innerstan,keskusta".split(","));
function placesOf(market: Market, homes?: Home[]): Places {
  const ready = placeCache.get(market); if (ready && ready.homes === homes) return ready.places;
  const by = new Map<string, Mention>(), add = (key: string, mention: Mention) => { const k = plain(key).trim(); if (k.length > (/[\u4e00-\u9fff]/.test(k) ? 1 : 2) && !ordinary.has(k)) { const old = by.get(k); by.set(k, old ? { ...old, place: old.place ?? mention.place, area: old.area || mention.area } : mention); } };
  for (const place of market.places) for (const name of [place.name, ...place.also ?? []]) add(name, { name: place.name, place, area: place.kind === "area" });
  for (const name of [market.centre.name]) add(name, { name, place: { name, at: market.centre.at, kind: "station" }, area: false });
  if (homes) for (const [names, key] of [[new Set(homes.map(h => h.area)), "area"], [new Set(homes.map(h => h.city)), "city"]] as const) for (const name of names) if (name && !(key === "city" && normalize(name) === normalize(market.name))) add(name, { name, area: true });
  // "Stockholm University" is "l'université de Stockholm" and "la Universidad de Estocolmo" too.
  for (const place of market.places) {
    const named = /^(?:University of (.+)|(.+) University)$/.exec(place.name); if (!named) continue;
    const own = plain(named[1] ?? named[2]), city = namesOf(market);
    for (const name of city.includes(own) ? city : [own]) for (const key of hasChinese(name) ? [name + "大学"] : [`university of ${name}`, `${name} university`, `universite de ${name}`, `universite d ${name}`, `universidad de ${name}`]) add(key, { name: place.name, place, area: false });
  }
  const names = [...by.keys()].sort((a, b) => b.length - a.length);
  const places = { by, re: names.length ? new RegExp(names.map(word).join("|"), "g") : /(?!)/g };
  placeCache.set(market, { homes, places });
  return places;
}
/** Short names that are also a word somewhere, "LES" in "les fenêtres" or "SU" in "su barrio". They count only in capitals. */
const shouted = new Set("les,su,gu,got,fit,hus,hel,des,una,ses,mon,sin,arn,lic".split(","));
/** One private-use letter stands for each place in the sentence, so later patterns can say "a place here". */
const FIRST = 0xe100, P = "[\\ue100-\\ue1ff]", OWN = "\ue0ff";
/** Letters to add, drop, change or swap to get from one word to the other. */
function distance(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i ? j ? 0 : i : j));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

/* ---------------------------------------------------------------- how something is said */

const small_ = "(?:(?:the|a|an|any|my|to|it|be|being|about|so|too|very|really|that|this|on|in|of|en|ett|det|le|la|les|un|une|de|du|se|is|are|for|with|have|having|somewhere|something|要|有|太|很|住|是|那个|这个|带|什么)\\s*)*$";
const before = {
  drop: new RegExp(`(?:\\b(?:forget|never ?mind|skip|drop|remove|ignore|(?:do ?nt|dont|do not|doesnt|does not|not|no longer|never) (?:really |even |actually )?(?:need|care(?: about| for)?|mind|have to(?: have| be)?)|no need(?: for| to be| to have)?|doesnt matter if|glom|strunta i|behover inte|pas besoin|oubliez?)|不再(?:需要|要)?|不需要|不用|不必|不在乎|不关心|不在意|不介意|不考虑|无所谓|忘掉|忘了|去掉|拿掉|取消|删掉|删除|别管|不管)\\s*${small_}`),
  no: new RegExp(`(?:\\b(?:no|not|without|avoid|non|never|dont want|do not want|dont like|except for|inte|ingen|inget|inga|utan|vill inte ha|pas|sans|except)|不想要|不要|不想|别|(?<!不能|不可以)没有?|不是|避免|不带|(?:不(?:能|可以?|许|准|让)|禁止)(?:养|有)?|不养|不)\\s*${small_}`),
  soft: new RegExp(`(?:\\b(?:ideally|preferabl[ye]|prefer(?:red)?|if possible|maybe|perhaps|hopefully|a bit(?: of)?|a little|slightly|bonus|garna|helst|kanske|de preference|si possible|idealement|would (?:love|enjoy|prefer)|would be (?:nice|good|great|lovely)(?: to)?)|最好(?:能|是|有|带|可以)*|尽量|希望(?:能|有)*|有点|稍微|偏好|可以的话|如果能)\\s*(?:have |with |som |med |avec )?${small_}`),
  strong: new RegExp(`(?:\\b(?:very|really|super|extremely|(?:the )?most important(?:ly)?(?: thing)?(?: is)?|must(?: be| have)?|definitely|absolutely|above all|especially|priority(?: is)?|as .{1,12} as possible|(?:i )?(?:really |do )?mean|literally|valdigt|mycket|maste|tres|vraiment|surtout)|非常|特别|不能没有|不能少|少不了|一定要?|必须|最重要(?:的)?(?:是)?|最看重|真的|超级?|很|首先|就要|就是要|非要|尤其)\\s*(?:have |want |need |would like |like |想要?|需要)?${small_}`),
};
const after = {
  drop: /^[\s,]*(?:(?:is|are) )?no (?:longer )?(?:need(?:ed)?|necessary|important)(?: for)?|^[\s,]*(?:(?:is|are|does|do|thats)\s*)?(?:nt |not )?(?:(?:not |isnt |arent )?(?:really )?(?:needed|necessary|required|important)(?<=(?:not|nt).{0,24})|(?:doesnt|does not|dont|do not) (?:really )?matter|optional|not important|behovs inte|spelar ingen roll|(?:一?点|一?些)?(?:也|都)?(?:无所谓|没关系|没差|不要紧|不介意)|不重要|不需要|不用了?|不必|算了|都行|都可以|都好|没关系|没差|随便|可有可无|不要了|就不要了|没有也行|没有也可以|没有也没关系)/,
  soft: /^[\s,]*(?:would be (?:nice|good|great|lovely|a plus|ideal)|if possible|is a (?:plus|bonus)|preferred|ideally|vore (?:bra|trevligt)|si possible|(?:就|会)?更好了?|就最好了?|最好|加分|优先|(?:会|就)?很?不错)/,
  strong: /^[\s,]*(?:(?:is|are) (?:the )?(?:most |very |really |super )?(?:important|a must|essential|key|crucial|non negotiable|priority)|comes first|first\b|matters? (?:a lot|most|the most)|most of all|最重要|很重要|非常重要|是必须的|是第一|第一)/,
  enough: /^\s*enough/,
  /** Spanish and Chinese may put the no last, "en Kista no". */
  no: /^\s*(?:no(?= *(?:$|[,.;!]))|不行|不考虑|除外|免谈)/,
};
/** "Noise is fine": a complaint that they can live with. */
const fine = /^(?:一?点|一?些)?(?:也|都)(?:行|可以|ok)|^\s*(?:is|are|would be) (?:totally |perfectly |quite |also )?(?:fine|ok|okay|acceptable|no problem)\b/;
type Manner = "plain" | "soft" | "strong" | "no" | "drop";
const clause = /[,;!?。、\n]|\.(?!\d)|\b(?:but|and|or|men|och|mais|et)\b|但是?|不过|而且|还有/g;
function manner(text: string, start: number, end: number): { how: Manner; from: number } {
  let left = text.slice(Math.max(0, start - 60), start), cut = 0;
  for (const m of left.matchAll(clause)) cut = m.index! + m[0].length;
  const base = Math.max(0, start - 60) + cut; left = left.slice(cut);
  const right = text.slice(end, end + 40), at = (key: keyof typeof before) => { const m = before[key].exec(left); return m && m.index; };
  if (after.drop.test(right)) return { how: "drop", from: start };
  const drop = at("drop"); if (drop != null) return { how: "drop", from: base + drop };
  const no = at("no");
  // 没有电梯不行 says no twice, so the lift is a must.
  if (after.no.test(right)) return no != null && /^\s*不行/.test(right) ? { how: "strong", from: base + no } : { how: "no", from: start };
   if (no != null) return { how: after.enough.test(right) || /不够\s*$/.test(left) ? "strong" : "no", from: base + no };
  if (after.enough.test(right) || /不够\s*$/.test(left)) return { how: "strong", from: start };
  const soft = at("soft"); if (soft != null) return { how: "soft", from: base + soft };
  if (after.soft.test(right)) return { how: "soft", from: start };
  const strong = at("strong"); if (strong != null) return { how: "strong", from: base + strong };
  if (after.strong.test(right)) return { how: "strong", from: start };
  return { how: "plain", from: start };
}
const WEIGHT: Record<"plain" | "soft" | "strong", number> = { plain: .7, soft: .4, strong: 1 };

/** Questions about the result change nothing. */
const costly = /\b(?:what|how much)\b.*\bcosts?\b|\bcosts how much\b|\bhow much (?:is|for|do|does|would|pay|pago|pagaria|paie|more|cheaper|too expensive|(?:of )?(?:an?|the)|it)\b|\bprice (?:of )?(?:an?|the|having)\b(?! ?\d)|(?:要|贵|花|是|加)?多少钱|贵多少|值多少|差多少|要多少(?=\s*(?:[?？]|$))/;
const curious = /^[\s¿¡]*(?:but |and |so |ok |no )?why\b|\bcompare\b|\bwhats? (?:is )?the difference\b|为什么|为何|为啥|对比一?下?|比较一下|比一比|(?:有什么|有何|哪里)(?:区别|不同|差别|不一样)|差在哪/;
export const asksCost = (text: string) => costly.test(understood(text));
export const asksWhy = (text: string) => curious.test(understood(text));

/* ---------------------------------------------------------------- features */

/** `aim` is what a soft wish for it becomes. `keepNo` marks things people really do refuse. */
const features: { feature: Feature; re: RegExp; want?: false; aim?: AimId; keepNo?: true }[] = [
  { feature: "furnished", want: false, re: /\b(?:un ?furnished|without furniture|omoblerat?d?|non meublee?)\b|不(?:要)?(?:带|含|附)家具|空(?:房|屋)/g },
  { feature: "furnished", re: /\b(?:furnished|with furniture|moblerat?d?|meublee?)\b|(?:带|有|含|附)(?:带)?家具|家具(?:齐全)?|家电齐全/g, keepNo: true },
  { feature: "accessible", re: /\b(?:wheelchair(?: accessible)?|accessible|accessibility|barrier free|step free|rullstol(?:sanpassad)?|fauteuil roulant|pmr)\b|无障碍|轮椅/g, aim: "ease" },
  { feature: "parking", re: /\b(?:(?:free |a )?(?:parking|garage)(?: (?:spaces?|spots?|included))?|(?:car|bil) ?space|somewhere to park|parkering(?:splats)?|stationnement)\b|(?:能|可以|好)?停车(?:位|场)?|车位|车库/g },
  { feature: "dishwasher", re: /\b(?:dish ?washer|diskmaskin|lave vaisselle)\b|洗碗机/g },
  { feature: "laundry", re: /\b(?:(?:in (?:unit|suite) |own |private )?(?:laundry|washing machine|washer)(?: in (?:the )?(?:unit|suite|apartment|flat))?|tvattmaskin|lave linge|machine a laver)\b|(?:独立|室内|个人)?洗衣(?:机|房)?/g },
  { feature: "airConditioning", re: /\b(?:air ?con(?:ditioning|ditioned)?|a\/c|climatisation|luftkonditionering)\b|空调|冷气/g },
  { feature: "lift", re: /\b(?:lifts?|elevators?|hiss|hissi|ascenseur)\b|电梯/g, aim: "ease" },
  { feature: "newBuild", re: /\b(?:(?:a )?new(?:ly)? (?:build|built|construction|development|building)s?|brand new|nybygg(?:e|t|d|da)|nyproduktion|construction neuve)\b|新建(?:的)?|新(?:大)?楼盘?|新房|新成屋|新屋|全新(?:的)?(?:房子)?/g, aim: "condition", keepNo: true },
  { feature: "storage", re: /\b(?:storage (?:room|unit)|locker|cellar|basement storage|kallarforrad|vindsforrad)\b|储物间|储藏(?:室|间)|地下室/g, aim: "storage" },
  { feature: "yard", re: /\b(?:(?:(?:own|private|fenced) )?(?:back ?|front ?)?yards?|own garden|private garden|egen tradgard)\b|院子|庭院|私家花园/g, aim: "outdoors" },
  { feature: "balcony", re: /\b(?:balcon(?:y|ies|s)?|balkong(?:en|er)?|parvek(?:e|keella))\b|阳台/g, aim: "outdoors" },
];

/* ---------------------------------------------------------------- the reader */

const groups: { group: Access["only"][number]; re: RegExp }[] = [
  { group: "students", re: /\b(?:students?(?: (?:housing|homes?|flats?|apartments?))?|studerar|studentlagenhet(?:er)?|studentbostad|etudiante?s?)\b|(?:大|留|交换)?学生(?:公寓|宿舍)?|研究生|博士生/g },
  { group: "seniors", re: /\b(?:seniors?(?: (?:housing|homes?))?|retired|retirees?|pensioners?|pensionar|retraitee?s?)\b|退休|老年人|老人|长者|银发族/g },
  { group: "youth", re: /\b(?:youth (?:housing|homes?)|young (?:person|adult|people|professional)s?|ungdomsbost(?:ad|ader)|ungdom)\b|青年(?:公寓|房)?|年轻人/g },
  { group: "income", re: /\b(?:low income|income (?:restricted|limited)|rent geared to income|affordable housing|social housing)\b|低收入(?:户)?|廉租房?|保障房|社会住宅|社宅|公屋/g },
  { group: "shortTerm", re: /\b(?:short ?(?:term|time)(?: (?:rental|contract|lease|let|stay))?|sublets?|sublease|temporary|(?:a |only |just )?(?:for )?(?:a )?(?:few|couple of) months|korttid(?:skontrakt)?|andrahand|(?:(?:for|only|just|max|at most|up to) )+(?:[1-6]|one|two|three|four|five|six) months)\b|(?:只|就|最多|不超过)(?:住|租)?[1-6一二两三四五六]个月|(?:住|租)[1-6一二两三四五六]个月(?!后)|短租|短期|临时(?:住)?|(?:只|就)?(?:住|租)几个月/g },
];
const symbols: [RegExp, string[]][] = [
  [/^(?:sek|swedish kron(?:or|a))$/, ["SEK"]], [/^(?:kr|kronor|:-|克朗)$/, ["SEK", "NOK", "DKK", "ISK"]], [/^(?:€|eur|euros?|欧元?)$/, ["EUR"]], [/^(?:£|gbp|pounds?|quid|英镑|镑)$/, ["GBP"]],
  [/^(?:us\$|usd|美元|美金)$/, ["USD"]], [/^(?:ca\$|cad|加元|加币)$/, ["CAD"]], [/^(?:\$|dollars?|bucks|刀)$/, ["USD", "CAD", "AUD", "NZD", "SGD", "HKD"]], [/^(?:人民币|rmb|cny)$/, ["CNY"]], [/^(?:chf|francs?)$/, ["CHF"]],
];
const unit = "蚊|us\\$|ca\\$|\\$|€|£|sek|usd|cad|euros?|eur|gbp|chf|rmb|cny|kr(?:onor)?|:-|dollars?|bucks|pounds?|quid|francs?|克朗|加元|加币|美元|美金|刀|欧元|欧|英镑|镑|人民币|元|块钱?";
const per = "(?:\\s*(?:(?:per|a|each|every|/|i|par|om) ?(?:month|mo\\b|manad(?:en)?|mois|week|wk|vecka|year|yr)|pcm|pm\\b|monthly|weekly|/?(?:每|一)个?(?:月|周)|/月|月))?";
/** What counts time, size, height or a share. A number in front of one of these is never money, "最多 45 分钟". */
const otherUnit = "(?:(?:min(?:s|ute[srn]?|uter|uters|utos?)?|h|hrs?|hours?|heures?|horas?|timm(?:e|ar)|days?|dagar|jours|dias|weeks|veckor|semaines?|semanas?|months|manader|mois|meses|years|ans|anos|m2|sqm|kvm|sq\\.? ?ft|sqft|square|km|kilomet(?:er|re)s?|met(?:er|re)s?|floors?(?! ?\\d)|storeys?|stops?|percent|pour cent|por ciento)\\b|m²|%|(?:分钟|分(?!之)|小时|钟头|刻钟|天|星期|礼拜|周(?!租)|年|公里|米|公尺|平方|平(?![时均])|坪|尺|楼|层|站|岁)|个(?:月|小时|钟头|星期|礼拜))";
const notMoney = `(?!\\d|(?:(?<!\\d{3})[.,]\\d+)?\\s*(?:(?:~|to|or|and|a|et|y|o|到|至)\\s*\\d+\\s*)?${otherUnit})`;
const nice = (value: number) => { const step = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, value))) - 1); return Math.round(value / (step / 2)) * (step / 2); };
const flat = (re: RegExp | string) => typeof re === "string" ? new RegExp(re, "g") : re.global ? re : new RegExp(re.source, "g");

/** Hours as minutes, the longer phrases first. "24 hours" is an opening time, so it stops at three. */
const clock: [RegExp, (m: RegExpMatchArray) => number][] = [
  [/([一二两三123])个?半(?:个)?(?:小时|钟头)|([一二两三123])个?(?:小时|钟头)半/g, m => numberOf(m[1] ?? m[2])! * 60 + 30], [/半个?(?:小时|钟头)/g, () => 30], [/([一三])刻钟/g, m => numberOf(m[1])! * 15],
  [/(?<![\d.十])([1-3](?:\.\d+)?|[一二两三])个?(?:小时|钟头)/g, m => Math.round(numberOf(m[1])! * 60)],
  [/\b(?:an?|one|1) hour and a half\b|\bone and a half hours?\b/g, () => 90], [/\b(?:half an hour|half hour|en halvtimme)\b/g, () => 30], [/\b(?:a )?quarter of an hour\b/g, () => 15],
  [/(?<![\d.,] ?)\b([1-3]) ?h ?([0-5]\d)\b/g, m => Number(m[1]) * 60 + Number(m[2])], [/(?<![\d.,] ?)\b(an|one|two|three|en|tva|[1-3](?:[.,]\d)?) ?(?:hours?|hrs?|heures?|horas?|timm(?:e|ar))\b/g, m => Math.round(numberOf(m[1])! * 60)],
];

interface Heard { changes: Change[]; steps: string[]; leftover: string[]; lang: Lang }
/** School names that are also ordinary words, or that any city could have. */
const anywhere = new Set("the new school,新学院,city college,universitetet,electrum,city centre campus,university main building".split(","));
const schoolCache = new WeakMap<Market, Map<string, string>>();
function schoolsOf(market: Market) {
  if (!schoolCache.has(market)) schoolCache.set(market, new Map([...placesOf(market).by].filter(([key, { place }]) => place?.kind === "campus" && !anywhere.has(key) && !shouted.has(key)).map(([key, { name }]) => [key, name])));
  return schoolCache.get(market)!;
}
/** Where somebody studied once is not where they are going. */
const studied = /\b(?:graduated?|alum(?:na|ni|nus)?|diplomee?s?|licenciad[oa]s?|graduad[oa]s?)\b|毕业/;
/** The one other city whose schools are named in the sentence. A name that two cities share says nothing. */
function schoolElsewhere(text: string, { market, markets }: Context) {
  const words = Traced.normalized(fold(text.slice(0, 800).normalize("NFKC"))).text, here = placesOf(market).by, cities = new Map<Market, string[]>();
  for (const other of markets) if (other.id !== market.id) for (const [key, name] of schoolsOf(other)) if (!here.has(key) && new RegExp(word(key)).test(words)) cities.set(other, [...cities.get(other) ?? [], name]);
  return cities.size === 1 && !studied.test(words) ? [...cities][0] : undefined;
}
/** A school is in one city, so "30 minutes to KTH" is a search in Stockholm, wherever the page started. A company is not: people work for Google everywhere. */
export function read(text: string, context: Context): Heard {
  const heard = readIn(text, context); if (heard.changes.some(c => c.do === "market" || (c.do === "goTo" && c.place))) return heard;
  const [market, names] = schoolElsewhere(text, context) ?? []; if (!market) return heard;
  const move: Change = { do: "market", market: market.id }, there = readIn(text, { ...context, market, brief: apply(context.brief, [move]), about: undefined, homes: undefined });
  if (!there.changes.some(c => c.do === "goTo" && c.place && names!.includes(c.place.name))) return heard;
  return { ...there, changes: [move, ...there.changes], steps: [stepOf(move, market, context.brief, there.lang)!, ...there.steps].slice(0, 6) };
}
function readIn(text: string, { brief, market, markets, about, homes, lang: page }: Context): Heard {
  const { tongue, lang } = languageOf(text, page), zh = tongue === "zh", steps: string[] = [], changes: Change[] = [];
  // The small letters of "m²" and "3ª" stay in what is quoted back, and are plain ones for the patterns.
  const source = text.slice(0, 800).split(/([²ªº])/).map((part, i) => i % 2 ? part : part.normalize("NFKC")).join("").replace(/(\d(?:\s*(?:k|万|萬|千))?)\s*[-–—~]\s*(?=\d)/g, "$1~");
  let t = Traced.normalized(fold(source.replace(/[²ªº]/g, small => small.normalize("NFKC")))); // as long as what was typed, so positions in one are positions in the other
  const said = (ranges: Range[]) => ranges.length ? source.slice(Math.min(...ranges.map(r => r[0])), Math.max(...ranges.map(r => r[1]))).replace(/~/g, "-").trim() : "";
  if (asksCost(text) || asksWhy(text)) return { changes, steps: [looking[lang]], leftover: [], lang };
  const lost: Range[][] = [];
  /** Take every match out. Return false to say that the words were not understood after all. */
  const take = (re: RegExp | string, on: (match: RegExpMatchArray, words: string, how: ReturnType<typeof manner>) => void | boolean) => {
    const text = t.text, traced = t;
    t = t.take(flat(re), (match, ranges) => { const end = match.index! + match[0].length, how = manner(text, match.index!, end); if (on(match, said(how.how === "strong" ? traced.ranges(how.from, end) : ranges), how) === false) lost.push(ranges); });
  };
  let place = market, now = brief; // the market and the brief as this sentence has them so far
  const add = (...next: Change[]) => { changes.push(...next); now = apply(now, next); };
  const must = (key: Must["key"], feature?: Feature) => now.musts.find(m => m.key === key && (m.key !== "feature" || m.feature === feature));
  const aim = (id: AimId, weight: number, words: string, mode?: string) => {
    const same = changes.findIndex(c => c.do === "aim" && c.aim.id === id), old = same >= 0 ? (changes[same] as { aim: Aim }).aim : undefined;
    // "Big windows, lots of light" already says why, so the plainer words win over the stand-in.
    const standIn = (s: string) => id === "light" && windows.test(normalize(s)) && !insisted(s);
    const next: Aim = { id, weight: Math.max(weight, old?.weight ?? 0), said: old && !(standIn(old.said) && !standIn(words)) ? old.said : words, ...(mode ?? old?.mode ? { mode: mode ?? old?.mode } : {}) };
    if (same >= 0) { changes[same] = { do: "aim", aim: next }; now = apply(now, [changes[same]]); } else add({ do: "aim", aim: next });
  };
  const goTo = (to: Place, words: string, weight = 1) => { add({ do: "goTo", place: to }); aim("commute", weight, words); };

  // Money in other languages first, so "瑞典克朗" is not a trip to Sweden.
  t = t.reword(/瑞典克朗/g, "克朗").reword(/\bswedish kron(?:or|a)\b|\bcouronnes? suedoises?\b|\bcoronas? suecas?\b/g, "sek");
  if (new RegExp(unfair.source, "i").test(t.text)) { take(unfair, () => {}); steps.push(leaving[lang]); }

  /* where */
  const from = /(?:\b(?:from|fran|de|desde|depuis)|来自|从)\s*$/, found: Mention[] = [], letter = (mention: Mention) => { found.push(mention); return String.fromCharCode(FIRST + found.length - 1); };
  // "Uppsala University" is one name, so it is read before the city in it.
  for (const other of [...markets].sort((a, b) => Number(b.id === market.id) - Number(a.id === market.id))) {
    const { by } = placesOf(other, other.id === market.id ? homes : undefined), city = new RegExp(cityPattern(other)), long = [...by.keys()].filter(name => city.test(name) && name.replace(city, "").trim().length > (hasChinese(name) ? 1 : 2)).sort((a, b) => b.length - a.length);
    if (long.length) t = t.reword(new RegExp(long.map(word).join("|"), "g"), match => {
      if (other.id !== place.id) { if (place.id !== market.id) return match[0]; place = other; add({ do: "market", market: other.id }); }
      return letter(by.get(match[0])!);
    });
  }
  for (const other of [...markets].sort((a, b) => Number(b.id === market.id) - Number(a.id === market.id))) for (const pattern of [cityPattern(other), countryPattern(other.country)]) {
    const text = t.text;
    take(`(?:${pattern})(?:市|的)?`, match => {
      if (from.test(text.slice(0, match.index)) || other.id === place.id || place.id !== market.id) return;
      if (pattern !== cityPattern(other) && other.country === place.country) return;
      place = other; add({ do: "market", market: other.id });
    });
  }
  const local = placesOf(place, place.id === market.id ? homes : undefined);
  const typed = (match: RegExpMatchArray) => source.slice(...(t.ranges(match.index!, match.index! + match[0].length)[0] ?? [0, 0]));
  t = t.reword(local.re, match => shouted.has(match[0]) && typed(match) !== typed(match).toUpperCase() ? match[0] : letter(local.by.get(match[0])!));
  // Names are safe now, so the rest of a French or Spanish sentence can become the English of the patterns.
  t = english(t, tongue);
  for (const [pattern, count] of clock) t = t.reword(pattern, m => count(m) + (zh ? "分钟" : " min"));
  take(/\b(?:start (?:over|again|fresh)|reset(?: everything)?|clear (?:everything|all)|new search|borja om|recommencer)\b|重新开始|从头(?:开始|来)|重来|清空|全部清除/, () => {
    add({ do: "budget", amount: null, said: "" }, ...now.musts.map((m): Change => ({ do: "dropMust", key: m.key, ...(m.key === "feature" ? { feature: m.feature } : {}) })), ...now.aims.filter(a => a.said).map((a): Change => ({ do: "dropAim", id: a.id })), ...(now.goTo ? [{ do: "goTo" as const, place: null }] : []));
  });
  const at = (sign: string) => found[sign.charCodeAt(0) - FIRST];
  const asPlace = (mention: Mention): Place | undefined => {
    if (mention.place) return mention.place;
    const spots = homes?.filter(h => h.at && (h.area === mention.name || h.city === mention.name)).map(h => h.at!); if (!spots?.length) return undefined;
    return { name: mention.name, kind: "area", at: [0, 1].map(k => Math.round(spots.reduce((sum, s) => sum + s[k], 0) / spots.length * 1e4) / 1e4) as [number, number] };
  };
  take(new RegExp(`${P}(?:很|太|有点)?(?:没意思)`), () => {});
  const near = "near|close to|closer to|next to|around|by|beside|not far from|within reach of|(?:within |in )?walking distance (?:to|of|from)|nara|intill|lahella|pres d[eu](?: la)?|proche d[eu](?: la)?|a cote d[eu](?: la)?";
  const goes = "(?:(?:i |we |my |she |he )?(?:work|working|study|studying|job|office|campus|classes|school|university|commute|commuting|go|going|travel)(?: is| are| is located)?|jobbar|arbetar|pluggar|studerar|travaille|etudie) (?:in|at|near|to|i|pa|vid|a) (?:the )?";
  // Work or school without a name: the time still counts, measured to the last place they gave or to the centre.
  t = t.reword(/\b(?:my |the )?(?:work(?:place)?|job|office|school|university|uni|campus|jobbet|skolan|mon travail|bureau)\b(?=[\s,.]*(?:$|by|under|within|in|and|with|max|at|less|or|but|for|on|is|no|up|about|\d|,|\.))(?<=\b(?:to|from|near|close to|till|fran|nara|de|of) (?:my |the |mon )?(?:work(?:place)?|job|office|school|university|uni|campus|jobbet|skolan|travail|bureau))|(?:我)?(?:公司|单位|办公室|学校)(?=附近|旁边|近|要?\s*\d|不超过|最多|\s*[一二三四五]?十)|(?<=到|去|离|近)(?:我)?(?:的)?(?:公司|单位|办公室|学校|上班的地方)/g, OWN);
  const minutes = (raw: string, words: string, letter?: string) => {
    const centre: Place = { name: place.centre.name, at: place.centre.at, kind: "station" };
    const count = numberOf(raw), mention = letter && new RegExp(P).test(letter) ? at(letter) : undefined, to = mention ? asPlace(mention) : letter && letter !== OWN ? centre : now.goTo ?? centre;
    if (!count || !to) return false;
    if (mention) add({ do: "goTo", place: to });
    add({ do: "must", must: { key: "commute", to, minutes: Math.round(count), said: words } });
  };
  const least = "(?:(?:within|under|in|max(?:imum)?|at most|less than|up to|no more than|about|around|hogst|inom|a moins de|moins de|a)\\s*)*", span = `(?:${small}\\s*(?:~|to|or)\\s*)?(${small})\\s*(?:min(?:ute[sr]?|uter|s)?)\\b`;
  const how_ = "(?:\\s*(?:or less|max|maximum|at most))?(?:\\s*(?:commute|of|walk|walking|ride|drive|trip|away|door to door|by (?:train|metro|subway|bus|bike|car|public transport|transit)))*(?:\\s*(?:max|maximum|at most))?";
  const timed = (at: string) => {
    take(`${least}${span}${how_}\\s*(?:up to|to|from|of|at|till|fran|de|du|a)\\s*(?:the )?(${at})`, (m, words) => minutes(m[1], words, m[2]));
    take(`(?:commute|trip|ride)?\\s*(?:to|from) (?:the )?(${at})\\s*(?:in|within|under|is|max|at most|less than|takes?|,)*\\s*${span}(?:\\s*(?:or less|max))?`, (m, words) => minutes(m[2], words, m[1]));
    take(`(?:通勤)?(?:到|去|离|距离?)?\\s*(${at})(?:上班|上学)?(?:的)?(?:通勤|路程|时间|车程|地铁|公车|公交|搭车|坐车|开车|骑车|走路|步行|搭|坐)*(?:要|在|得)*(?:不超过|不要超过|别超过|最多|小于|控制在|大概|大约)?\\s*(${small})\\s*分钟(?:之内|以内|内|左右|以下|的路程)?`, (m, words) => minutes(m[2], words, m[1]));
    take(`(?:走路|步行|搭车|坐车|通勤)?\\s*(${small})\\s*分钟(?:之内|以内|内)?(?:就|能|可以|可)*(?:到|去|走到|通勤到)\\s*(${at})`, (m, words) => minutes(m[1], words, m[2]));
  };
  // "Ten minutes more is fine" moves the limit that is there.
  const later = (sign: 1 | -1) => (m: RegExpMatchArray, words: string) => { const old = must("commute"), by = numberOf(m[1] ?? m[2]); if (old?.key !== "commute" || !by) return false; add({ do: "must", must: { ...old, minutes: Math.max(5, old.minutes + sign * by), said: words } }); };
  const mins = "min(?:ute[sr]?|uter|s)?";
  take(`\\b(${small}) (?:more|extra|additional) ${mins}\\b|\\b(${small}) ?${mins} (?:more|extra|longer)\\b(?! than)`, later(1));
  take(`(?<!最|至|差不)多(?:个)?\\s*(${small})\\s*分钟(?:也|都)?(?:行|可以|没关系)?`, later(1));
  take(`\\b(${small}) (?:less|fewer) ${mins}\\b|\\b(${small}) ?${mins} (?:less|shorter)\\b(?! than)`, later(-1));
  take(`(?:少|缩短|快)(?:个)?\\s*(${small})\\s*分钟`, later(-1));
  // Named places first: "I work in Kista, 40 minutes at most" is about Kista.
  timed(P);
  timed("(?:city cent(?:er|re)|down ?town|cent(?:er|re)|centrum|市中心|市区)");
  take(new RegExp(`${goes}(${P})|在(${P})(?:附近)?(?:上班|工作|上学|读书|念书|学习|实习|读研|读博)|(?:去|到)(${P})(?:上班|上学|工作)|(?:公司|单位|学校|办公室|工作)(?:在|是)(${P})|(${P})(?:上班|上学|工作|读书)`), (m, words) => { const to = asPlace(at((m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5])!)); if (!to) return false; goTo(to, words); });
  take(new RegExp(`(?:\\b(?:${near}) (?:the )?)(${P})|(?:靠近|挨着|临近)(${P})(?:的地方)?|(?:离|在)?(${P})(?:附近|旁边|旁|周边|周围|不远|近一?点|近)`), (m, words, { how }) => { const to = asPlace(at((m[1] ?? m[2] ?? m[3])!)); if (!to || how === "no" || how === "drop") return false; goTo(to, words, how === "soft" ? .5 : 1); });
  // "KTH in under 30 minutes", without a word for the way there.
  take(`(${P})\\s*,?\\s*(?:within|in|under|max|at most|less than|no more than|up to)+\\s*(?:max |at most |under |less than )*${span}`, (m, words) => minutes(m[2], words, m[1]));
  timed(OWN);
  take(`(?:通勤|上班|上学)(?:时间)?(?:要|在|得)?(?:不超过|不要超过|别超过|最多|小于|控制在)?\\s*(${small})\\s*分钟(?:之内|以内|内|左右|以下)?`, (m, words) => minutes(m[1], words));
  take(`(?:commute|travel(?: time)?|trip)\\s*(?:is|of|time|to|in|within|under|below|max|at most|less than|no more than|up to|about)*\\s*${span}|${least}${span}(?:\\s*(?:or less|max))?\\s*commute`, (m, words) => minutes(m[1] ?? m[2], words));
  take(new RegExp(`(?:\\b(?:near|close to|by|nara|pres de) |靠近|离)?${OWN}(?:附近|旁边|近一?点|近)?`), (_, words) => aim("commute", .8, words));
  // "Near Chalmers, max 25 min": the time belongs to the place they just named.
  if (now.goTo) take(`${least}${span}${how_}|(${small})\\s*分钟(?:之内|以内|内|左右|以下)(?:就|能|可以|要)*(?:到)?`, (m, words) => minutes(m[1] ?? m[2], words));
  // "Ten minutes on foot from the metro": the wish is the metro. Its limit is not one that can be checked.
  take(`${least}${span}${how_}\\s*(?:to|from|of|at)\\s*(?:the |a |an )*(?=(?:nearest |closest )?(?:metro|subway|tube|underground|station|train|bus|tram|park|sea|lake|water|beach|supermarket|shops?|grocer|school|gym))|(?:走路|步行|走)?(?:${small})\\s*分钟(?:之内|以内|内)?(?:就|能|可以|要)*(?:走)?(?:到)?(?=地铁|车站|公园|超市|学校|健身房)`, () => {});
  const areas: string[] = [], areaWords: string[] = [], also = /\b(?:also|too|as well|or in|ocksa|aussi)\b|也(?:行|可以|考虑|看|要)|加上|再加/.test(t.text); let refusedArea = false;
  take(`(?:\\b(?:in|around|at|i|a|dans|only in)\\s+(?:the )?(?:area (?:of )?(?:the )?)?)?(${P})(?:区|那边|那里|这边|一带)?`, (m, words, { how }) => {
    const mention = at(m[1]), either = /^\s*(?:都|也)(?:可以|行)/.test(t.text.slice(m.index! + m[0].length));
    if (!either && (how === "no" || how === "drop")) {
      const old = must("area"); if (!old || old.key !== "area" || !old.names.includes(mention.name)) { if (now.goTo?.name === mention.name) add({ do: "goTo", place: null }); else return false; return; }
      const names = old.names.filter(n => n !== mention.name); refusedArea = true;
      add(names.length ? { do: "must", must: { ...old, names } } : { do: "dropMust", key: "area" }); return;
    }
    if (mention.area) { if (!areas.includes(mention.name)) areas.push(mention.name); areaWords.push(words); } else { const to = asPlace(mention); if (!to) return false; goTo(to, words, .7); }
  });
  if (areas.length) { const old = must("area"); add({ do: "must", must: { key: "area", names: old?.key === "area" && (also || refusedArea) ? [...new Set([...old.names, ...areas])] : areas, said: areaWords.join(", ") } }); }

  /* rent or buy */
  take(/\b(?:(?:want |looking |like )?to buy|buy(?:ing)?|for sale|purchase|kopa|till salu|acheter|a vendre)\b|买房|购房|想买(?!菜|东西)|买(?!菜|东西)/, (_, __, { how }) => { if (how !== "no" && now.tenure !== "buy") add({ do: "tenure", tenure: "buy" }); });
  take(/\b(?:(?:want |looking |like )?to rent|for rent|renting|rentals?|hyra|hyreslagenhet(?:er)?|uthyres|a louer|louer|location)\b|租房|出租|想租|租(?!金|约|期)/, (_, __, { how }) => { if (how !== "no" && now.tenure !== "rent") add({ do: "tenure", tenure: "rent" }); });

  /* size and floor */
  const m2 = "(?:m2|sqm|square met(?:er|re)s?|kvm|kvadrat(?:meter)?|metres? carres?|平方米|平米|平方(?!英)|平(?![时均方])|m\\b(?= ?2))", ping = "坪", ft = "(?:sq\\.? ?ft|square f(?:ee|oo)t|sqft|平方英尺|平方尺|平尺|尺)";
  const area = `\\d[\\d,.]*\\s*(?:${m2}|${ft}|${ping})`;
  take(`(\\d[\\d,.]*)\\s*(?:(${m2})|(${ft})|(${ping})) (?:more|extra|bigger|larger)\\b(?! than)|(?<!最|至|差不)(?:多|大|加)\\s*(\\d[\\d.]*)\\s*(?:(${m2})|(${ft})|(${ping}))`, (m, words) => {
    const old = must("size"), base = old?.key === "size" ? old.min : about?.size, by = numberOf(m[1] ?? m[5]); if (!base || !by) return false;
    add({ do: "must", must: { key: "size", min: Math.round((base + by * (m[3] ?? m[7] ? .092903 : m[4] ?? m[8] ? 3.3058 : 1)) * 10) / 10, said: words } });
  });
  // The search knows a smallest size only, so a largest one is named as not understood and never turned around.
  take(`(?<!\\b(?:not?|nothing|never) (?:any )?)\\b(?:under|below|max(?:imum)?|(?:smaller|less) than|at most|(?:no|not) (?:more|bigger|larger) than|up to|hogst)\\s*(?:\\d[\\d,.]*\\s*(?:~|to|and)\\s*)?${area}|(?:不(?:要|能|可以)?(?:超过|大于)|别超过|最多|最大|(?<!不|不要|不能)(?:小于|低于))\\s*${area}|${area}\\s*(?:max(?:imum)?\\b|at most\\b|tops\\b|or (?:less|smaller)\\b|以下|以内|之内)`, () => false);
  take(`(?:at least|(?:no|not|nothing) (?:less than|smaller than|under|below)|min(?:imum)?|minst|over|more than|above|bigger than|larger than|plus de|au moins|至少|最少|大于|不(?:少于|小于|低于)|起码)?\\s*(?:(${small})\\s*(?:~|to|and|到|至)\\s*)?(\\d[\\d,.]*|[一二两三四五六七八九十百]+)\\s*(?:(${m2})|(${ft})|(${ping}))(?:\\s*(?:or (?:more|bigger|larger|above)|and up|\\+|以上|左右|起|及以上))?`, (m, words, { how }) => {
    const count = numberOf((m[1] ?? m[2]).replace(/[.,]$/, "")); if (!count || how === "no" && !/至少|不少/.test(words)) return false;
    if (how === "soft") return aim("space", .5, words);
    add({ do: "must", must: { key: "size", min: Math.round(count * (m[4] ? .092903 : m[5] ? 3.3058 : 1) * 10) / 10, said: words } });
  });
  const groundIsOne = zh || ["US", "CA", "JP", "CN", "KR", "TW", "SG"].includes(place.country), floor = (raw: string) => { const n = numberOf(raw.replace(/(?:st|nd|rd|th|a|e)$/, "")) ?? { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, forsta: 1, andra: 2, tredje: 3 }[raw]; return n == null ? undefined : Math.max(0, n - (groundIsOne ? 1 : 0)); };
  take(/\b(?:(?:not?|dont want|avoid|without|except)(?: (?:on|in|at|a|an|the|any|to be|live|living))* (?:ground|first|bottom|street level|1st) ?(?:floors?|levels?)?|inte (?:pa )?(?:bottenvaning(?:en)?|markplan)|pas (?:de|au) rez de chaussee|above (?:the )?(?:ground|street) (?:floor|level))\b|(?:不要|不想要|不想住|不住|别是?|除了|避免|不能是|不)(?:要|想)?(?:住)?(?:在)?(?:一楼|1楼|底楼|底层|一层|1层|首层)|(?:一楼|1楼|底层|一层)(?:不要|不行|不考虑|除外)/, (_, words) => add({ do: "must", must: { key: "floor", min: 1, said: words } }));
  take(/\b(?:(?:the )?(?:ground|street level|bottom) ?(?:floor|level)?(?: is| would be)? (?:is )?(?:ok|okay|fine)|any floor|forget the floor|(?:the )?floor (?:doesnt matter|is not important|not needed))\b|(?:一楼|1楼|底层|一层)也?(?:行|可以|没关系)|楼层(?:无所谓|不限|都行)|几楼都行/, () => { if (must("floor")) add({ do: "dropMust", key: "floor" }); });
  // Nobody can ask for a highest floor here yet, so it is named as not understood and never turned into a lowest one.
  const storey = `(?:(?<![\\d.,] ?)\\d{1,2}(?:st|nd|rd|th|e)?|first|second|third|fourth|fifth) ?(?:floor|storey|etage|vaning(?:en)?)|(?:floor|vaning) \\d+|${small}\\s*(?:楼|层)`;
  take(`(?:\\b(?:(?:no|not|nothing|never) (?:any )?(?:higher|above|over|more)(?: than)?|below|under|lower than|at most|max(?:imum)?|up to|hogst)\\s*|(?:不(?:要|想|能|可以)?(?:超过|高于)|别超过|最高|最多|低于)(?:住)?)(?:the |on |floor (?=floor))*(?:${storey})|(?:${storey})(?:\\s*(?:at most|max(?:imum)?\\b|or (?:lower|below|less))|以下|以内|之内)`, () => false);
  take(`(?:at least|from|above|minst|over|至少|最低)?\\s*(?:the |on )*(?:((?<![\\d.,] ?)\\d{1,2}(?:st|nd|rd|th|e)?|first|second|third|fourth|fifth|tredje|andra) ?(?:floor|fl\\b|storey|etage|vaning(?:en)?)|(?:floor|vaning) (\\d+)|(${small})\\s*(?:楼|层))(?: ?(?:and|or|och|eller) ?(?:up|above|higher|more|uppat|hogre)| ?\\+|以上|及以上|起|往上)?`, (m, words, { how }) => {
    const min = floor((m[1] ?? m[2] ?? m[3])!); if (min == null || how === "no") return false;
    if (min > 0) add({ do: "must", must: { key: "floor", min, said: words } });
  });

  /* rooms */
  const bedrooms = (n: number) => place.counts === "rooms" ? n + 1 : n;
  t = t.reword(new RegExp(`\\b(?:between|from|mellan) (${small}) (?:and|och|to) (?=${small}\\s*(?:rooms?|bed ?rooms?|chambres?|pieces?|rum|rok)\\b)`, "g"), m => `${m[1]} to `);
  let shift = 0; // what a number of bedrooms becomes where people count rooms
  const asked = () => changes.flatMap(c => c.do === "must" && c.must.key === "rooms" ? [c.must] : []).pop();
  const rooms = (min: number | undefined, max: number | undefined, words: string) => {
    // "At least 2, at most 3" is one condition in two halves.
    const other = asked();
    if (other && min == null && max != null && other.max == null && other.min! <= max) { min = other.min; words = `${other.said}, ${words}`; }
    else if (other && max == null && min != null && other.min == null && other.max! >= min) { max = other.max; words = `${other.said}, ${words}`; }
    add({ do: "must", must: { key: "rooms", ...(min != null ? { min } : {}), ...(max != null ? { max } : {}), said: words } });
  };
  take(/\b(?:(?:one|an?|1) (?:more|extra|additional|another) (?:bed)?room|another (?:bed)?room|ett rum till)\b|多(?:要)?(?:一|1)(?:间|个)(?:房间|卧室|房)?/, (_, words) => { const old = must("rooms"), base = about?.rooms ?? (old?.key === "rooms" ? old.min ?? old.max : undefined); if (base == null) aim("work", .7, words); else rooms(base + 1, undefined, words); });
  take(/\b(?:(?:any|forget the|ignore the) (?:number of )?rooms?|(?:number of )?rooms? (?:(?:doesnt|dont) matter|(?:is |are )?not important))\b|几(?:室|房|个房间)都(?:行|可以)|房间数(?:量)?(?:无所谓|不限|不重要)/, () => add({ do: "dropMust", key: "rooms" }));
  take(/\b(?:studios?(?: (?:apartment|flat)s?)?|bachelor(?: apartment)?|yksiot?a?|ett rum(?: och kok)?|ettor?|ettan|en etta)\b|单间|开间|一室户/, (_, words, { how }) => how === "no" ? rooms(place.counts === "rooms" ? 2 : 1, undefined, words) : how === "drop" ? add({ do: "dropMust", key: "rooms" }) : rooms(undefined, place.counts === "rooms" ? 1 : 0, words));
  const most = "(at most|max(?:imum)?|up to|no more than|hogst|最多|不超过)?", exact = "(exactly|exactement|exactamente|just|only|precis|exakt|正好|刚好|就)?";
  const roomLike = "(bed ?rooms?|beds?\\b|br\\b|bdr?m?s?\\b|chambres?|sovrum|卧室?|间卧室?|个卧室)|(室(?:[一二两\\d]厅)?(?:[一二两\\d]卫)?|居室?|房(?!间|子|租|东|价)(?:[一二两\\d]厅)?(?:[一二两\\d]卫)?)|(rooms?|roomed|rum(?: och kok)?|rok\\b|r ?o ?k\\b|pieces?|huonet(?:ta)?|h ?(?:\\+ ?(?:kk|kt|k|s|avok|tupak)\\b ?)+" + (place.country === "FI" ? "|h\\b" : "") + "|个房间|间房间?|间屋子?)";
  take(`${most}\\s*${exact}\\s*(?:at least |minst |au moins |minimum |至少|最少)?(${small})\\s*(?:(?:rooms?|bed ?rooms?|rum|室|房|个房间|h\\b)?\\s*(?:~|to|or|a|eller|till|ou|tai|到|至|或者?)\\s*(${small})|([两三])(?=[室房居]))?\\s*(\\+|plus|or more)?\\s*(?:${roomLike})(?:\\s*(?:apartments?|flats?|lagenhet(?:er)?|的?房子|公寓))?(?:\\s*(or more|and up|\\+|以上|及以上|起))?(?:\\s*(at most|max(?:imum)?\\b|以内|以下)(?!\\s*[\\d$€£]))?`, (m, words, { how }) => {
    const low = numberOf(m[3]), high = m[4] ?? m[5] ? numberOf((m[4] ?? m[5])!) : undefined; if (low == null || low > 12) return false;
    if (how === "drop" && high == null) return add({ do: "dropMust", key: "rooms" }); // "two or three, both fine" still names two
    // 两室一厅 and "two bedrooms" leave the living room out. A bare 两室 can mean either, so it asks for the smaller home.
    // "2 pièces" and "2 rok" always count the living room, also where people count bedrooms.
    const count = m[7] || (m[8] && /厅/.test(m[8])) ? bedrooms : m[9] && place.counts === "bedrooms" && /^(?:piece|rum|r ?o ?k)/.test(m[9]) ? (n: number) => Math.max(0, n - 1) : (n: number) => n;
    if (how === "no") return high == null ? rooms(count(low) + 1, undefined, words) : false;
    shift = count(low) - low;
    if (m[1] || m[11]) rooms(undefined, count(high ?? low), words); else rooms(count(low), high != null && high > low ? count(high) : m[2] ? count(low) : undefined, words);
  });
  // "Two bedrooms, but no more than three": the second number is no budget.
  const from_ = asked()?.min;
  if (from_ != null) t = t.take(flat(`(?:no more than|not more than|at most|max(?:imum)?|不(?:要)?超过|最多)\\s*([1-9])(?=\\s*(?:$|[,.;!。,]))`), (m, ranges) => { const count = Number(m[1]) + shift; if (count >= from_) rooms(undefined, count, said(ranges)); else lost.push(ranges); });
  take(/\b(?:(tvaa?n?|tvaor|kaksiot?a?)|(trean?|treor|kolmiot?a?)|(fyran?|fyror|neliot?(?! m))|t([1-5])|f([1-5]))\b/, (m, words) => { const n = m[1] ? 2 : m[2] ? 3 : m[3] ? 4 : Number(m[4] ?? m[5]); rooms(place.counts === "rooms" ? n : Math.max(0, n - 1), undefined, words); });

  /* who */
  let adults: number | undefined, children = 0, whole: number | undefined;
  take(`(?:a )?family of (${small})|famille de (${small})|(?:一家|全家|我们)?(${small})口(?!子)(?:人|之家)?|(?:for |we are |there are |there will be |it s |its |vi ar |nous sommes |我们)?(?:the )?(${small}) (?:of us|people|persons?|adults|personer|personnes)|(?:我们|住)(${small})(?!\\s*个?(?:月|年|天|周|星期|礼拜|小时|分钟))个?人?(?:住)?|(?<![第])(${small})个人(?:住)?|(${small})人(?:住|合租)`, m => { whole = numberOf((m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5] ?? m[6] ?? m[7])!); });
  take(/\b(?:(?:me and |with |and )?my (?:girlfriend|boyfriend|wife|husband|partner|spouse|fiancee?|roommate|friend|sister|brother|mom|mum|dad)|(?:as )?a couple(?! of)|for two|with a (?:roommate|friend)|ett par|min (?:sambo|flickvan|pojkvan|fru|man)|ma (?:copine|femme)|mon (?:copain|mari)|en couple)\b|(?:我)?(?:和|跟|与)(?:我)?(?:的)?(?:女朋友|男朋友|女友|男友|老婆|老公|太太|先生|妻子|丈夫|对象|伴侣|另一半|室友|朋友|爱人|家人)|夫妻(?:俩|两)?|情侣|两口子|小两口|我们俩|我们两/, () => { adults = 2; });
  take(/\b(?:(?:i )?live alone|living alone|by myself|on my own|just (?:for )?me|only me|(?:for|just) one(?= *(?:$|[,.;]|person|adult))|alone|im single|ensam|bor sjalv|seule?)\b|一个人(?:住)?|就我自己|我自己(?:住)?|自己(?:一个人)?住|独居|单身|就我一个/, () => { adults ??= 1; });
  take(`(?:(?:have|with|and|har|avec|plus) )?(${small}|an?|en|ett|une?)\\s+(?:(?:small|young|little|teenage|sma) )?(kids?|child(?:ren)?|bab(?:y|ies)|toddlers?|sons?|daughters?|barn|enfants?)\\b|(?:有|带|养|和|跟)?(?:着)?(${small})个(?:小)?(?:孩子?|宝宝|娃|儿子|女儿)|(?:带|有|生了)(?:着|了)?个(?:小)?(?:孩子?|宝宝|娃)|(?:孩子|小孩)(${small})个`, (m, words) => { children += numberOf(m[1] ?? m[3] ?? m[4] ?? "one") ?? 1; aim("family", .8, words); });
  if (whole == null && children) whole = (adults ?? (/\bwe\b|\bour\b|我们/.test(t.text) ? 2 : 1)) + children; else whole ??= adults;
  if (whole && whole <= 12) add({ do: "people", count: whole });
  const belongs = new Set(now.belongsTo), join = (group: Access["only"][number], how: Manner) => how === "no" || how === "drop" ? belongs.delete(group) : belongs.add(group);
  for (const { group, re } of groups) take(re, (_, __, { how }) => { join(group, how); });
  take(/\b(?:im |i am |aged? |jag ar |jai )?(\d\d) ?(?:years? old|yo\b|ar gammal|ans|anos)\b|\b(?:im|i am) (\d\d)\b(?! ?(?:min|m2|k\b|kr))|(\d\d)岁|\bunder (?:26|30)\b(?= |$)(?! ?(?:min|m2|k\b|sq))/, m => { const age = Number(m[1] ?? m[2] ?? m[3] ?? 25); if (age <= 25) join("youth", "plain"); else if (age >= 65) join("seniors", "plain"); });
  if ([...belongs].sort().join() !== [...now.belongsTo].sort().join()) add({ do: "belongsTo", groups: [...belongs] });

  /* money */
  // What someone earns is not a wish. It is read first so that it cannot be mistaken for a budget. Where homes have income limits
  // it says which ones they may apply for. Elsewhere it is forgotten.
  if (t.text.search(income) >= 0) {
    let year: number | undefined; take(income, m => { year = incomeOf(m[0], place); });
    if (year && (place.id !== market.id || homes?.some(h => h.access.income?.length))) add({ do: "income", year }); else steps.push(forgetting[lang]);
  }
  const spent = about ? costOf(about, place, now.goTo).total : undefined, current = now.budget?.amount;
  const budget = (value: number, words: string) => add({ do: "budget", amount: Math.round(value), said: words });
  take(/\b(?:no (?:budget|price|money) limit|money (?:is no object|doesnt matter)|(?:forget|ignore|drop|remove) (?:the |my )?(?:budget|price|rent)|(?:any|whatever) (?:price|budget)|(?:the )?(?:budget|price|rent) (?:doesnt matter|is flexible|does not matter|is not important))\b|(?:不限|(?:不用|不要|不必|别|不)管|不考虑)(?:预算|价格|价钱|租金)|(?:预算|价格|价钱|租金)(?:不限|无所谓|不重要|不是问题|随意)|钱不是问题|(?:没有|没|不设)预算(?:限制|上限)?/, () => add({ do: "budget", amount: null, said: "" }));
  const money_ = `(?:(${unit})\\s*)?(${amount})${notMoney}\\s*(k\\b|tusen|thousand|t ?kr|tkr|laxar|mille\\b|million(?:s|er)?|millon(?:es)?|miljon(?:er)?|mn\\b|m\\b)?\\s*(?:of )?(${unit})?${per}`;
  const worth = (sign: string | undefined, raw: string, scale: string | undefined, heard: string, cued = false): number | undefined => {
    if (sign && !/^(?:元|块|蚊)/.test(sign) && !symbols.find(([re]) => re.test(sign))?.[1].includes(place.currency)) return undefined;
    let value = numberOf(raw); if (value == null || (scale === "m" && value >= 100)) return undefined; // "300 m" is a distance
    if (scale) value *= /^mil(?!le)|^mn|^m$/.test(scale) ? 1e6 : 1e3; else if (cued && value < 100) value *= 1e3;
    if (/week|wk|vecka|weekly|周/.test(heard)) value = value * 52 / 12; else if (/year|yr\b/.test(heard)) value /= 12;
    return value;
  };
  const step = (sign: 1 | -1) => (m: RegExpMatchArray, words: string) => {
    const by = worth(m[1] ?? m[4], m[2], m[3], m[0]), base = current ?? spent; if (by == null || !base) return false;
    budget(base + sign * by, words);
  };
  take(`(?:raise|increase|up|add|hoj) (?:it |my |the |budget |budgeten )*(?:by|with|another|med)?\\s*${money_}(?: more)?`, step(1));
  take(`(?:预算|再)?(?:可以)?(?:再)?(?:加|(?<!最|至|差不)多|涨|提高|增加|调高|多花|多付)(?!到|至)(?:个)?\\s*${money_}`, step(1));
  take(`${money_}\\s*(?:more|extra)\\b`, step(1));
  take(`(?:便宜|减|少|降)(?!到|至)(?:个)?\\s*${money_}`, step(-1));
  take(`(?:lower|decrease|reduce|cut) (?:it |my |the |budget )*by\\s*${money_}|${money_}\\s*(?:cheaper|less(?! than)|billigare)\\b`, (m, words) => step(-1)(m[2] ? m : Object.assign([...m], { 1: m[5], 2: m[6], 3: m[7], 4: m[8] }) as unknown as RegExpMatchArray, words));
  const cap = "(?:(?:my |our |the |a |min |mon )?(?:max(?:imum)? )?(?:budget(?:en)?|rent|hyra|loyer|price)|under|below|up to|at most|max(?:imum)?|less than|no more than|not (?:more than|over|above)|cheaper than|can (?:pay|spend|afford)|pay|spend|afford|raise(?: \\w+)* to|upp till|hogst|enintaan|korkeintaan|alle|budjetti|vuokra|moins de|jusqua|maximum|低于|最多|不超过|不高于|不要超过|不能超过|别超过|小于|控制在|月租金?|租金|房租|预算|价格|每?个?月|总价|房价|花|付)";
  take(`(?:(${cap})\\s*(?:(?:is|of|=|:|about|around|roughly|en|pa|ar|est|de|to|now|really|${cap}|是|在|为|大概|大约|差不多|约|到|改成|改到|改为|加到|提高到|调到|降到|只有|上限|最高)\\s*)*)?(?:(?:between|from|mellan|entre)\\s*)?(?:(?:${unit})?\\s*(?:${amount})\\s*(?:k\\b)?\\s*(?:${unit})?\\s*(?:~|to|and|och|a|et|到|至)\\s*)?${money_}(?!\\d)(?:\\s*(?:以内|以下|之内|内|左右|上下|封顶|max(?:imum)?|at most|tops|or less|all in|total))*`, (m, words, { how }) => {
    const cued = Boolean(m[1]), sign = m[2] ?? m[5], scale = m[4], raw = m[3], plainNumber = !cued && !sign && !scale && !/[万千百]/.test(raw);
    const head = t.text.slice(Math.max(0, m.index! - 14), m.index), tail = t.text.slice(m.index! + m[0].length, m.index! + m[0].length + 4);
    if (/(?:built|since|after|before|newer than|byggt|from)\s*$/.test(head) && /^(?:19|20)\d\d$/.test(raw) || /^\s*年/.test(tail)) { aim("condition", .7, words); return; }
    if (/(?:over|above|at least|more than|minst|plus de|高于|至少)\s*$/.test(head) && how !== "no") return false;
    const value = worth(sign, raw, scale, m[0], cued); if (value == null || (plainNumber && value < 400) || value < 50) return false;
    budget(value, words);
  });
  const less = (words: string) => {
    const base = spent != null ? Math.min(spent, current ?? Infinity) : current;
    if (base) budget(nice(base * .9), words); else aim("value", .8, words);
  };
  take(/\b(?:(?:a (?:bit|little) |much |something |anything |even )?(?:cheaper|less expensive|billigare|moins cher|halvempi)(?: (?:ones?|options?|please|than this(?: one)?))?|(?:thats |its |this (?:one )?is |way |much |still )?(?:too|so) (?:expensive|pricey|much(?: money)?)|(?:too )?expensive|for dyrt?|trop cher|cant afford (?:it|this|that)|over (?:my |our )?budget|(?:lower|reduce|decrease) (?:the |my )?(?:budget|price|rent))\b|(?:再|更|稍微)?便宜(?:一?点儿?|一?些)(?:的)?|更便宜(?:的)?|(?:这(?:个|套)?)?(?:还是)?(?:太|有点|有些)贵(?:了)?|贵了|超(?:出)?预算(?:了)?|(?:预算)?(?:降|低)一?点/, (_, words) => less(words));
  take(/\b(?:(?:i |we )?(?:can|could) (?:pay|spend|go|afford|stretch)(?: (?:a )?(?:bit|little))?(?: (?:more|higher|further|up))|(?:can |could )?stretch(?: it)?(?: a (?:bit|little))?|(?:raise|increase|up) (?:the |my |our )?budget(?: a (?:bit|little))?|spend (?:a (?:bit|little) )?more|hoj budgeten)\b|(?:把)?预算(?:可以)?(?:再)?(?:高|加|多|拉高|调高|提高|增加|放宽)(?:一?点|一?些)?|(?:拉高|调高|提高|增加|放宽)(?:一?点|一?些)?预算|(?:贵|多花)(?:一?点|一?些)(?:也|都)?(?:行|可以|没关系)|可以(?:再)?(?:多花|多付|贵|多|加|高)(?:一?点|一?些)/, (_, words) => { if (!now.budget) return false; budget(nice(now.budget.amount * 1.1), words); });

  /* this home, and more or less of what is already there */
  take(/\b(?:(?:something |homes? |more )?(?:like|similar to) (?:this|that)(?: one)?|similar(?: ones?| homes?)?)\b|(?:类似|差不多)(?:的|这样的)?|像这(?:套|个)(?:一样)?(?:的)?|跟这套差不多/, (_, words) => {
    if (!about) return false;
    if (about.rooms) rooms(about.rooms, undefined, words); if (about.size) add({ do: "must", must: { key: "size", min: Math.round(about.size * .85), said: words } });
    if (!current && spent) budget(nice(spent * 1.05), words);
  });
  take(/\b(?:(?:a (?:bit|little) |much |something )?(?:bigger|larger|roomier|storre|plus grande?)(?: (?:ones?|please|than this(?: one)?))?|too (?:small|tiny|cramped)|more space|for liten|trop petit)\b|(?:再|更)?大(?:一点|点|一些|些)(?:的)?|更大(?:的)?|太小(?:了)?/, (m, words, { how }) => {
    // "Not too small" asks for space as much as "too small" does.
    if (how === "drop" || how === "no") { if (/too|小|liten/.test(m[0])) aim("space", WEIGHT.plain, words); return; }
    const fresh = changes.some(c => c.do === "must" && c.must.key === "size"), old = fresh ? undefined : must("size"), base = fresh ? undefined : about?.size ? about.size * 1.15 : old?.key === "size" ? old.min * 1.2 : undefined;
    if (base) add({ do: "must", must: { key: "size", min: Math.round(base), said: words } }); else aim("space", .8, words);
  });
  take(/\b(?:(?:a (?:bit|little) )?smaller(?: is (?:ok|okay|fine))?(?: ones?)?|mindre|plus petite?)\b|小(?:一点|点|一些)(?:也|都)?(?:行|可以|没关系)?(?:的)?/, (_, words) => {
    const old = must("size"); if (old?.key === "size") add({ do: "must", must: { key: "size", min: Math.round(old.min * .8), said: words } }); else if (now.aims.some(a => a.id === "space")) add({ do: "dropAim", id: "space" });
  });
  const nouns: [RegExp, Must["key"] | AimId][] = [[/\brooms?\b|房间数/, "rooms"], [/\bsize\b|面积|坪数/, "size"], [/\b(?:area|location|neighbou?rhood)\b|地段|区域|位置/, "area"], [/\bfloor\b|楼层/, "floor"], [/\bcommute\b|\bdistance\b|通勤(?:时间)?|距离/, "commute"]];
  for (const [re, key] of nouns) { const text = t.text; for (const m of text.matchAll(flat(re))) if (manner(text, m.index!, m.index! + m[0].length).how === "drop") { t = t.cut(m.index!, m.index! + m[0].length); if (must(key as Must["key"])) add({ do: "dropMust", key: key as Must["key"] }); if (key === "commute" && now.aims.some(a => a.id === "commute")) add({ do: "dropAim", id: "commute" }); break; } }

  /* features */
  for (const { feature, re, want, aim: softly, keepNo } of features) take(re, (_, words, { how }) => {
    const old = must("feature", feature);
    if (how === "drop" || (how === "no" && !keepNo && want !== false)) {
      if (old) add({ do: "dropMust", key: "feature", feature }); if (softly && now.aims.some(a => a.id === softly && a.said)) add({ do: "dropAim", id: softly });
    } else if (how === "no") add({ do: "must", must: { key: "feature", feature, want: false, said: `no ${words}` } });
    else if (how === "soft") { if (!softly) return false; aim(softly, .4, words); }
    else { add({ do: "must", must: { key: "feature", feature, want: want ?? true, said: words } }); if (feature === "accessible") aim("ease", 1, words); }
  });

  /* aims: the narrow words of every row before the broad ones, and the vaguest rows last */
  const order: AimId[] = ["work", "storage", "ease", "view", "outdoors", "family", "pets", "daily", "light", "quiet", "soon", "condition", "commute", "space", "value"];
  for (const id of [...order, ...aimIds.filter(i => !order.includes(i))]) for (const cue of knowledge[id].cues) take(cue.re, (match, words, { how: heard }) => {
    const how = cue.complaint && fine.test(t.text.slice(match.index! + match[0].length)) ? "drop" : heard;
    const old = now.aims.find(a => a.id === id && a.said), comparative = /(?:er|re|are)$|一?点$|更/.test(match[0]) && Boolean(old);
    if (how === "drop" || (how === "no" && !cue.complaint)) {
      if (id === "pets" && how === "no") { add({ do: "must", must: { key: "feature", feature: "pets", want: false, said: `no ${words}` } }); return; }
      if (now.aims.some(a => a.id === id)) add({ do: "dropAim", id }); else if (how === "no") return false;
      if (id === "pets" && must("feature", "pets")) add({ do: "dropMust", key: "feature", feature: "pets" });
      return;
    }
    const manners = how === "no" ? "plain" : how, weight = comparative ? Math.min(1, old!.weight + .2) : WEIGHT[manners];
    const standIn = id === "light" && windows.test(match[0]), literal = standIn && (insisted(words) || (how === "plain" && /^\s*(?:no|nej|non|不|不是)\s*[,，]/.test(t.text) && old != null && windows.test(normalize(old.said))));
    aim(id, literal ? 1 : weight, words, literal ? "literal" : cue.mode);
    if (id === "pets") add({ do: "must", must: { key: "feature", feature: "pets", want: true, said: words } });
  });

  /* what is left */
  for (const words of rest(t.text, tongue)) {
    const typed = t.text.slice(words[0], words[1]), close = typed.length >= 6 && !/[\u4e00-\u9fff]/.test(typed) ? [...local.by].find(([name]) => name.length >= 6 && distance(name, typed) <= (typed.length >= 9 ? 2 : 1)) : undefined;
    if (close?.[1].area && !must("area")) { add({ do: "must", must: { key: "area", names: [close[1].name], said: said(t.ranges(...words)) } }); steps.push(readAs(typed, close[1].name, lang)); }
    else lost.push(t.ranges(...words));
  }
  const leftover = join_(lost.flat(), source);
  if (changes.length) steps.push(...new Set(changes.map(c => stepOf(c, place, now, lang)).filter(Boolean) as string[]));
  return { changes: tidy(changes), steps: steps.slice(0, 6), leftover, lang };
}

/** The last word on a budget or a must counts. Earlier ones in the same sentence would only flicker. */
function tidy(changes: Change[]) {
  const key = (c: Change) => c.do === "must" ? "must" + c.must.key + (c.must.key === "feature" ? c.must.feature : "") : c.do === "dropMust" ? "must" + c.key + (c.feature ?? "") : c.do === "aim" ? "aim" + c.aim.id : c.do === "dropAim" ? "aim" + c.id : c.do;
  return changes.filter((c, i) => !changes.slice(i + 1).some(later => key(later) === key(c)));
}

/* ---------------------------------------------------------------- what it did, step by step */

const looking: Say = { en: "Looking at today’s homes", "zh-Hans": "看看今天的数据怎么说", "zh-Hant": "看看今天的資料怎麼說", fr: "Je regarde les logements d’aujourd’hui", es: "Miro las viviendas de hoy" };
const leaving: Say = { en: "Leaving out who lives there", "zh-Hans": "不按谁住在那里来排序", "zh-Hant": "不按誰住在那裡來排序", fr: "Je laisse de côté qui y habite", es: "Dejo fuera quién vive allí" };
const forgetting: Say = { en: "Not keeping what you earn", "zh-Hans": "不保存你的收入", "zh-Hant": "不保存你的收入", fr: "Je ne garde pas vos revenus", es: "No guardo lo que ganas" };
const readAs = (typed: string, meant: string, lang: Lang) => ({ en: `Reading ${quoted(typed, lang)} as ${meant}`, "zh-Hans": `把${quoted(typed, lang)}当作 ${meant}`, "zh-Hant": `把${quoted(typed, lang)}當作 ${meant}`, fr: `${quoted(typed, lang)}\u00a0: je comprends ${meant}`, es: `Leo ${quoted(typed, lang)} como ${meant}` })[lang];
function stepOf(change: Change, market: Market, brief: Brief, lang: Lang): string | undefined {
  switch (change.do) {
    case "market": { const city = marketName(market, lang); return spaced({ en: `Moving to ${city}`, "zh-Hans": `换到${city}`, "zh-Hant": `換到${city}`, fr: `Je passe à ${city}`, es: `Paso a ${city}` }[lang]); }
    case "budget": { if (change.amount == null) return undefined; const amount = money(change.amount, market); return { en: `Putting ${amount} at the centre`, "zh-Hans": `以每月 ${amount} 为中心`, "zh-Hant": `以每月 ${amount} 為中心`, fr: `Je pars de ${amount}`, es: `Parto de ${amount}` }[lang]; }
    case "must": { const { must } = change, what = lang === "en" && must.key === "rooms" && must.min != null && must.max == null ? `${roomsLabel(must.min, market, lang)} or more` : mustLabel(must, market, lang), plainly = must.key === "area" ? what : lower(what); return { en: `Checking ${what}`, "zh-Hans": `筛选：${what}`, "zh-Hant": `篩選：${what}`, fr: `Je vérifie\u00a0: ${plainly}`, es: `Compruebo: ${plainly}` }[lang]; }
    case "aim": { const said = quoted(change.aim.said, lang), by = knowledge[change.aim.id].decides[lang]; return { en: `Reading ${said} as ${by}`, "zh-Hans": `把${said}换成能衡量的：${by}`, "zh-Hant": `把${said}換成能衡量的：${by}`, fr: `${said}\u00a0: je mesure ${by}`, es: `${said}: mido ${by}` }[lang]; }
    case "goTo": { if (!change.place) return undefined; const to = change.place.name; return { en: `Measuring trips to ${to}`, "zh-Hans": `计算到 ${to} 的时间`, "zh-Hant": `計算到 ${to} 的時間`, fr: `Je mesure les trajets jusqu’à ${to}`, es: `Mido los trayectos hasta ${to}` }[lang]; }
    case "dropAim": { const what = aimLabel({ id: change.id }, brief.goTo, lang); return { en: `Letting go of ${lower(what)}`, "zh-Hans": `不再考虑${what}`, "zh-Hant": `不再考慮${what}`, fr: `Je ne tiens plus compte de\u00a0: ${lower(what)}`, es: `Dejo de contar con: ${lower(what)}` }[lang]; }
    default: return undefined;
  }
}

/* ---------------------------------------------------------------- words that carry nothing */

const filler = new Set((
  "doesnt isnt arent wont fine a an the i id im ive we were wed weve my our us you your me he she they it its this that these those there theres here one ones some something anything everything any all is are am be been being was will would could should can cant do does dont did have has had get got give show find search look looking want wants wanted need needs like love prefer hope hoping try think guess mean means please thanks thank hi hello hey ok okay yes no nope not actually instead rather well so then now today just only also too as at in on of for from to with without by into within than and or but if because since while when where which who what how why "
  + "haluan etsin asunto asunnon ja kanssa jossa lahella noin kuukausi kuussa kk vuokralla on olla ei "
  + "home homes house houses flat flats apartment apartments place places property properties condo unit building housing room rooms live living move moving moved stay new nice good great best better perfect really very quite pretty bit little lot lots more less much many most least enough max maximum minimum min about around roughly approximately under over up down per month monthly year week rent budget price cost important matters matter possible ideally preferably maybe least option options thing things kind sort own other another make change changes keep add set go going let lets see still even back again forget never mind drop remove ignore skip near close area areas neighbourhood neighborhood location town size bedroom bedrooms quite somewhere already ideally else example essential crucial key priority needed necessary required must "
  + "jag vi vill ha en ett och med i pa till for som ar det den de inte utan nara hogst minst max lagenhet lagenheten lagenheter bostad bostader rum kvm soker letar efter behover onskar garna helst kr kronor manad manaden per om att har kan mig oss min mitt vara bra nagot tack hej hyra ligger omkring runt mycket valdigt "
  + "je j nous on un une le la les l d de du des et ou avec sans dans a au aux pour sur pas ne moins plus tres appartement logement maison cherche cherchons voudrais veux voulons besoin est sont mon ma mes notre par mois loyer euros environ maximum minimum bien svp merci bonjour proche pres si").split(" "));
const zhFiller = /没关系|适合|无所谓|坪数|面积|大厦|大楼|年轻|目前|我们|我|想要|想找|想租|想|需要|希望|要求|要|找|个|套|间|房子|房屋|公寓|住宅|住的|住在|住|房间|房|屋|一下|一些|一点|一|的话|的|地方|地|得|了|呢|吗|吧|啊|呀|哦|嘛|和|跟|与|及|还有|还|也|都|就|再|又|但是|但|不过|而且|而|或者|或|如果|因为|所以|在|到|离|从|有|是|能|可以|可|会|带|请|帮|给|推荐|看看|看|这个|这套|这|那个|那套|那|它|很|非常|特别|比较|更|最好|最|太|真的|真|比|每个月|每月|月|预算|租金|价格|大概|大约|左右|差不多|以内|以下|以上|至少|最多|不要|不用|不需要|不想|不是|不|没有|没|别|算了|谢谢|你好|您|你|其实|换成|改成|换|改|变成|之后|然后|现在|一定|必须|尽量|重要|好一?点|好|点|些|行|来|去|去掉|取消|忘了|忘掉|那种|上|下|里|内|外|多|少|够|能够|佳|有没有|请问|拜托|麻烦|帮忙|哪些|任何|当然|大家|整个|户型|格局|条件|方便|附近|旁边|近|周围|时候|觉得|感觉|喜欢|优先|其他|别的|条件|家|并且|同时|另外|主要|对|哪|什么|怎么|呗|儿|无所谓|没关系/g;
/** Things people ask for that nobody measures here. They are named even though they are made of small words. */
const unmeasured = /厨房|浴室|浴缸|卫生间|洗手间|客厅|天花板|层高|挑高/g;
/** Runs of words that no pattern took and that are not small talk, as positions in the text. */
function rest(text: string, tongue: Tongue): Range[] {
  const runs: Range[] = [];
  for (const m of text.matchAll(/[\u4e00-\u9fff]+/g)) {
    const left = m[0].replace(unmeasured, (word, at: number) => { runs.push([m.index! + at, m.index! + at + word.length]); return " ".repeat(word.length); }).replace(zhFiller, x => " ".repeat(x.length));
    for (const piece of left.matchAll(/\S+/g)) if (piece[0].length > 1) runs.push([m.index! + piece.index!, m.index! + piece.index! + piece[0].length]);
  }
  for (const m of text.matchAll(/[a-z0-9][a-z0-9.]*/g)) if (!filler.has(m[0]) && !carriesNothing(m[0], tongue) && !/^[a-z\d.]$/.test(m[0])) runs.push([m.index!, m.index! + m[0].length]);
  return runs.sort((a, b) => a[0] - b[0]);
}
function join_(ranges: Range[], source: string) {
  const merged: Range[] = [];
  for (const [a, b] of [...ranges].sort((x, y) => x[0] - y[0])) { const last = merged[merged.length - 1]; if (last && /^\s*$/.test(source.slice(last[1], a))) last[1] = Math.max(last[1], b); else merged.push([a, b]); }
  return [...new Set(merged.map(([a, b]) => source.slice(a, b).trim()).filter(Boolean))];
}
