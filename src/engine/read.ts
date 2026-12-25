/**
 * Reads a sentence into changes, without a model, in English, Chinese, French and Spanish, and Swedish for the basics.
 * French and Spanish are turned into the English of these patterns first (see language.ts), Traditional into Simplified.
 * Every pattern takes its words out of the sentence, so whatever is left at the end was not understood and says so.
 */
import { normalize, Traced, type Range } from "../catalog/trace";
import type { Lang, Say } from "../i18n";
import { hasChinese } from "../i18n/chinese";
import { and, lower, quoted, spaced } from "../i18n/say";
import { insisted, windows } from "./advise";
import { apply } from "./brief";
import { costOf, factsOf, mustLabel, search } from "./decide";
import { factAsked } from "./facts";
import { income, incomeAfter, incomeOf, incomeYearly, statesIncome, unfair } from "./fair";
import { aimIds, aimLabel, knowledge, metresBetween } from "./knowledge";
import { carriesNothing, english, fold, languageOf, plain, understood, type Tongue } from "./language";
import { marketName, namesOf } from "./names";
import { mentioned } from "./mentioned";
import { amount, numberOf, small } from "./numbers";
import type { Access, Aim, AimId, Brief, Change, Feature, Home, Market, Must, Place } from "./types";
import { money, roomsLabel } from "./words";

/** `homes` is optional and lets the reader know every neighbourhood that has homes today. `lang` is the language of the page. `last` is what the person said before this, because "no, 5200" corrects that. */
export interface Context { brief: Brief; market: Market; markets: Market[]; about?: Home; homes?: Home[]; lang?: Lang; last?: string }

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

/** `home` is the name that homes there carry. "Vantaa" is a city with many homes and also another word for the station Tikkurila. */
interface Mention { name: string; place?: Place; area: boolean; home?: string }
/** `long` finds the names with the city in them, "Uppsala University". */
interface Places { re: RegExp; long?: RegExp; /** The addresses of the homes. */ titles?: RegExp; by: Map<string, Mention> }
/** By market and then by its homes, because one sentence asks for the names with and without them. */
const placeCache = new WeakMap<Market, WeakMap<object, Places>>();
/** Ordinary words that are also the name of some neighbourhood. */
const ordinary = new Set("centrum,center,centre,central,centro,city,park,parc,parque,station,gare,university,campus,downtown,garden,lake,hill,school,city centre,city center,town centre,innerstan,keskusta".split(","));
function placesOf(market: Market, homes?: Home[]): Places {
  const kept = placeCache.get(market) ?? new WeakMap<object, Places>(), ready = kept.get(homes ?? market); if (ready) return ready;
  const by = new Map<string, Mention>(), add = (key: string, mention: Mention) => { const k = plain(key).trim(); if (k.length > (/[\u4e00-\u9fff]/.test(k) ? 1 : 2) && !ordinary.has(k)) { const old = by.get(k); by.set(k, old ? { ...old, place: old.place ?? mention.place, area: old.area || mention.area, home: old.home ?? mention.home } : mention); } };
  for (const place of market.places) for (const name of [place.name, ...place.also ?? []]) add(name, { name: place.name, place, area: place.kind === "area" });
  for (const name of [market.centre.name]) add(name, { name, place: { name, at: market.centre.at, kind: "station" }, area: false });
  if (homes) for (const [names, key] of [[new Set(homes.map(h => h.area)), "area"], [new Set(homes.map(h => h.city)), "city"]] as const) for (const name of names) if (name && !(key === "city" && normalize(name) === normalize(market.name))) add(name, { name, area: true, home: name });
  // "Stockholm University" is "l'université de Stockholm" and "la Universidad de Estocolmo" too.
  for (const place of market.places) {
    const named = /^(?:University of (.+)|(.+) University)$/.exec(place.name); if (!named) continue;
    const own = plain(named[1] ?? named[2]), city = namesOf(market);
    for (const name of city.includes(own) ? city : [own]) for (const key of hasChinese(name) ? [name + "大学"] : [`university of ${name}`, `${name} university`, `universite de ${name}`, `universite d ${name}`, `universidad de ${name}`]) add(key, { name: place.name, place, area: false });
  }
  const names = [...by.keys()].sort((a, b) => b.length - a.length), city = new RegExp(cityPattern(market)), long = names.filter(name => city.test(name) && name.replace(city, "").trim().length > (hasChinese(name) ? 1 : 2));
  // "3057 Sedgwick Avenue Apartments" is "3057 Sedgwick Avenue" too, but "Fraser Townhomes" without its second word is the area.
  const titles = [...new Set((homes ?? []).flatMap(h => { const full = plain(h.title ?? "").replace(/\s+/g, " ").trim(), short = full.replace(/ (?:apartments|townhomes|residences)$/, ""); return [full, short].filter(name => name.length > 4 && !by.has(name) && !ordinary.has(name)); }))].sort((a, b) => b.length - a.length);
  const places: Places = { by, ...(titles.length ? { titles: new RegExp(`(?<!\\w)(?:${titles.map(esc).join("|")})(?!\\w)`, "g") } : {}), re: names.length ? new RegExp(names.map(word).join("|"), "g") : /(?!)/g, ...(long.length ? { long: new RegExp(long.map(word).join("|"), "g") } : {}) };
  placeCache.set(market, kept.set(homes ?? market, places));
  return places;
}
/** Short names that are also a word somewhere, "LES" in "les fenêtres" or "SU" in "su barrio". They count only in capitals. */
const shouted = new Set("les,su,gu,got,fit,hus,hel,des,una,ses,mon,sin,arn,lic".split(","));
/** One private-use letter stands for each place in the sentence, so later patterns can say "a place here". */
const FIRST = 0xe100, P = "[\\ue100-\\ue1ff]", OWN = "\ue0ff", STREET = "\ue0fe";
/** What follows the name of a place when it is the beginning of an address. Words with another meaning need the number. */
const streetTail = " (?:[a-z]+ )?(?:(?:torg|vag(?:en)?|gata|gatan|alle(?:n|vag)?|grand|backe|stig(?:en)?|gard(?:e|svag)?|terrass(?:en)?|street|road|rd|avenue|ave|boulevard|blvd|lane|parkway|katu|kuja|polku)\\b(?: \\d+ ?[a-z]?\\b)?|(?:plan|st|drive|way|place|square|court|tie) \\d+ ?[a-z]?\\b)", streetNext = new RegExp(`^${streetTail}`);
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

const small_ = "(?:(?:the|a|an|any|my|to|it|be|being|about|so|too|very|really|that|this|on|in|of|live|living|en|ett|det|le|la|les|un|une|de|du|se|is|are|for|with|have|having|somewhere|something|要|有|太|很|住|在|是|那个|这个|带|什么)\\s*)*$";
const before = {
  drop: new RegExp(`(?:\\b(?:forget|never ?mind|skip|drop|remove|ignore|(?:do ?nt|dont|do not|doesnt|does not|not|no longer|never) (?:really |even |actually )?(?:need|care(?: about| for)?|mind|have to(?: have| be)?)|no need(?: for| to be| to have)?|doesnt matter if|glom|strunta i|behover inte|pas besoin|oubliez?)|不再(?:需要|要)?|不需要|不用|不必|不一定(?:要|得|需要)?|不在乎|不关心|不在意|不介意|不考虑|无所谓|忘掉|忘了|去掉|拿掉|取消|删掉|删除|别管|不管)\\s*${small_}`),
  no: new RegExp(`(?:\\b(?:no|not|without|avoid|non|never|dont want|do not want|dont like|except for|inte|ingen|inget|inga|utan|vill inte ha|pas|sans|except)|不想要|不要|不想|(?<![特区分差类级个])别|(?<!不能|不可以)没有?|不是|避免|不带|非(?!常|要|得|洲)|(?:不(?:能|可以?|许|准|让)|禁止)(?:养|有)?|不养|不)\\s*${small_}`),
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

/* ---------------------------------------------------------------- places to leave out */

/** The small words that may stand between a "no" and the place it is about: "do not want to live in", "不想住在". Any other word breaks it, so "not only in Kista" and "no lift in Kista" say nothing against Kista. */
const toPlace = "(?:(?:want|wants|like|love|wish|care for|to|live|living|stay|staying|move|moving|be|being|end up|go|going|look(?:ing)?|search(?:ing)?|consider(?:ing)?|interested|show|give|recommend|suggest|me|us|see|find|get|any|more|homes?|flats?|apartments?|places?|houses?|listings?|something|anything|somewhere|anywhere|there|the|an?|area|areas|neighbou?rhoods?|city|of|in|at|on|into|around|near|close|next|by|or|it|from|really|bo|flytta|i|pa|till|nara|omradet|visa|mig|nagot) +)*";
const toPlaceZh = "(?:要|想|再|会|住|在|到|去|搬|选|看|给|我们?|推荐|显示|找|租|有|是|那个|这个|任何|的|房子|位于|待|回|考虑|包括|包含|靠近|挨着|临近)*";
const refusing = new RegExp(`(?:\\b(?:no|not|nor|neither|never|no longer|nothing|none|nowhere|(?:do|does|did|ca|could|wo|would|should|is|are|must)nt|cannot|without|avoid(?:ing)?|exclud(?:e|ing)|except(?:ing)?(?: for)?|outside|other than|apart from|anything but|leav(?:e|ing) out|rul(?:e|ing) out|(?<!\\b(?:not?|nt|isnt|arent|never|that|so|too)\\b.{0,12})(?:far(?: away)?|away) from|stay(?:ing)? away from|hate|dislike|cant stand|inte|ej|aldrig|undvik(?:er|a)?|utom|forutom|slipp(?:a|er)?) +${toPlace}|(?:不(?:太)?(?:想要|想|要|喜欢|愿意?|打算|考虑|希望|能|可以|会|去|住|选|看|在|是|包括|含|包含)?|没兴趣|(?<![特区分差类级个])别|避开|避免|排除|除(?:了|去|开|掉)?|远离|讨厌|拒绝|剔除) *${toPlaceZh})$`);
/** "Skip Kista" takes back a wish for it. Without such a wish it can only mean to leave it out. */
const skipping = /\b(?:skip|drop|remove|ignore|forget)(?: about)? +(?:the )?$|(?:去掉|拿掉|删掉|删除)$/;
const refusedAfter = new RegExp("^ *(?:"
  + "(?:(?:is|are|would be|was) +(?:(?:definitely|totally|absolutely|really|just|simply|both|all) +)*(?:out(?: of the question)?\\b|excluded\\b|a no\\b|no\\b|ruled out\\b|off the table\\b|not (?:an option|for (?:me|us)|ok|okay|possible|acceptable|happening)\\b|unacceptable\\b)|(?:is|are)nt (?:an option|for (?:me|us)|ok|okay|possible|acceptable)\\b|excluded\\b|,? *not? (?:an option|way|thanks)\\b|,? *(?:it )?(?:is )?no(?= *(?:$|[,.;!]))|,? *(?:i|we) (?:dont|do not) (?:want|like)(?= *(?:$|[,.;!]|and\\b|but\\b)))"
  + "|(?:区|那边|那里|这边|一带|附近)?(?:的)?(?:房子|地方)?[,，]? *(?:我们?|就|也|都|还是|真的|绝对|坚决)*(?:不(?:要(?!紧)|用考虑|行|考虑|去|想(?:去|住|要|看|考虑)?|喜欢|住|选)|除外|以外|之外|免谈|排除)(?:了|啦)?(?:去|住)?(?= *(?:$|[,，。.;；!！?？、和]|因为|但|而|也)))");
/** "Give up on Kista" and "it does not have to be Kista" lift a limit. That is no refusal, so without a limit they change nothing. */
const givingUp = new RegExp("(?:\\b(?:giv(?:e|ing) up(?: on)?|let(?:ting)? go of|never ?mind|forget(?: about)?(?: the)?|(?:doesnt|does not|dont|do not|no longer) (?:really )?(?:have|has|need|needs) to(?: be| stay| live)*|need(?:nt| not)(?: to)?(?: be)?|(?:not|no) (?:necessarily|forcement|necessairement|obligatoirement|necesariamente|obligatoriamente)(?: be)?|(?:not|no|dont|do not|without)(?: \\w+)? (?:limit|restrict)\\w*(?: \\w+)? (?:to|at|on)|(?:no must|must no) be|no tiene why be|no need for(?: that)?(?: (?:is|be))?|renonc\\w+(?: at| to)?|renunci\\w+(?: at| to)?|tant pis(?: for)?) +(?:(?:in|at|the|be|just|only) +)*"
  + "|(?:放开|放弃|放宽|不强求|(?:不要?|别)(?:只|再|非得?)?(?:限定|局限|限制|拘泥|执着|坚持|限)(?:于|在)?|不一定(?:非)?(?:得|要|是|需要)?(?:住)?(?:在|是)?|不(?:用|必|需要?)(?:非得|非要|一定|局限于?|限定)?(?:住)?(?:在|是)?|没有?必要(?:非)?(?:住)?在|忘(?:了|掉)))$");
const givenUp = /^ *(?:(?:is|was) (?:not|no) (?:a |an )?(?:must|requirement|mandatory|essential|necessary|required|important)\b|isnt (?:a |an )?(?:must|requirement|mandatory|essential|necessary|required|important)\b|,? *(?:never ?mind|tant pis)\b|(?:就|也)?(?:算了|放弃(?:吧|了)?|不强求|可以放(?:开|弃|宽))|(?:以外|之外|外)(?:的)?(?:地方|区域?)?也(?:可以|行|好|考虑|看))/;
/** "I will not give up Kista" holds on to it. */
const holding = /(?:\b(?:not|no|never|cannot|(?:do|does|wo|ca|would|could|did)nt)(?: \w+){0,3}|不(?:想|愿意?|会|能|要|肯|打算)?|别|舍不得) *$/;
/** "Rule out Kista" becomes the same English in French and Spanish, and does refuse it. */
const ruledOut = /\b(?:descart|quit|elimin|borr|sac|enlev|retir|supprim|annul)\w*|\bne (?:veux|veut|voulons) plus\b|\bya no\b/;
/** What joins two places that one "no" is about, and what a "no" cannot cross. */
const joined = /^ *(?:区|那边|附近)?(?:(?:, *)?(?:or|and|nor|neither|och|eller|et|y|ou|ni|no|和|或者?|跟|与|及|以及|还有|、|\/|&|\+) *)(?:也 *)?(?:(?:in|at|i|the|near|around|在|住) *)*$/, listed = /^ *, *$/;
/** "Anywhere but Kista": this "but" does not start another clause. */
const anywhereBut = /\b(?:any ?where|every ?where|any ?place|any (?:area|neighbou?rhood|district|part|place)|all (?:areas|places|over)|all|everything|anything)(?: else)? +(?:but|except(?: for)?)\b/g;

/* ---------------------------------------------------------------- places that only come up */

/** People somebody talks about. These patterns meet a sentence before French and Spanish are turned into English. */
const folk = "(?:friends?|famil(?:y|ies)|parents|mother|father|mom|mum|dad|sisters?|brothers?|grand(?:parents|mother|father|ma|pa)|in laws|colleagues?|relatives?|girlfriend|boyfriend|partner|husband|wife|kids|children|daughters?|sons?|amie?s?|copains?|copines?|compagne|compagnon|famille|mere|pere|s(?:oe|œ)urs?|freres?|collegues?|mari|femme|enfants?|filles?|fils|amig[oa]s?|familia|padres?|madre|herman[oa]s?|abuel[oa]s?|companer[oa]s?|novi[oa]|pareja|marido|mujer|hij[oa]s?|ex(?:marido|mujer|novi[oa])?|vanner|kompis(?:ar)?|foraldrar|mamma|pappa|syster|bror)";
const folkZh = "(?:朋友|同学|家里?人|父母|爸妈|爸爸|妈妈|姐姐|妹妹|哥哥|弟弟|姊姊|姐妹|姊妹|兄弟|女儿|儿子|孩子|男友|女友|同事|亲戚|前任|前夫|前妻|公婆|岳父母|外婆|外公|奶奶|爷爷|阿姨|叔叔|舅舅|老公|老婆|先生|太太|闺蜜|[她他])(?:们)?";
const still = "(?:(?:all|both|also|now|currently|still|already|just|mostly|who|that|tous|toutes|aussi|actuellement|encore|maintenant|qui|tod[oa]s|tambien|ahora|todavia|que|nu|ocksa|alla) )*", inside = "(?:in|at|near|on|around|a|au|en|dans|sur|pres de|cerca de|por|i|pa|vid) (?:(?:the|le|la|l|el) )?", stillZh = "(?:现在|目前|如今|也|都|就|还|一直|全|大多|大部分|已经|是)*";
/** "My friends live in Kista", up to the place. Only a wish to live in a place is a condition. */
const others = new RegExp(`\\b(?:${folk} ${still}(?:lives?|living|are living|is living|is|are|habite(?:nt)?|vit|vivent|loge(?:nt)?|sont|est|viven?|estan?|bor)|(?:she|he|they|elles?|ils?|ell[oa]s?|el|hon|han) ${still}(?:lives?|habite(?:nt)?|vit|vivent|loge(?:nt)?|viven?|bor)|(?:have|has|got|ai|(?:on|il|elle) a|avons|tengo|tenemos|tiene|har) (?:\\w+ ){0,2}${folk}) ${inside}$|(?<!(?:和|跟|与|同|带着?)(?:我|的|几个|一个|一些|男|女)*)${folkZh}${stillZh}(?:住在?|在|搬到了?|搬去了?) *$`);
/** The same for the home they have now. */
const atHome = new RegExp(`(?<!\\b(?:should|could|can|would|will|might|if|where|that|so|si|ou|donde|cuando) )\\b(?:(?:i|we|je|j|nous|on|jag|vi) ${still}(?:live|lived|used to live|(?:am|are) (?:living|staying)|rent|habite|habitons|habitais|vis|vit|vivons|loge(?:ons)?|bor)|(?:im|were) ${still}(?:living|staying)|vivo|vivimos|vivia|viviamos) ${still}(?:(?:in|dans|en|i) (?:an?|une?|the|our|notre|nuestro|ett|en) (?:\\w+ ){0,3}(?:studio|flat|apartment|house|room|home|place|appart\\w*|maison|logement|estudio|piso|casa|apartamento|lagenhet) )?${inside}$|(?<![想要会能让])我们?家${stillZh}在 *$|(?:(?<![想要会能让])(?:我们?|咱们?)|(?=现在|目前|如今))${stillZh}(?:住|租)(?:在|的是)? *$`);
/** "The school of my daughter is in": the school, and not the daughter. */
const theirDay = /\b(?:schools?|ecoles?|maternelle|colleges?|lycees?|creches?|garderies?|cours|bureau|travail|colegios?|escuelas?|instituto|guarderias?|clases?|oficina|trabajo) (?:de|du|des|del|of)\b[^,;.]{0,24}$/;
/** "I grew up in Kista", "we come from Kista" and "cheaper than Kista". */
const atOnce = new RegExp(`\\b(?:grew up|(?:was|were) born|ai grandi|(?:suis|est) nee?|creci|naci|nacio) ${inside}$|\\b(?:am|are|is|im|were|come|comes|came|moved|moving) from (?:the )?$|\\b(?:viens|venons|vient) d[eu]? ?(?:la |l )?$|\\b(?:vengo|venimos|soy|somos) de(?:l| la)? ?$|来自 *$|\\b(?!(?:rather|other)\\b)(?:\\w+er|more|less|plus|moins|mas|menos)\\b[^,;.!?]{0,20} (?:than|que) (?:(?:in|at|a|en) )?(?:the )?$|比 *$`), atOnceZh = /^ *(?:长大|出生)/;
const staying = /\b(?:stay|remain|rester|quedar(?:me|nos)|stanna)\b|留在|继续住|不想(?:离开|搬走)/;
const nearThem = new RegExp(`\\b(?:near|close|closer|next)(?: to)? (?:them|her|him|(?:my|our) ${folk})\\b|\\b(?:visit|see|meet|help)(?:ing)? (?:(?:up )?with )?(?:them|her|him)\\b|\\b(?:pres|proche) d(?:e|es)? ?(?:eux|elles?|lui|(?:mes|ma|mon) ${folk})\\b|\\bl(?:es?|a) (?:vois|voir|visite|voyons)\\b|\\bcerca de (?:ell[oa]s?|el|(?:mis?|nuestr[oa]s?) ${folk})\\b|\\bl[oae]s? (?:veo|vemos|visito|visitamos)\\b|\\bverl[oa]s?\\b|(?:离|靠近|挨着|跟|和)${folkZh}.{0,6}(?:近|不远)|(?:常|每周|每天|每个?(?:星期|礼拜|周末|月)|周末).{0,8}(?:去|见|聚|看|找)|(?:见|看望|照顾)[她他]们?|\\bwhere (?:my|our) ${folk}\\b`);
/** "We meet friends in", "I play football in": somewhere they go, up to the place. */
const active = new RegExp(`\\b(?:(?:i|we|he|she|they|and|(?:my|our) \\w+) (?:(?:often|always|usually|sometimes|also|regularly|both) )*(?:goe?s?|meets?|visits?|plays?|trains?|teach(?:es)?|volunteer)|(?:je|j|nous|on|il|elle|ils|elles|et) (?:(?:me|m|nous|se|s|y|les?|la) )*(?:(?:vais|va|allons|vont)(?= (?:a|au|en|chez) )|vois|voit|voyons|retrouv(?:e|ons)|jou(?:e|ons)|rencontre|visit(?:e|ons)|entraine)|(?:voy|va|vamos|van)(?= (?:al?|en) (?!\\w+[aei]r(?:me|nos|se)?\\b))|qued(?:o|amos)|jueg[oa]|jugamos|visit(?:o|amos)|veo|vemos|entren[oa]) (?:(?!(?:live|living|move|rent|buy|look|looking|homes?|flats?|apartments?|house|habiter|vivre|louer|acheter|demenager|emmenager|installer|logements?|appart\\w*|maison|vivir|mudar\\w*|alquilar|comprar|pisos?|casa|studios?|estudio|landlord|agent|broker|viewings?|proprietaire|casero)\\b)\\w+ ){0,5}(?:in|at|to|a|au|en|dans|chez) (?:(?:the|la|le|l|el) )?$|(?:经常|常常?|每天|每周|每个?(?:星期|礼拜|周末|月)|周末|总是|老是)[^,，。]{0,6}(?:去|到|在) *$`);
const activeZh = /^ *(?:附近|那边)?(?:见(?!过)|聚|健身|开会|打球|踢球|跑步|运动|锻炼|上课|吃饭)/, dailyZh = /^ *(?:附近|那边)?(?:的?[^,，。!！?？]{0,6}(?:上班|工作|上学|读|念|学习|实习|上课)|(?:找(?!我)|租|买|选|挑|看))/;
/** What somebody says about today, once French and Spanish are English. */
const today = "(?:(?:right |just )?now|currently|today|at (?:the|this) moment|these days|aujourd hui|actuellement|maintenant|in (?:it|is|this) momento?|ahora(?: mismo)?|actualmente|hoy|(?:just )?nu)", todayZh = "(?:现在|目前|如今|当前)";
const some = "(?:one|two|three|four|five|[1-9])", dwelling = `(?:(?:only|just) )?(?:an? )?(?:(?:tiny|little|small|cramped|dark|petite?|pequen[oa]) )*(?:studio|bedsit|${some} ?(?:bed ?rooms?|rooms?|pieces?)|(?:flat|apartment|house|place) (?:of|with) ${some} (?:bed ?rooms?|rooms?|pieces?))`, dwellingZh = "(?:一?[个间套])?(?:大?单间|开间|studio|[一二两三四1-5](?:居室?|室(?:[一二两]厅)?|房(?!子|间)|个房间|间房间?|间屋子?|间卧室|个卧室))";
const paying = "(?:pay|(?:am |are )?paying|paie|paye|payons|betalar)";
/** "We now have two rooms" and "I pay 9000 now for a studio": the home they have. */
const haveNow = `\\b(?:${today},? (?:i|we) have|(?:i|we) (?:${today} have|have ${today})) ${dwelling}\\b|\\b(?:i|we) have ${dwelling},? ${today}\\b|(?<=\\b(?:${today},? (?:(?:i|we) )?(?:${paying}|pago|pagamos) (?:[^,;.!?]|[.,](?=\\d)){0,20}|(?:(?:i|we) ${paying}|pago|pagamos) (?:[^,;.!?]|[.,](?=\\d)){0,20}${today} ))for ${dwelling}\\b|(?:我们?|家里?)${todayZh}(?:只|就)?有${dwellingZh}|${todayZh}(?:(?:我们?|家里?)(?:只|就)?有|只有|(?:的?(?:房子|家))?是)${dwellingZh}|${todayZh}有${dwellingZh}(?=[,，。 ]*(?:太|有点|不够|住不下|挤))`;
/** An office that is somewhere, and not at home. */
const officeAt = "\\b(?:(?:my|our|his|her|their|the|\\w+s) )?office is(?: (?:located|situated|based))?(?= (?:in|at|near|on|by|close|far|outside|around|\\d))(?! (?:in|at|on|near|by) (?:(?:the|my|our|an?) )?(?:home|house|flat|apartment|studio|bed ?room|living|kitchen|basement|cellar|attic|garage|hallway|corner|dining|same)\\b)", inTown = "(?:(?:city )?cent(?:er|re)|city|down ?town|centrum|middle|suburbs?|metro)";
const apart_ = ",;.!?，。！？；、", part_ = `[^${apart_}]*`;
/** "How far is Kista from KTH?" and "is it cheaper in Kista than in Solna?" ask about the map. How long a queue or a contract is, is another matter. */
const way = `\\bhow (?:far|long|many (?:minutes|stops|stations))\\b|\\b(?:combien de (?:temps|minutes|stations|km|kilometres)|quelle distance)\\b|\\b(?:cuanto (?:tiempo|se tarda|tardo|tarda|hay)|cuantos (?:minutos|kilometros)|que distancia)\\b|多久|多远|多长时间|几分钟|几站|(?:远|近)(?:吗|不远|不近)|\\b(?:is|est|esta|queda) (?:it|this|that|this one|ce|eso|esto|${P})(?: est)? (?:\\w+ ){0,2}(?:far|close|near|loin|pres|proche|lejos|cerca)\\b|(?:${P}|\\bc) (?:is|est|esta|queda) (?:\\w+ ){0,2}(?:far|loin|lejos)\\b|\\b(?:is|are|est|es|esta)\\b(?=${part_}${P}${part_}${P})${part_}\\b(?:than|que)\\b|${P} *比 *${P}`;
const asksWay = new RegExp(way), wayAsked = new RegExp(`(?<=^|[${apart_}])(?!${part_}(?:queue|wait|lease|contract|attente|bail|espera|cola|contrato|stay|rester|quedar|排|等|租|住|合同))(?= *${P} *,|${part_}${P})(?: *${P} *, *)?${part_}(?:${way})${part_}`, "g");
/** The end of the way, "how long to KTH?", is somewhere they go. */
const wayTo = new RegExp(`(?:\\b(?:to|till|a|au|hasta)|到|去|离|距离?) *(?:(?:the|la|le|l) )?${P}|\\b(?:far(?: away)?|close|near|loin|lejos|pres|proche|cerca) (?:(?:from|to|of|de|d|du|des|a) )?(?:(?:the|la|le|l) )?${P}`);
/** "Is Brooklyn cheaper?" and "are homes in Kista quieter?" ask about a place, and nobody wants to live only there for it. "Do you have something cheaper in Kista?" does. */
const run_ = `(?:[^${apart_}]|(?<=${P} *)[,，、] *(?=(?:(?:and|et|y) )?(?:(?:the|le|la|el) )?${P}))*`, seeking = "(?:which|quel(?:le)?s?|cual(?:es)?|find|show|looking|get|have|give|possible|available|any|anything|something|trouv\\w*|avez|auriez|quelque chose|encontr\\w*|hay|algo|tienes|teneis)";
const like = "(?:(?!(?:under|over|after|never|either|other|rather|ever|number|water|winter|summer|river|her)\\b)\\w+er|cheap|expensive|pricey|quiet|calm|noisy|loud|nice|good|worse|affordable|central|lively|green|pretty|close|near|far|boring|popular|(?:plus|moins|mas|menos|tres|trop|muy) \\w+|cheres?|calmes?|tranquil\\w*|bruyant\\w*|proche|sympa|bien|mieux|barat[oa]s?|car[oa]s?|ruidos[oa]s?|cerca|lejos|mejor|centric[oa])", likeZh = "(?:便宜|贵|安静|吵|近|远|方便|舒服|热闹|好|大|小|新)";
const placeAsked = new RegExp(`(?<=^[\\s¿¡]*|[${apart_}][\\s¿¡]*)(?:(?:and|but|so|y|et|pero|mais|also|then) )*(?!${run_}\\b${seeking}\\b)(?:`
  + `(?:is|are|isnt|arent|would|(?:est(?! ce que)|sont|serait|es|son|seria)(?=[^.!?]*\\?)) (?!there\\b|you\\b|i\\b|we\\b)(?=${run_}${P})${run_}\\b${like}\\b${run_}`
  + `|${run_}${P}${run_}(?<!\\b(?:that|which|who|qui|que) )\\b(?:is|are|est|sont|es|son|esta|estan)(?: \\w+){0,3}? ${like}\\b${run_}(?=[^.!?]*\\?)`
  + `|(?!${run_}(?:有|找|给我|想|推荐|看看|以内|哪))${run_}${P} *(?:那边|那儿|那里|这边|附近|一带)?(?:的?(?:房子|房租|租金|价格))?(?:真的|是不是|会不会|是否|到底|其实|都|也|比较|更|会|很|算|挺)*${likeZh}(?:一?点|一?些)?(?:的)?(?:吗|嘛|么|呢|(?= *[?？])|(?<=(?:是不是|会不会|是否)[^${apart_}]{0,8})))`, "g"), asksPlace = new RegExp(placeAsked.source);
const showMe = /\b(?:show|give|find|pick|recommend|suggest|montre\w*|propose\w*|trouve\w*|ensena\w*|ensename|muestra\w*|dame|recomiend\w*)\b|\bwhich (?:one|homes?|flats?)\b|给我看|看看|有哪|哪一?[间套]|推荐/;
/** "You said Brooklyn was cheaper" repeats, up to where they go on: "so show me Queens". */
const youSaid = new RegExp(`(?<=^[\\s¿¡]*|[${apart_}] *)(?:(?:but|so|and|wait|well|ok|hey|mais|et|alors|pero|y|entonces|但是?|可是|那|可) *)*(?:\\b(?:(?:earlier|before|just now) )?(?:did(?:nt)? you (?:just |not )?(?:say|tell (?:me|us)|mention)|you (?:(?:just|also|already|even|had|have|ve) )*(?:said|told (?:me|us)|mentioned|claimed)|(?:vous|tu) (?:(?:m|me|nous|n|ne) )*(?:avez|aviez|as|avais) (?:(?:pas|deja|bien) )*(?:dit|parle|mentionne)|vous disiez|tu disais|(?:(?:no|me|nos|ya|antes) )*(?:dijiste|decias|mencionaste|comentaste|(?:has|habias) (?:dicho|mencionado|comentado))|du (?:sa|sade|namnde))\\b|[你您](?:刚刚|刚才|刚|之前|前面|上次|不是|明明|都|也|还|已经)*(?:说|讲|提到|告诉我)(?:过|了)?(?![的得]))`
  + `(?:(?![,，]? *(?:\\b(?:so|but|then|donc|mais|alors|pero|entonces|asi que|men)\\b|所以|那就|那我|那么|但是?|不过|可是)|[,，] *(?:\\b(?:i|we|je|j|nous|quiero|queremos|show)\\b|我|给))(?:[^.!?。！？;；]|\\.(?=\\d)))*`, "g");

/** Questions about the result change nothing. */
const costly = /\b(?:what|how much)\b.*\bcosts?\b|\bcosts how much\b|\bhow much (?:is|for|do|does|would|pay|pago|pagaria|paie|more|cheaper|too expensive|(?:of )?(?:an?|the)|it)\b|\bprice (?:of )?(?:an?|the|having)\b(?! ?\d)|(?:要|贵|花|是|加)?多少钱|贵多少|值多少|差多少|要多少(?=\s*(?:[?？]|$))/;
const curious = /^[\s¿¡]*(?:but |and |so |ok |no )?why\b|\bcompare\b|\bwhats? (?:is )?the difference\b|为什么|为何|为啥|对比一?下?|比较一下|比一比|(?:有什么|有何|哪里)(?:区别|不同|差别|不一样)|差在哪/;
export const asksCost = (text: string) => costly.test(understood(text));
export const asksWhy = (text: string) => curious.test(understood(text));
/** "Just tell me which one." */
const picking = /\b(?:recommend(?:ation)?s?|suggest(?:ion)?s?|just show me|surprise me|which (?:one|home|flat|apartment) (?:would|should|do|is)|what would you (?:pick|choose|take)|recommande[rz]?|conseille[rz]?|laquelle|lequel|recomien\w*|recomenda\w*|aconsej\w*|cual (?:elegirias|me)|rekommendera\w*)\b|推荐|帮我(?:选|挑)|哪一?[套间个](?:最|比较|更)?(?:好|合适|适合)|直接(?:给|看|说|推|选|告诉)|随便(?:来|看|推)/;
export const asksPick = (text: string) => picking.test(plain(text));
/** "Would you pay for three rooms or take a cheaper two?" weighs two ways and wishes for neither. */
const torn = /(?:\bif you were (?:us|me|in (?:our|my) (?:place|shoes)),? *)?\b(?:would you (?:rather|pay|take|pick|choose|go|get|prefer|recommend)|do you recommend|should (?:i|we)|is it better|(?:(?:vous|tu) )?(?:prendri|choisiri|feri|paieri|conseilleri)(?:ez|as|ais)|dois je|devrais je|devrions nous|vaut il mieux|(?:cog|eleg|escog|tom|pag|prefer)[aei]rias|deberi(?:a|amos))\b[^.!?;]*\bor\b[^.!?;]*|(?:[你您](?:会|觉得)?|是|该)(?:选|租|要|住|挑|推荐)[^。！？?!;；]{1,20}还是[^。！？?!;；]*/;
/** "Is a cheaper one better?" and "are the cheaper ones noisier?": what stands before and after the word. */
const weighed = [/(?:^|[,;.!?] *|\b(?:and|so|but|ok|then) )(?:(?:is|are|would|will) (?!there\b|it that\b|you\b|i\b|we\b)|should (?:i|we)\b|would you (?:rather|pay|take|pick|choose|go|prefer|recommend)\b)(?:(?!\bbut\b)[^,.!?;])*$/, /^(?: \w+){0,2} than (?!th(?:is|at|ese|ose)\b|the (?:last|first|one)|\d)|^的?[^,，。!！?？]{0,6}(?:会(?!有)|更|比较)[^,，。]{1,10}(?:吗|[?？])/];
/** Somebody they leave: "separating from", then the person, or the person, then "and I are getting divorced". */
const parting = [/\b(?:leav(?:e|ing)|left|quitt\w+) $/, /\b(?:separ\w*|divor[cs]\w*|brok\w+|break\w*|split\w*|romp\w*|roto|dej\w+|part(?:ed|ing)|slut|skil\w+) (?:(?:up|ways|from|of|at|off|it|fran) ){0,2}$/, /^ *(?:(?:and|i|me|we|are|am|is|have|has|ve|just|recently|getting|going|through|a|to|nos|hemos|vi) )*(?:divor[cs]|separ|split|broke|rompu|roto|skil)|^(?:最近|刚刚?|已经|要|正在|准备|快)*(?:分手|离婚|分开|分居)/];

/* ---------------------------------------------------------------- figures in questions */

/** Words next to a figure that make it a wish, also in a question: raising, searching and limiting. */
const reaching = /\b(?:up to|under|below|at (?:most|least)|max(?:imum)?|minimum|hogst|within|no more than|less than|(?:what|how) about|what if|if (?:i|we)|rais\w+|increas\w+|go(?:ing)? (?:up |down )?to|stretch\w*|lower\w*|drop(?:ping)? to|make it|find|show|looking for|search\w*|want|(?<!\bdo (?:i|we) )need|would like|there (?:is|are)|(?:is|are) there|any(?:thing|one|where)?|something|(?:you|ones?|i|we) (?:\w+ )?(?:have|get)|get (?:me|us)|(?:can|could|would|may) (?:i|we) (?:\w+ )?(?:pay|afford|spend|go|be|get|reach)|can pay|afford|possible|posible|realis\w+|doable|feasible|ok(?:ay)?|budget|avez|auriez|propos\w+|trouv\w+|mont(?:e|er|ais|ait|ons)|pass(?:e|er|ais|ait|ons)|sub(?:o|e|a|ir|imos|iera)|lleg\w+|tienes|teneis|encuentr\w+|finns|hitta\w*)\b|\b(?:and|y|et|och) (?:(?:at|to|with|for|if|by|within|a) )+$|以[内下上]|之内|最[多高低]|至少|不超过|起码|(?:拉|提高?|加|涨|升|降|调|改|换|放宽|增加)[到成]|预算|找|搜|有没有|有(?:吗|么|嘛|没|什么|哪|啥)|有(?!包|含)[^,，。?？]{1,10}(?:吗|么|嘛)|能(?:租|付|出|接受|看)|租[到得]|的有|给我|推荐|行吗|行不行|可以|可能|现实|想|我们?要|看看/;
/** Words that ask what a figure is. */
const explaining = /\b(?:is|are|was|were|does|do|did|be|inclu\w*|cover\w*|mean\w*|comes?|compren\w*|vien\w*|quoi|what|why|where|how|which|comment|como|cual|that)\b|[是含包贵]|怎么|什么|哪/;
/** "The 54 minutes", "ces 11 509 kr", "这 1020": a figure they were shown. */
const pointing = /(?<!\b(?:to|at|under|within|about|around|for|with|than) )\b(?:the|this|that|these|those|ces?|es[oa]s?|est[oa]s?) $|(?:这(?:个|些|是)?|那(?:个|些)) *$/;
const enough_ = /\b(?:enough|assez|suffi\w*|basta\w*|alcanz\w*)\b|够/, enoughAfter = /^ *(?:(?:be|is|are|really|still) )*(?:enough|assez|suffi\w*|basta\w*|alcanz\w*)\b|^ *(?:还|也)?够/;
/** A question without its mark. */
const openly: Partial<Record<Tongue, RegExp>> = { en: /^\s*(?:(?:and|but|so) )*(?:(?:what|why|where|how|which)(?:s| (?:is|are|does|do|did|comes?))|does|did|is|are)\b/, fr: /\b(?:quoi|comment|d ou)\b/, es: /\b(?:de donde|por que)\b/, zh: /吗(?:$|[ ,，])|怎么(?:算|来)|(?:是|含|包括)什么/ };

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
const patterns = new Map<string, RegExp>();
/** A pattern that finds every match, built once for all sentences. */
function flat(re: RegExp | string) {
  if (typeof re !== "string" && re.global) return re;
  const source = typeof re === "string" ? re : re.source, known = patterns.get(source) ?? new RegExp(source, "g"); patterns.set(source, known); return known;
}

/** "最多 14000，30 分钟" and "14000,30 min" are two numbers. A comma belongs to a number only where digits touch it on both sides, and never before a few digits with a unit of their own. */
const units = "(?:min|m[²2]|sqm|kvm|sq|h\\b|hrs?\\b|hours?|heures?|horas?|rooms?|bed|br\\b|rum|rok|r\\.?o\\.?k|pi[eè]ces?|chambres?|habitaci|dormitorio|cuartos|people|persons?|personnes|personas|adult|floor|[ée]tage|planta|分|小[时時]|[室房间間人平坪层層楼樓个個])";
const apart = (text: string) => text.replace(/(?<=\d)\s*[，、]\s*(?=\d)/g, ", ").replace(new RegExp(`(?<=\\d{4}|\\d[ .,\\u00a0\\u202f]\\d{3}),(?=\\d{1,3}(?:st|nd|rd|th|e)?\\s*${units})`, "gi"), ", ");
/* ---------------------------------------------------------------- limits that are said with a no */

const cannot = "(?:(?:can|could|will|would|shall|should|must|may|do|does|did|is|are|am) ?(?:not|nt)|cannot|cant|wont|never|nothing|not|nor)";
const doing = "(?:(?:really|ever|possibly|want|wish|like|able|willing|going|afford|allowed|supposed|to|be|go|come|pay|spend|cost|costs|get|it|the|my|our|rent|price|budget|travel|commute|have|take|climb|walk|up|anything|something|that|which|is|a|month) +)*";
const next = "(?= *(?:the |about |around |roughly |eur |sek |usd |cad )?(?:(?:us|ca)?[$€£])? *\\d)";
const limits: [RegExp, string | ((match: RegExpMatchArray) => string)][] = [
  [new RegExp(`(?:不(?:要|能|想)?|别)(离|到|距离?)(${P})(?:超过|多于)`, "g"), m => `${m[1]}${m[2]}不超过`],
  [new RegExp(`\\b${cannot} +${doing}(?:(?:any )?(?:more|higher|further|longer|greater|bigger|larger) than|over|above|beyond|past|exceed(?:ing)?)${next}`, "g"), "no more than"],
  [new RegExp(`\\b(?:(?:can|could|will|would|shall|should|must|may|do|does) ?(?:not|nt)|cannot|cant|wont) +${doing}(?:(?:less|smaller|fewer|lower|shorter) than|under|below)${next}`, "g"), "at least"],
  [/\b(?:(?:kan|far|ska|skall|bor|vill|skulle) inte|inte) +(?:(?:vilja|betala|kosta|vara|bli|ga|lagga|ha) +)*(?:(?:mer|hogre|dyrare|langre) an|over|overstiga)(?= *\d)/g, "hogst"],
  [/(?:付|负担|承担|出|租|给)不起(?:超过|高于|多于|大于)?(?= *[\d一二两三四五六七八九十])/g, "不超过"],
  [/不(?:能|可以?|要|想|希望|愿意?|得|应该?|会|准|许)?(?:再)?(?:付|出|花|给|租)?(?:超过|高于|多于|大于|超出)(?= *[\d一二两三四五六七八九十])/g, "不超过"],
  [/(?<!不)(?:超过|高于|多于|大于)(?= *[\d一二两三四五六七八九十][\d ,.万千百一二两三四五六七八九十]*[^\d,，。;；]{0,6}?(?:的|以上)*(?:就|都|也|我们?|房租)*(?:不(?:要|行|考虑|看|可以|能)|付不起|负担不起|免谈|太贵|没法))/g, "不超过"],
  [/以上(?=(?:的)?(?:就|都|也|我们?)*(?:不(?:要|行|考虑|看|可以|能)|付不起|负担不起|免谈|太贵))/g, "以内"],
];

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
const correcting = "\\b(?:no|nope|nej|non|sorry|pardon|perdon|oops|wait|actually|rather|i mean|i meant|correction|forlat)\\b|不对|不是|说?错了?|更正|其实|抱歉";
/** Where somebody studied once is not where they are going. */
const studied = /\b(?:graduated?|alum(?:na|ni|nus)?|diplomee?s?|licenciad[oa]s?|graduad[oa]s?)\b|毕业/;
/** The one other city whose schools are named in the sentence. A name that two cities share says nothing. */
function schoolElsewhere(text: string, { market, markets }: Context) {
  const words = Traced.normalized(fold(text.slice(0, 800).normalize("NFKC"))).text, here = placesOf(market).by, cities = new Map<Market, string[]>();
  for (const other of markets) if (other.id !== market.id) for (const [key, name] of schoolsOf(other)) if (!here.has(key) && new RegExp(word(key)).test(words)) cities.set(other, [...cities.get(other) ?? [], name]);
  return cities.size === 1 && !studied.test(words) ? [...cities][0] : undefined;
}
/** A school is in one city, so "30 minutes to KTH" is a search in Stockholm, wherever the page started. A company is not: people work for Google everywhere. */
export function read(text: string, given: Context): Heard {
  // Of hundreds of sample cities only the one that the sentence names is looked for.
  const context = { ...given, markets: mentioned(text, given.markets, given) }, heard = readIn(text, context); if (heard.changes.some(c => c.do === "market" || (c.do === "goTo" && c.place))) return heard;
  const [market, names] = schoolElsewhere(text, context) ?? []; if (!market) return heard;
  const move = moving(market, context.market, context.brief), there = readIn(text, { ...context, market, brief: apply(context.brief, move), about: undefined, homes: undefined });
  if (!there.changes.some(c => c.do === "goTo" && c.place && names!.includes(c.place.name))) return heard;
  return { ...there, changes: tidy([...move, ...there.changes]), steps: [stepOf(move[0], market, context.brief, there.lang)!, ...there.steps].slice(0, 6) };
}
const moving = (to: Market, from: Market, { budget }: Brief): Change[] => [{ do: "market", market: to.id }, ...(budget && to.currency === from.currency ? [{ do: "budget" as const, ...budget }] : [])];
function readIn(text: string, { brief, market, markets, about, homes, lang: page, last }: Context): Heard {
  const { tongue, lang } = languageOf(text, page), zh = tongue === "zh", steps: string[] = [], changes: Change[] = [];
  // The small letters of "m²" and "3ª" stay in what is quoted back, and are plain ones for the patterns.
  const source = apart(text.slice(0, 800)).split(/([²ªº])/).map((part, i) => i % 2 ? part : part.normalize("NFKC")).join("").replace(/(\d(?:\s*(?:k|万|萬|千))?)\s*[-–—~]\s*(?=\d)/g, "$1~");
  let t = Traced.normalized(fold(source.replace(/[²ªº]/g, small => small.normalize("NFKC")))); // as long as what was typed, so positions in one are positions in the other
  const said = (ranges: Range[]) => ranges.length ? source.slice(Math.min(...ranges.map(r => r[0])), Math.max(...ranges.map(r => r[1]))).replace(/~/g, "-").trim() : "";
  if (asksCost(text) || asksWhy(text) || (about && factAsked(text))) return { changes, steps: [looking[lang]], leftover: [], lang };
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
  /** Another market. The budget goes along when the money there is the same. */
  const moveTo = (other: Market) => { place = other; add(...moving(other, market, brief)); };
  const goTo = (to: Place, words: string, weight = 1) => { add({ do: "goTo", place: to }); aim("commute", weight, words); };

  // Money in other languages first, so "瑞典克朗" is not a trip to Sweden.
  t = t.reword(/瑞典克朗/g, "克朗").reword(/\bswedish kron(?:or|a)\b|\bcouronnes? suedoises?\b|\bcoronas? suecas?\b/g, "sek");
  if (new RegExp(unfair.source, "i").test(t.text)) { take(unfair, () => {}); steps.push(leaving[lang]); }

  take(youSaid, () => false);

  /* where */
  /** A place that only comes up moves nothing: my parents live there, how far is it. */
  const comesUp = (text: string, at: number, name: string) => { const left = text.slice(Math.max(0, at - 80), at), start = Math.max(...[...".!?。！？;；"].map(c => left.lastIndexOf(c))) + 1, asked = left.slice(start) + String.fromCharCode(FIRST) + /^[^.!?。！？;；]*[?？]?/.exec(text.slice(at + name.length))![0]; return streetNext.test(text.slice(at + name.length)) || others.test(left) || atOnce.test(left) || asksWay.test(asked) || asksPlace.test(asked); };
  const from = /(?:\b(?:from|fran|de|desde|depuis)|来自|从)\s*$/, found: Mention[] = [], letter = (mention: Mention) => { found.push(mention); return String.fromCharCode(FIRST + found.length - 1); };
  // The address of a home is neither an area nor, with its number, an amount.
  const { titles } = placesOf(market, homes); if (titles) take(titles, () => false);
  // "Uppsala University" is one name, so it is read before the city in it.
  for (const other of [...markets].sort((a, b) => Number(b.id === market.id) - Number(a.id === market.id))) {
    const { by, long } = placesOf(other, other.id === market.id ? homes : undefined);
    if (long) t = t.reword(long, match => {
      if (other.id !== place.id) { if (place.id !== market.id || comesUp(t.text, match.index!, match[0])) return match[0]; moveTo(other); }
      return letter(by.get(match[0])!);
    });
  }
  for (const other of [...markets].sort((a, b) => Number(b.id === market.id) - Number(a.id === market.id))) for (const pattern of [cityPattern(other), countryPattern(other.country)]) {
    const text = t.text;
    take(`(?:${pattern})(?:市|的)?`, match => {
      if (from.test(text.slice(0, match.index)) || other.id === place.id || place.id !== market.id) return;
      if (pattern !== cityPattern(other) && other.country === place.country) return;
      if (comesUp(text, match.index!, match[0])) return false;
      moveTo(other);
    });
  }
  const local = placesOf(place, place.id === market.id ? homes : undefined);
  const typed = (match: RegExpMatchArray) => source.slice(...(t.ranges(match.index!, match.index! + match[0].length)[0] ?? [0, 0]));
  t = t.reword(local.re, match => shouted.has(match[0]) && typed(match) !== typed(match).toUpperCase() ? match[0] : streetNext.test(t.text.slice(match.index! + match[0].length)) ? STREET : letter(local.by.get(match[0])!));
  take(STREET + streetTail, () => false);
  const at = (sign: string) => found[sign.charCodeAt(0) - FIRST];
  const asPlace = (mention: Mention): Place | undefined => {
    if (mention.place) return mention.place;
    const spots = homes?.filter(h => h.at && (h.area === mention.name || h.city === mention.name)).map(h => h.at!); if (!spots?.length) return undefined;
    return { name: mention.name, kind: "area", at: [0, 1].map(k => Math.round(spots.reduce((sum, s) => sum + s[k], 0) / spots.length * 1e4) / 1e4) as [number, number] };
  };
  take(wayAsked, (match, words) => {
    const here = match[0].match(new RegExp(P, "g")); if (!here) return false;
    const to = here.length === 1 && wayTo.test(match[0]) ? asPlace(at(here[0])) : undefined; if (!to || now.goTo) return false; goTo(to, words, .7);
  });
  const askedOf: { names: string[]; said: string; ranges: Range[] }[] = [];
  t = t.take(placeAsked, (match, ranges) => { askedOf.push({ names: [...match[0].matchAll(new RegExp(P, "g"))].map(m => at(m[0])).filter(m => m.area).map(m => m.home ?? m.name), said: said(ranges), ranges }); });
  const shown = askedOf.length > 0 && showMe.test(t.text);
  {
    // Where friends live, or where they themselves live now, is a story. It is somewhere they go when they want to be near or come often, unless their work is known.
    const line = t.text, often = nearThem.test(line), stays = staying.test(line), marks: { at: number; from: number; end: number; go: boolean }[] = [];
    for (const m of line.matchAll(new RegExp(P, "g"))) {
      const start = Math.max(0, m.index! - 80), left = line.slice(start, m.index!), right = line.slice(m.index! + 1), last = marks[marks.length - 1], end = m.index! + 1 + /^ *(?:区|那边|那儿|那里|这边|附近|一带)?/.exec(right)![0].length;
      if (dailyZh.test(right) || theirDay.test(left)) continue;
      const theirs = others.exec(left), home = stays ? null : atHome.exec(left) ?? atOnce.exec(left) ?? (atOnceZh.test(right) ? /在 *$/.exec(left) : null), goes = active.exec(left) ?? (activeZh.test(right) ? /(?:去|到|在) *$/.exec(left) : null);
      if (theirs && at(m[0]).place?.kind === "campus") continue;
      if (theirs ?? home) marks.push({ at: m.index!, from: start + (theirs ?? home)!.index, end, go: Boolean(theirs) && often });
      else if (goes) marks.push({ at: m.index!, from: m.index! - /(?:\S+ (?:(?:the|la|le|l|el) )?|(?:去|到|在) *)$/.exec(left)![0].length, end, go: true });
      else if (last && last.at >= m.index! - 12 && joined.test(line.slice(last.end, m.index!))) marks.push({ ...last, at: m.index!, from: last.end, end });
    }
    for (const mark of marks) { const to = mark.go && !now.goTo ? asPlace(at(line[mark.at])) : undefined, ranges = t.ranges(mark.from, mark.end); if (to) goTo(to, said(ranges)); else lost.push(ranges); }
    for (const mark of marks.reverse()) t = t.cut(mark.from, mark.end);
  }
  // Names are safe now, so the rest of a French or Spanish sentence can become the English of the patterns.
  t = english(t, tongue);
  take(torn, () => false);
  const two = /\b(?:wife|husband|partner|girlfriend|boyfriend|she|he)\b.*\bi (?:earn|make)\b|\bi (?:earn|make)\b.*\b(?:wife|husband|partner|girlfriend|boyfriend|she|he)\b|我(?:赚|挣|月入|年入|收入|月薪|年薪|工资).*(?:她|他|老婆|老公|妻子|丈夫|太太|先生|女朋友|男朋友|女友|男友)|(?:她|他|老婆|老公|妻子|丈夫|太太|先生|女朋友|男朋友|女友|男友).*我(?:赚|挣|月入|年入|收入|月薪|年薪|工资)/.test(t.text); // two people of one household who earn
  for (const [pattern, words] of limits) t = t.reword(pattern, words);
  for (const [pattern, count] of clock) t = t.reword(pattern, m => count(m) + (zh ? "分钟" : " min"));
  if (!statesIncome(text)) {
    // "What is the 1,817 for?" and "is 34 m² enough?" ask about a home they were shown. "What about 1,600?" and "within 30 minutes?" are wishes.
    const line = t.text, own = `${small}\\s*(?:min(?:ute[sr]?|uter|s)?\\b|分钟|m2|sqm|kvm|square met(?:er|re)s?|metres? carres?|平方米|平米|平方|平|坪|sq\\.? ?ft|years?\\b|ans?\\b|annees?\\b|anos?\\b|年|(?:bed ?rooms?|rooms?|pieces?)\\b|个?房间?|室|居室?)`, asked: [number, number][] = [];
    for (const m of line.matchAll(new RegExp(`(?<![\\d.,\\w])(?:(${own})|(?:(?:${unit})\\s*)?(${amount})${notMoney}\\s*(?:k\\b|tusen\\b|thousand\\b|mille\\b|${unit})?${per}(?!\\s*(?:people|persons?|personnes|personas|个?人|口)))`, "g"))) {
      if (m[2] && (numberOf(m[2]) ?? 0) < 100 && !new RegExp(`k\\b|${unit}`).test(m[0])) continue;
      const end = m.index! + m[0].length, stop = /[!?。！？;；\n]|\.(?!\d)/g, from = [...line.slice(0, m.index).matchAll(stop)].reduce((_, s) => s.index! + 1, 0), next = stop.exec(line.slice(end)), to = next ? end + next.index : line.length;
      const left = line.slice(from, m.index), right = line.slice(end, to), money = Boolean(m[2]);
      if (!/[?？]/.test(line[to] ?? "") && !openly[tongue]?.test(line.slice(from, to))) continue;
      const enough = (money ? enough_ : enoughAfter).test(right), shown = pointing.test(left) || enough && !money || tongue !== "en" && /\bis (?:\w+ )?within $/.test(left);
      if (shown || !(enough || /enough for (?:an? )?$/.test(left) || /^ *的?呢/.test(right) || reaching.test(left) || reaching.test(right)) && (explaining.test(left + "|" + right) || !/[\p{L}\d\ue100-\ue1ff]/u.test(left + right))) asked.push([m.index!, end]);
    }
    for (const [from, to] of asked.reverse()) { lost.push(t.ranges(from, to)); t = t.cut(from, to); }
  }
  // "Start over" clears the search when it stands at the front. After a story it is about a life: "just divorced, I want to start over".
  take(/\b(?:start (?:over|again|fresh)|reset(?: everything)?|clear (?:everything|all)|new search|borja om|recommencer)\b|重新开始|从头(?:开始|来)|重来|清空|全部清除/, match => {
    if (match.index! > (zh ? 4 : 18)) return false;
    add({ do: "budget", amount: null, said: "" }, ...now.musts.map((m): Change => ({ do: "dropMust", key: m.key, ...(m.key === "feature" ? { feature: m.feature } : {}) })), ...now.aims.filter(a => a.said).map((a): Change => ({ do: "dropAim", id: a.id })), ...(now.goTo ? [{ do: "goTo" as const, place: null }] : []));
  });
  // The home they live in now is a story, not a wish: "our studio is driving us mad" asks for no studio. What is wrong with it stays to be read.
  take(/\b(?:my|our|mon|ma|notre|mi|nuestr[oa]) (?:(?:current|present|old|tiny|little|small|cramped|shared|petite?|vieil|pequen[oa]|viej[oa]) )*(?:studio|estudio|bedsit|(?:one|two|three|four|\d)[- ]?(?:bed(?:room)?|room)s?(?: (?:flat|apartment|place|home))?|flat|apartment|place|house|room|appart(?:ement)?|logement|chambre|piso|casa|apartamento|habitacion)\b(?: actuel(?:le)?| actual)?|\b(?:(?:we|i) (?:(?:currently|now) )?(?:live|rent|share)|(?:we are|i am|im|were) (?:currently |now )?(?:living|renting|sharing|stuck)) (?:in )?(?:an? )?(?:(?:tiny|little|small|cramped|shared|dark|noisy) )*(?:studio|bedsit|(?:one|two|three|four|\d)[- ]?(?:bed(?:room)?|room)s?(?: (?:flat|apartment|place|home))?|flat|apartment|room)\b|\b(?:(?:we|i) )?(?:habit(?:e|ons)|vis|vivons|lou(?:e|ons)|vivo|vivimos) (?:in |at )?(?:an? )?(?:(?:tiny|petite?|small|pequen[oa]) )*(?:studio|\d (?:pieces?|rooms?|bedrooms?)|flat|house|a room)(?: of \d (?:pieces?|rooms?|bedrooms?))?\b|(?:现在|目前|如今|当前)(?:住|租|待)(?:的|在|着)*(?:是|了)?(?:一?[个间套])?(?:(?:\d+(?:\.\d+)?|[一二两三四五六七八九十]+)多?(?:平方?米?|㎡|m2|个?平))?(?:的)?(?:大?单间|开间|studio|[一二两三四]居室?|[一二两三四]室[一二两]厅|合租房?|次卧|主卧|隔断间?|房子|地方|公寓)?/, () => {});
  take(haveNow, () => {});
  const notOnly = /(?:\b(?:not?|dont|pas) (?:only|just|necessarily|solo|solamente|unicamente|seulement|uniquement)(?: (?:in|at|near))?|不(?:只|仅|光)(?:是|在|要|想)*) *$/;
  take(new RegExp(`${P}(?:很|太|有点)?(?:没意思)`), () => {});
  /** The name that a condition carries. */
  const areaOf = (mention: Mention) => mention.home ?? mention.name;
  let refusedArea = false;
  const leaveOut = (mentions: Mention[], words: string, bare = false) => {
    const names = [...new Set(mentions.map(areaOf))], wanted = must("area"), out = must("notArea"), rest = wanted?.key === "area" ? wanted.names.filter(n => !names.includes(n)) : [], had = wanted?.key === "area" && rest.length < wanted.names.length;
    // "Not in Kista" after "Kista or Tensta" leaves Tensta, which says it all.
    if (had && rest.length) { refusedArea = true; add({ do: "must", must: { ...wanted, names: rest } }); if (names.length === wanted.names.length - rest.length) return; }
    else if (had) add({ do: "dropMust", key: "area" });
    // Somebody may well work where they do not want to live. "Not Kista" alone takes back a search near Kista.
    if (bare && mentions.some(m => m.name === now.goTo?.name) && !/work|job|office|stud|school|commut|jobb|arbet|plugg|travail|bureau|etud|trabaj|oficina|estudi|上班|工作|上学|读书|学校|公司/.test(plain(now.aims.find(a => a.id === "commute")?.said ?? ""))) add({ do: "goTo", place: null });
    add({ do: "must", must: { key: "notArea", names: out?.key === "notArea" ? [...new Set([...out.names, ...names])] : names, said: [out?.said, words].filter(Boolean).join(", ") } });
  };
  /** They no longer care about a place: neither wanted nor unwanted. */
  const letGo = (mention: Mention) => {
    const name = areaOf(mention); let found = false;
    for (const key of ["area", "notArea"] as const) { const old = must(key); if (old?.key !== key || !old.names.includes(name)) continue; const names = old.names.filter(n => n !== name); found = refusedArea = true; add(names.length ? { do: "must", must: { ...old, names } } : { do: "dropMust", key }); }
    if (now.goTo?.name === mention.name) { found = true; add({ do: "goTo", place: null }); }
    return found;
  };
  // Where somebody does not work says nothing about where they want to live.
  take(new RegExp(`\\b(?:(?:i|we|she|he) )?(?:dont|do not|doesnt|does not|no longer|not|never)(?: \\w+)? (?:work|working|study|studying)(?: any ?more)? (?:in|at|near) (?:the )?(${P})(?: (?:any ?more|any longer))?|\\b(?:jobbar|arbetar|pluggar|studerar) inte(?: langre)? (?:i|pa|vid) (${P})|不(?:再)?在(${P})(?:附近)?(?:上班|工作|上学|读书|学习)(?:了)?`), m => { letGo(at((m[1] ?? m[2] ?? m[3])!)); });
  {
    const line = t.text, given: { at: number; from: number; end: number }[] = [];
    for (const m of line.matchAll(new RegExp(P, "g"))) {
      const at_ = m.index!, start = Math.max(0, at_ - 80), left = line.slice(start, at_), free = givingUp.exec(left), after = /除(?:了|去|开)?\s*$/.test(left) ? null : givenUp.exec(line.slice(at_ + 1)), last = given[given.length - 1];
      if (free && /^(?:giv|let|renonc|renunci|放)/.test(free[0]) && holding.test(left.slice(0, free.index))) continue;
      if (free && !(/^forget/.test(free[0]) && ruledOut.test(plain(said(t.ranges(start + free.index, at_)))))) given.push({ at: at_, from: start + free.index, end: at_ + 1 });
      else if (after) given.push({ at: at_, from: at_, end: at_ + 1 + after[0].length });
      else if (last && joined.test(line.slice(last.end, at_))) given.push({ at: at_, from: last.end, end: at_ + 1 });
    }
    for (const { at: sign } of given) letGo(at(line[sign]));
    for (const { from, end } of given.reverse()) t = t.cut(from, end);
  }
  t = t.reword(anywhereBut, () => "except");
  {
    const line = t.text, marks = [...line.matchAll(new RegExp(P, "g"))].map(m => ({ at: m.index!, end: m.index! + 1, from: -1, bare: false }));
    const between = (i: number) => line.slice(marks[i].end, marks[i + 1].at), around = /^(?:区|那边|那里|这边|一带|附近|旁边|周边|周围)?(?:的)?/;
    marks.forEach((mark, i) => {
      const start = Math.max(0, mark.at - 80); let left = line.slice(start, mark.at), cut = 0; for (const m of left.matchAll(clause)) cut = m.index! + m[0].length; left = left.slice(cut);
      const right = line.slice(mark.end, mark.end + 40), said = refusing.exec(left), skip = skipping.exec(left);
      // "Kista or Tensta, both fine" and "besides Kista also Tensta" say yes, and "not far from Kista" is close to it.
      const either = /^(?:以外|之外|外)?\s*(?:都|也)(?:可以|行|好)/.test(right), besides = /^(?:以外|之外|外)?\s*,?\s*(?:还|再|也(?!不|别))/.test(right), distant = /^\s*(?:太|很|那么)?远/.test(right), apartFrom = /除(?:了|去|开)?\s*$/.test(left);
      if (said && !distant && !(apartFrom ? besides : either)) { mark.from = start + cut + said.index; mark.bare = !/\b(?:in|at|i|live|living|bo|near)\b|[住在]/.test(said[0]); }
      else if (skip && !letGo(at(line[mark.at]))) mark.from = start + cut + skip.index;
      else if (!said && refusedAfter.test(right)) { mark.from = mark.at; mark.end += refusedAfter.exec(right)![0].length; mark.bare = true; for (let k = i - 1; k >= 0 && marks[k].from < 0 && joined.test(between(k)); k--) marks[k].from = marks[k].at; }
      if (mark.from >= 0 && mark.end === mark.at + 1) mark.end += around.exec(line.slice(mark.end))![0].length;
      // One "no" for a whole list: "in Kista or Tensta", and a comma when the list goes on with an "or".
      if (mark.from < 0 && i && marks[i - 1].from >= 0 && marks[i - 1].end <= mark.at && !refusedAfter.test(line.slice(marks[i - 1].at + 1, marks[i - 1].at + 41))) {
        const list = (k: number): boolean => k < marks.length - 1 && (joined.test(between(k)) || listed.test(between(k)) && list(k + 1));
        if (joined.test(between(i - 1)) || listed.test(between(i - 1)) && (list(i) || !marks[i - 1].bare)) { mark.from = marks[i - 1].end; mark.bare = marks[i - 1].bare; }
      }
    });
    const refused = marks.filter(m => m.from >= 0);
    if (refused.length) {
      const words = said(refused.flatMap(m => t.ranges(m.from, m.end)));
      for (const mark of [...refused].reverse()) t = t.cut(mark.from, mark.end);
      leaveOut(refused.map(m => at(line[m.at])), words, refused.every(m => m.bare));
    }
  }
  const near = "near|close to|closer to|next to|around|by|beside|not (?:too |very |so |that )?far(?: away)? from|within reach of|(?:within |in )?walking distance (?:to|of|from)|nara|intill|lahella|pres d[eu](?: la)?|proche d[eu](?: la)?|a cote d[eu](?: la)?";
  const goes = "(?:(?:(?:goe?s?|going) to )?(?:i |we |my |she |he )?(?:works?|working|study|studies|studying|job|(?<!home )office|campus|class(?:es)?|school|university|commute|commuting|goe?s?|going|travels?)(?: is| are| is located)?|(?:(?<!many )schools|day ?care|kindergarten|nursery|pre ?school|cours|lessons|kontor(?:et)?|jobb(?:et)?|(?:for)?skolan?|dagis)(?: of (?:(?:my|our|the) )?(?:kids?|child(?:ren)?|daughters?|sons?))? (?:is|are|ligger|ar)(?: (?:located|situated))?|gar i (?:(?:for)?skolan?|dagis)|jobbar|arbetar|pluggar|studerar|travaille|etudie) (?:in|at|near|to|i|pa|vid|a) (?:the )?";
  // "Aalto in Otaniemi" is one spot, so the area around it is no condition.
  t = t.reword(new RegExp(`(${goes}(${P})),? (?:in|at) (?:the )?(${P})`, "g"), m => { const [one, all] = [at(m[2]), at(m[3])]; return all.area && one.place && all.place && metresBetween(one.place.at, all.place.at) < 1000 ? m[1] : m[0]; });
  // Work or school without a name: the time still counts, measured to the last place they gave or to the centre.
  t = t.reword(/\b(?:my |the )?(?:work(?:place)?|job|office|school|university|uni|campus|jobbet|skolan|mon travail|bureau)\b(?=[\s,.]*(?:$|by|under|within|in|and|with|max|at|less|or|but|for|on|is|no|up|about|\d|,|\.))(?! (?:in|at) (?:the )?[\ue100-\ue1ff])(?<=\b(?:to|from|near|close to|till|fran|nara|de|of) (?:my |the |mon )?(?:work(?:place)?|job|office|school|university|uni|campus|jobbet|skolan|travail|bureau))|(?:我)?(?:公司|单位|办公室|学校)(?=附近|旁边|近|要?\s*\d|不超过|最多|\s*[一二三四五]?十)|(?<=到|去|离|近)(?:我)?(?:的)?(?:公司|单位|办公室|学校|上班的地方)/g, OWN);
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
    take(`(?:走路|步行|搭车|坐车|通勤)?(?:不超过|最多|控制在)?\\s*(${small})\\s*分钟(?:之内|以内|内)?(?:就|能|可以|可)*(?:到|去|走到|通勤到)\\s*(${at})`, (m, words) => minutes(m[1], words, m[2]));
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
  take(new RegExp(`${goes}(${P})|在(${P})(?:附近)?(?:上班|工作|上学|读书|念书|学习|实习|读研|读博|上课|(?:读|念|上)(?:小学|初中|高中|中学|大学|幼儿园|幼稚园))|(?:去|到)(${P})(?:上班|上学|工作)|(?:公司|单位|学校|办公室|工作|幼儿园|幼稚园|托儿所|小学|初中|高中|中学|大学|课|上班|上学)就?(?:在|是|位于)(${P})|(${P})(?:上班|上学|工作|读书)`), (m, words, { how }) => { const mention = at((m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5])!), to = asPlace(mention); if (how === "no" || how === "drop") return letGo(mention) ? undefined : false; if (!to) return false; goTo(to, words); if (/ of .*(?:kid|child|daughter|son)/.test(m[0])) aim("family", .7, words); });
  // An office in a place nobody knows here is no trip that can be measured, and no room at home either.
  take(`${officeAt} (?:in|at|near|on|by|outside|around) (?!(?:the )?${inTown}\\b)[^,;.!?\\d]*?(?= *(?:$|[,;.!?\\d]|\\b(?:and|but|so|where|we|i|with|max|under|about)\\b))|(?:(?:我|我们|他|她|公司)的?)?办公(?:室|楼|地点)(?:就)?(?:在|位于)(?!家|房间|客厅|卧室|书房|厨房|地下室|阳台|市中心|市区|城里|附近)[^,，。;；!！?？]{1,10}`, () => false);
  take(officeAt, () => {});
  take(new RegExp(`(?:\\b(?:${near}) (?:the )?)(${P})|(?:靠近|挨着|临近)(${P})(?:的地方)?|(?:离|在)?(${P})(?:附近|旁边|旁|周边|周围|不远|近一?点|近|不(?:要|能|想)?(?:太|很|那么)?远)|(?:别|不要|不能|不想|不)(?:离|距)(${P})(?:太|很|那么)?远`), (m, words, { how }) => {
    const mention = at((m[1] ?? m[2] ?? m[3] ?? m[4])!), to = asPlace(mention); if (how === "drop") { letGo(mention); return; } if (!to) return false; if (how === "no" && !m[4] && !/^not|远$/.test(m[0])) return leaveOut([mention], words); goTo(to, words, how === "soft" ? .5 : 1);
  });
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
  const areas: string[] = [], areaWords: string[] = [], welcome: string[] = [], also = /\b(?:also|too|as well|or in|ocksa|aussi)\b|也(?:行|可以|考虑|看|要)|加上|再加/.test(t.text);
  take(`(?:\\b(?:in|around|at|i|a|dans|only in)\\s+(?:the )?(?:area (?:of )?(?:the )?)?)?(${P})(?:区|那边|那里|这边|一带)?`, (m, words, { how }) => {
    const mention = at(m[1]), right = t.text.slice(m.index! + m[0].length), either = /^\s*(?:都|也)(?:可以|行)/.test(right), name = areaOf(mention), out = must("notArea");
    // "It need not be in Kista" and "not only in Kista" are no conditions, and take back one that was there.
    if (!either && how === "drop" || notOnly.test(t.text.slice(0, m.index!)) || /^only/.test(m[0]) && how === "no") { letGo(mention); return; }
    if (!either && how === "no") return leaveOut([mention], words);
    // "Kista is fine after all" lifts the ban. It does not ask for Kista only.
    if (out?.key === "notArea" && out.names.includes(name) && (either || also || /^\s*(?:is|are|would be) (?:\w+ )?(?:fine|ok|okay|good|possible|alright)\b|^\s*(?:行|可以|没问题)/.test(right))) { welcome.push(name); return; }
    if (mention.area) { if (!areas.includes(name)) areas.push(name); areaWords.push(words); } else { const to = asPlace(mention); if (!to) return false; goTo(to, words, .7); }
  });
  if (welcome.length) { const old = must("notArea"), names = old?.key === "notArea" ? old.names.filter(n => !welcome.includes(n)) : []; if (old?.key === "notArea") add(names.length ? { do: "must", must: { ...old, names } } : { do: "dropMust", key: "notArea" }); }
  if (areas.length) { const old = must("area"); add({ do: "must", must: { key: "area", names: old?.key === "area" && (also || refusedArea) ? [...new Set([...old.names, ...areas])] : areas, said: areaWords.join(", ") } }); }

  /* their own years in the public queue */
  const turn = "(?:housing |bostads)?(?:queu(?:e|eing|ing)|ko(?:n|tid|poang)?|waiting|wait|line|attente|anciennete|file|espera|cola|antiguedad|lista)", years = "(?:years?|yrs?|ars?|ans?|annees?|anos?)", months = "(?:months?|manader|mois|meses)", of_ = "(?:(?:of|in|on|the|a|i|s|for|about|only|just|at most|max|up to) +)*";
  take(`(?:(?:(?:i|we) (?:have|ve|got)|with|only|just|jag har|vi har|llevo|llevamos|no more than|less than|under|at most|max(?:imum)?|up to|hogst) +)*(${small}|zero|cero) (?:(${years})|${months}) ${of_}${turn}(?: ?(?:time|list|line|of attente|of espera|de espera))?(?: in (?:the )?(?:queue|file|cola|lista))?\\b`
    + `|\\b${turn}(?: ?(?:time|list))?(?: (?:is|of|for|ar|pa|en|from|since|under|below|max|at most|no more than|up to))* (${small}) (?:(${years})|${months})\\b|\\b(?:har )?koat(?: i)? (${small}) (?:(ar)|manader)\\b|\\binscrite?s? (?:from|depuis|for) (${small}) (?:(${years})|${months})\\b`
    + `|(?:我|我们|已经|只|才|最多|不超过|不想|愿意)*排(?:队)?(?:时间|了|过|有|是|不超过|最多|大概)*(${small}|半)个?(?:(年)(?:多|半)?|月)(?:了)?(?:的)?队?|(?:有|只有|队龄)(${small}|半)个?(?:(年)|月)(?:的)?(?:排队|轮候|队龄)(?:时间|年数|经验)?`, (m, words) => {
    const k = [1, 3, 5, 7, 9, 11].find(k => m[k] != null); if (k == null) return false;
    const count = m[k] === "半" ? .5 : numberOf(m[k]); if (count == null || count > 60) return false;
    add({ do: "must", must: { key: "queue", years: Math.round(count / (m[k + 1] ? 1 : 12) * 10) / 10, said: words } });
  });

  const queued = `(?: (?:in|for|with|on|at|to|the|a|any|i|of|public|housing))* ${turn}(?: ?(?:list|line|of attente|of espera))?`;
  // Somebody who never queued has no years. "No queue" alone is a wish for a home without one.
  take(`\\b(?:(?:i|we) (?:have )?)?(?:zero|cero) ${years}\\b(?! old)|(?:排(?:队|了)?|队龄)零年`
    + `|\\b(?:(?:i|we|have|had|ve|am|are|im|did|ne|n|me|suis|sommes|har) )*(?:never|not|no|nunca|jamais|(?:have|had|did|are)nt|aldrig|inte) (?:(?:i|we|am|are|me|nos|he|hemos|estoy|yet|even|ever|been|really|encore|todavia|aun) )*(?:queued|queue?ing|statt i (?:bostads)?kon?|(?:registered|signed up|joined|enrolled|inscrite?s?|inscrit[oa]s?|apuntad[oa]s?|registrad[oa]s?|registrerad|anmald)(?=(?: yet)?(?: *(?:$|[,.;!?])| (?:so|and|or|but|before|anywhere)\\b|${queued})))(?: yet)?(?:${queued})?`
    + `|(?:我们?)?(?:从来|一直|还|都|也)*没有?(?:去)?(?:排|登记|注册|报名?)过(?:名)?(?:队|号)?|还(?:都)?没有?(?:开始)?(?:去)?(?:排队|登记|注册)`, (_, words) => add({ do: "must", must: { key: "queue", years: 0, said: words } }));

  /* rent or buy */
  take(/\b(?:(?:want |looking |like )?to buy|buy(?:ing)?|for sale|purchase|kopa|till salu|acheter|a vendre)\b|买房|购房|想买(?!菜|东西)|买(?!菜|东西)/, (_, __, { how }) => { if (how !== "no" && now.tenure !== "buy") add({ do: "tenure", tenure: "buy" }); });
  take(/\b(?:(?:want |looking |like )?to rent|for rent|renting|rentals?|hyra|hyreslagenhet(?:er)?|uthyres|a louer|louer|location)\b|租房|出租|想租|(?<![房月])租(?!金|约|期)/, (_, __, { how }) => { if (how !== "no" && now.tenure !== "rent") add({ do: "tenure", tenure: "rent" }); });

  /* size and floor */
  const m2 = "(?:m2|sqm|square met(?:er|re)s?|kvm|kvadrat(?:meter)?|metres? carres?|平方米|平米|平方(?!英)|平(?![时均方])|m\\b(?= ?2))", ping = "坪", ft = "(?:sq\\.? ?ft|square f(?:ee|oo)t|sqft|平方英尺|平方尺|平尺|尺)";
  const area = `\\d[\\d,.]*\\s*(?:${m2}|${ft}|${ping})`;
  take(`(\\d[\\d,.]*)\\s*(?:(${m2})|(${ft})|(${ping})) (?:more|extra|bigger|larger)\\b(?! than)|(?<!最|至|差不)(?:多|大|加)\\s*(\\d[\\d.]*)\\s*(?:(${m2})|(${ft})|(${ping}))`, (m, words) => {
    const old = must("size"), base = old?.key === "size" ? old.min : about?.size, by = numberOf(m[1] ?? m[5]); if (!base || !by) return false;
    add({ do: "must", must: { key: "size", min: Math.round((base + by * (m[3] ?? m[7] ? .092903 : m[4] ?? m[8] ? 3.3058 : 1)) * 10) / 10, said: words } });
  });
  // The search knows a smallest size only, so a largest one is named as not understood and never turned around.
  take(`(?<!\\b(?:not?|nothing|never) (?:any )?)\\b(?:under|below|max(?:imum)?|(?:smaller|less) than|at most|(?:no|not) (?:more|bigger|larger) than|up to|hogst)\\s*(?:\\d[\\d,.]*\\s*(?:~|to|and)\\s*)?${area}|(?:不(?:要|能|可以)?(?:超过|大于)|别超过|最多|最大|(?<!不|不要|不能)(?:小于|低于))\\s*${area}|${area}\\s*(?:max(?:imum)?\\b|at most\\b|tops\\b|or (?:less|smaller)\\b|以下|以内|之内)`, () => false);
  take(`(?:at least|(?:no|not|nothing) (?:less than|smaller than|under|below)|min(?:imum)?|minst|over|more than|above|bigger than|larger than|plus de|au moins|至少|最少|大于|不(?:少于|小于|低于)|起码)?\\s*(?:((?<![\\d.,])\\d{1,3}(?:[.,]\\d)?(?![\\d.,])|(?!\\d)${small})\\s*(?:~|to|and|到|至)\\s*)?(\\d[\\d,.]*|[一二两三四五六七八九十百]+)\\s*(?:(${m2})|(${ft})|(${ping}))(?:\\s*(?:or (?:more|bigger|larger|above)|and up|\\+|以上|左右|起|及以上))?`, (m, words, { how }) => {
    const count = numberOf((m[1] ?? m[2]).replace(/[.,]$/, "")); if (!count || how === "no" && !/至少|不少/.test(words)) return false;
    if (how === "soft") return aim("space", .5, words);
    add({ do: "must", must: { key: "size", min: Math.round(count * (m[4] ? .092903 : m[5] ? 3.3058 : 1) * 10) / 10, said: words } });
  });
  const groundIsOne = zh || ["US", "CA", "JP", "CN", "KR", "TW", "SG"].includes(place.country), floor = (raw: string) => { const n = numberOf(raw.replace(/(?:st|nd|rd|th|a|e)$/, "")) ?? { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, forsta: 1, andra: 2, tredje: 3 }[raw]; return n == null ? undefined : Math.max(0, n - (groundIsOne ? 1 : 0)); };
  take(/\b(?:(?:not?|dont want|avoid|without|except)(?: (?:on|in|at|a|an|the|any|of|to be|live|living))* (?:ground|first|bottom|street level|1st) ?(?:floors?|levels?)?|inte (?:pa )?(?:bottenvaning(?:en)?|markplan)|pas (?:de|au) rez de chaussee|above (?:the )?(?:ground|street) (?:floor|level))\b|(?:不要|不想要|不想住|不住|别是?|除了|避免|不能是|不|非)(?:要|想)?(?:住)?(?:在)?(?:一楼|1楼|底楼|底层|地面层|一层|1层|首层)|(?:一楼|1楼|底层|地面层|一层)(?:不要|不行|不考虑|除外)/, (_, words) => add({ do: "must", must: { key: "floor", min: 1, said: words } }));
  take(/\b(?:(?:the )?(?:ground|street level|bottom) ?(?:floor|level)?(?: is| would be)? (?:is )?(?:ok|okay|fine)|any floor|forget the floor|(?:the )?floor (?:doesnt matter|is not important|not needed))\b|(?:一楼|1楼|底层|地面层|一层)也?(?:行|可以|没关系)|楼层(?:无所谓|不限|都行)|几楼都行/, () => { if (must("floor")) add({ do: "dropMust", key: "floor" }); });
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
  take(/\b(?:(tvaa?n?(?! (?:vuxna|personer|barn|av oss|hundar|katter|manader|ar\b|bilar|cyklar))|tvaor|kaksiot?a?)|(trean?|treor|kolmiot?a?)|(fyran?|fyror|neliot?(?! m))|t([1-5])|f([1-5]))\b/, (m, words) => { const n = m[1] ? 2 : m[2] ? 3 : m[3] ? 4 : Number(m[4] ?? m[5]); rooms(place.counts === "rooms" ? n : Math.max(0, n - 1), undefined, words); });

  /* who */
  let adults: number | undefined, children = 0, whole: number | undefined, passing = false; // "my husband works from home" only mentions him
  const kids = "(?:kids?|child(?:ren)?|bab(?:y|ies)|toddlers?|sons?|daughters?|barn|enfants?|(?:小)?(?:孩子?|宝宝|娃)|儿子|女儿)";
  // "Two people and a baby" are three, and "four people, two of them children" are four. With "with" it depends on whether two could have brought them.
  const plus = new RegExp(`(?:(${small}) (?:of us|people|persons?|personer)|我们(${small})(?:个人|个|人)?|(${small})个人) *,? *(and|plus|och|with|med|\\+|&|带着?|和|跟|加上?|还有) *(?:(?:our|my|the|an?|one|ett|${small}|[一二两三四五\\d]个) *)*(?:(?:small|little|young|sma) )?${kids}`).exec(t.text);
  const added = plus && (!/with|med|带/.test(plus[4]) || (numberOf((plus[1] ?? plus[2] ?? plus[3])!) ?? 9) <= 2);
  take(`(${small})大(${small})小`, m => { adults = numberOf(m[1]); children = numberOf(m[2]) ?? 0; aim("family", .8, m[0]); });
  take(`(?:(?:for |we are |there are |there will be |vi ar |我们)*(?:the )?)?(?:(${small}|an?|en) (?:adults?|grown ?ups?|vuxna?|adultes?|adult[oa]s?)\\b|(${small})(?:个|名|位)?(?:大人|成年?人))`, m => { adults = numberOf((m[1] ?? m[2])!) ?? 1; });
  take(`(?:a )?family of (${small})|famille de (${small})|(?:一家|全家|我们)?(${small})口(?!子)(?:人|之家)?|(?:for |we are |there are |there will be |it s |its |vi ar |nous sommes |我们)?(?:the )?(${small}) (?:of us|people|persons?|personer|personnes)|(?:我们|住)(${small})(?!\\s*个?(?:月|年|天|周|星期|礼拜|小时|分钟))个?人?(?:住)?|(?<![第])(${small})个人(?:住)?|(${small})人(?:住|合租)`, m => { whole = numberOf((m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5] ?? m[6] ?? m[7])!); });
  take(/\b(?:(?:me and |with |and )?my (?:girlfriend|boyfriend|wife|husband|partner|spouse|fiancee?|roommate|friend|sister|brother|mom|mum|dad)|(?:as )?a couple(?! of)|for two|with a (?:roommate|friend)|ett par|min (?:sambo|flickvan|pojkvan|fru|man)|ma (?:copine|femme)|mon (?:copain|mari)|en couple)\b|(?:我)?(?:和|跟|与)(?:我)?(?:的)?(?:女朋友|男朋友|女友|男友|老婆|老公|太太|先生|妻子|丈夫|对象|伴侣|另一半|室友|朋友|爱人|家人)|夫妻(?:俩|两)?|情侣|两口子|小两口|我们俩|我们两/, m => {
    const left = t.text.slice(0, m.index), right = t.text.slice(m.index! + m[0].length); if (parting[0].test(left) && !/^with/.test(m[0]) || parting[1].test(left) || parting[2].test(right)) return;
    adults = 2; passing = /^(?:my|min|ma|mon) /.test(m[0]) && !(!lost.length && /(?:^|[,.;!?]) *$/.test(left) && /^(?: and (?:i|me))? *(?:$|[,.;!?])/.test(right)) && !/\b(?:just|only|for|with)(?: \w+)? $/.test(left) || /^ *(?:both\b|都)/.test(right);
  });
  take(/\b(?:(?:i )?live alone|living alone|by myself|on my own|just (?:for )?me|only me|(?:for|just) one(?= *(?:$|[,.;]|person|adult))|alone|im single|ensam|bor sjalv|seule?)\b|一个人(?:住)?|就我自己|我自己(?:住)?|自己(?:一个人)?住|独居|单身|就我一个/, () => { adults ??= 1; });
  take(`(?:(?:have|with|and|har|avec|plus) )?(${small}|an?|en|ett|une?)\\s+(?:(?:small|young|little|teenage|sma) )?(kids?|child(?:ren)?|bab(?:y|ies)|toddlers?|sons?|daughters?|barn|enfants?)\\b|(?:有|带|养|和|跟)?(?:着)?(${small})个(?:小)?(?:孩子?|宝宝|娃|儿子|女儿)|(?:带|有|生了)(?:着|了)?个(?:小)?(?:孩子?|宝宝|娃)|(?:孩子|小孩)(${small})个`, (m, words) => { children += numberOf(m[1] ?? m[3] ?? m[4] ?? "one") ?? 1; aim("family", .8, words); });
  if (whole != null && children && added) whole += children;
  else if (whole == null && children) whole = (adults ?? (/\bwe\b|\bour\b|我们/.test(t.text) ? 2 : 1)) + children; else whole ??= passing && (now.people ?? 0) > 2 ? undefined : adults;
  if (whole && whole <= 12) add({ do: "people", count: whole });
  const belongs = new Set(now.belongsTo), join = (group: Access["only"][number], how: Manner) => how === "no" || how === "drop" ? belongs.delete(group) : belongs.add(group);
  for (const { group, re } of groups) take(re, (_, __, { how }) => { join(group, how); });
  take(/\b(?:im |i am |aged? |jag ar |jai )?(\d\d) ?(?:years? old|yo\b|ar gammal|ans|anos)\b|\b(?:im|i am) (\d\d)\b(?! ?(?:min|m2|k\b|kr))|(\d\d)岁|\bunder (?:26|30)\b(?= |$)(?! ?(?:min|m2|k\b|sq))/, m => { const age = Number(m[1] ?? m[2] ?? m[3] ?? 25); if (age <= 25) join("youth", "plain"); else if (age >= 65) join("seniors", "plain"); });
  if ([...belongs].sort().join() !== [...now.belongsTo].sort().join()) add({ do: "belongsTo", groups: [...belongs] });

  /* money */
  // What someone earns is not a wish. It is read first so that it cannot be mistaken for a budget. Where homes have income limits
  // it says which ones they may apply for. Elsewhere it is forgotten.
  const earnings = [incomeAfter, income, incomeYearly].filter(re => t.text.search(re) >= 0), money_ = `(?:(${unit})\\s*)?(${amount})${notMoney}\\s*(k\\b|tusen|thousand|t ?kr|tkr|laxar|mille\\b|million(?:s|er)?|millon(?:es)?|miljon(?:er)?|mn\\b|m\\b)?\\s*(?:of )?(${unit})?${per}`;
  // "No, 5200 a month" corrects what was said last. When that was an income, or when an income is all there is or lies nearer, the amount is one too.
  const corrected = earnings.length ? undefined : new RegExp(`^(?=.*(?:${correcting}))(?:[\\s,.:;!?]|${correcting}|\\b(?:it|its|is|that|thats|make|should be|more like|about|i|we|earn|the|of|meant|mean|to say)\\b|是|应该|大概|约)*${money_}(?:[\\s.,!?]|\\b(?:together|in total|combined)\\b|一共|了|吧|才对)*$`).exec(t.text);
  if (earnings.length || corrected) {
    // "My wife earns 40k and I earn 30k" is one household, so two people who earn are added up.
    const earned: number[] = [];
    for (const re of earnings) take(re, m => { const each = incomeOf(m[0], place); if (each) earned.push(each); });
    let year = earned.length ? two ? earned.reduce((sum, each) => sum + each, 0) : earned[earned.length - 1] : undefined;
    if (corrected) {
      const before = last && statesIncome(last) ? incomeOf(new RegExp(income.source + "|" + incomeAfter.source + "|" + incomeYearly.source, "i").exec(understood(last))?.[0] ?? "", market) : undefined, was = brief.income ?? before, value = incomeOf(corrected[0], place), far = (a: number, b: number) => Math.abs(Math.log(a / b));
      if (was && value && (now.budget ? far(value, was) < far(value, now.budget.amount * 12) : far(value, was) < Math.log(2.5))) { year = value; take(new RegExp(money_), () => {}); }
    }
    if (year && (place.id !== market.id || homes?.some(h => h.access.income?.length))) add({ do: "income", year }); else if (year || earnings.length) steps.push(forgetting[lang]);
  }
  // What they pay today is a story too. A limit in the same breath, "9000 now, max 11 000", stays to be read.
  const roughly = "(?:(?:is|are|of|around|about|roughly|only|just) )*";
  take(`\\b(?:${today},? (?:(?:i|we|jag|vi) ${paying}|paying|pago|pagamos)|(?:i|we|jag|vi) ${today} ${paying}|(?<!\\b(?:can|could|will|would|should|shall|may) )(?:i|we|jag|vi) ${paying} ${today}|(?:(?:my|our|the) )?(?:current|present) rent|(?:(?:my|our|the) )?rent (?:actuel|actual|${today})|(?:my|our) rent (?:is|are) ${today}) ${roughly}${money_}(?! *(?:or less|max|at most))|(?<!\\b(?:can|could|will|would|should|shall|may) )\\b(?:(?:i|we|jag|vi) ${paying}|pago|pagamos|(?:my|our) rent) ${roughly}${money_},? ${today}\\b`
    + `|(?:${todayZh}(?:我们?|的|每个?月|一个月|是|就|都|还|要)*(?:付|交|花|房租|租金|月租金?)|(?:房租|租金|月租金?)${todayZh})(?:是|要|付|交|花|每个?月|一个月|大概|大约|差不多|[:：])*${money_}(?! *(?:以内|以下|之内|内|封顶|最多))`, () => false);
  const spent = about ? costOf(about, place, now.goTo).total : undefined, current = now.budget?.amount;
  const budget = (value: number, words: string) => add({ do: "budget", amount: Math.round(value), said: words });
  take(/\b(?:no (?:budget|price|money) limit|money (?:is no object|doesnt matter)|(?:forget|ignore|drop|remove) (?:the |my )?(?:budget|price|rent)|(?:any|whatever) (?:price|budget)|(?:the )?(?:budget|price|rent) (?:doesnt matter|is flexible|does not matter|is not important))\b|(?:不限|(?:不用|不要|不必|别|不)管|不考虑)(?:预算|价格|价钱|租金)|(?:预算|价格|价钱|租金)(?:不限|无所谓|不重要|不是问题|随意)|钱不是问题|(?:没有|没|不设)预算(?:限制|上限)?/, () => add({ do: "budget", amount: null, said: "" }));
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
  take(`(?:预算|再)?(?:可以)?(?:再)?(?:加|(?<!最|至|差不)多(?:花|付)?|涨|提高|增加|调高)(?!到|至)(?:个)?\\s*${money_}`, step(1));
  take(`${money_}\\s*(?:more|extra)\\b`, step(1));
  take(`(?:便宜|减|少|降)(?!到|至)(?:个)?\\s*${money_}`, step(-1));
  take(`(?:lower|decrease|reduce|cut) (?:it |my |the |budget )*by\\s*${money_}|${money_}\\s*(?:cheaper|less(?! than)|billigare)\\b`, (m, words) => step(-1)(m[2] ? m : Object.assign([...m], { 1: m[5], 2: m[6], 3: m[7], 4: m[8] }) as unknown as RegExpMatchArray, words));
  const cap = "(?:(?:the |my |our )?(?:absolute |upper )?(?:most|limit|ceiling)(?: (?:i|we) (?:can|could|want to|will) (?:pay|spend|afford|do))?|(?:my |our |the |a |min |mon )?(?:max(?:imum)? )?(?:budget(?:en)?|rent|hyran?|loyer|price)|under|below|up to|at most|max(?:imum)?|less than|no more than|not (?:more than|over|above)|cheaper than|can (?:pay|spend|afford)|pay|spend|afford|raise(?: \\w+)* to|upp till|hogst|enintaan|korkeintaan|alle|budjetti|vuokra|moins de|jusqua|maximum|低于|最多|不超过|不高于|不要超过|不能超过|别超过|小于|控制在|月租金?|租金|房租|预算|价格|每?个?月|总价|房价|花|付)";
  take(`(?:(${cap})\\s*(?:(?:is|of|=|:|about|around|roughly|en|pa|ar|est|de|to|now|really|${cap}|是|在|为|大概|大约|差不多|约|到|改成|改到|改为|加到|提高到|调到|降到|只有|只?(?:能|可以|想)|上限|最高)\\s*)*)?(?:(?:between|from|mellan|entre)\\s*)?(?:(?:${unit})?\\s*(?:${amount})\\s*(?:k\\b)?\\s*(?:${unit})?\\s*(?:~|to|and|och|a|et|到|至)\\s*)?${money_}(?!\\d)(?:\\s*(?:以内|以下|之内|内|左右|上下|封顶|max(?:imum)?|at most|tops|or less|all in|total|(?:is |as )?(?:the |my |our )?(?:absolute |upper )?(?:most|limit|max(?:imum)?|ceiling)\\b(?: (?:i|we) (?:can|could|want to|will) (?:pay|spend|afford|do))?))*`, (m, words, { how }) => {
    const cued = Boolean(m[1]), sign = m[2] ?? m[5], scale = m[4], raw = m[3], plainNumber = !cued && !sign && !scale && !/[万千百]/.test(raw);
    const head = t.text.slice(Math.max(0, m.index! - 14), m.index), tail = t.text.slice(m.index! + m[0].length, m.index! + m[0].length + 4);
    if (/(?:built|since|after|before|newer than|byggt|from)\s*$/.test(head) && /^(?:19|20)\d\d$/.test(raw) || /^\s*年/.test(tail)) { aim("condition", .7, words); return; }
    if (/(?:over|above|at least|more than|minst|plus de|高于|至少)\s*$/.test(head) && how !== "no") return false;
    const value = worth(sign, raw, scale, m[0], cued); if (value == null || (plainNumber && value < 400) || value < 50) return false;
    budget(value, words);
  });
  // They cannot pay more, so what they said stays.
  take(/\b(?:cant|cannot|can not|could ?nt|could not|wont|will not|dont want to) (?:pay|spend|afford|go|stretch)(?: (?:any|a (?:bit|cent|penny|krona|dollar|euro)))? (?:more|higher|further|up)\b(?! than)|不(?:能|可以?|想)(?:再)?(?:多(?:付|花|出|加)?|加|涨|提高|增加)(?:一?点|预算)*(?:了)?/, () => {});
  const less = (words: string) => {
    const base = spent != null ? Math.min(spent, current ?? Infinity) : current;
    if (base) budget(nice(base * .9), words); else aim("value", .8, words);
  };
  take(/\b(?:(?:a (?:bit|little) |much |something |anything |even )?(?:cheaper|less expensive|billigare|moins cher|halvempi)(?: (?:ones?|options?|please|than this(?: one)?))?|(?:thats |its |this (?:one )?is |way |much |still )?(?:too|so) (?:expensive|pricey|much(?: money)?)|(?:too )?expensive|for dyrt?|trop cher|cant afford (?:it|this|that)|(?:cant|cannot|can not) (?:pay|spend|afford) (?:that|so|as|this) much|over (?:my |our )?budget|(?:lower|reduce|decrease) (?:the |my )?(?:budget|price|rent))\b|(?:再|更|稍微)?便宜(?:一?点儿?|一?些)(?:的)?|更便宜(?:的)?|(?:这(?:个|套)?)?(?:还是)?(?:太|有点|有些)贵(?:了)?|贵了|超(?:出)?预算(?:了)?|(?:预算)?(?:降|低)一?点/, (m, words) => /cheap|less exp|billig|moins|halvem|便宜/.test(m[0]) && (weighed[0].test(t.text.slice(0, m.index)) || weighed[1].test(t.text.slice(m.index! + m[0].length))) || tongue === "en" && weighed[0].test(t.text.slice(0, m.index)) ? false : less(words));
  take(/\b(?:(?:i |we )?(?:can|could) (?:pay|spend|go|afford|stretch)(?: (?:a )?(?:bit|little))?(?: (?:more|higher|further|up))|(?:can |could )?stretch(?: it)?(?: a (?:bit|little))?|(?:raise|increase|up) (?:the |my |our )?budget(?: a (?:bit|little))?|spend (?:a (?:bit|little) )?more|hoj budgeten)\b|(?:把)?预算(?:可以)?(?:再)?(?:高|加|多|拉高|调高|提高|增加|放宽)(?:一?点|一?些)?|(?:拉高|调高|提高|增加|放宽)(?:一?点|一?些)?预算|(?:贵|多花)(?:一?点|一?些)(?:也|都)?(?:行|可以|没关系)|可以(?:再)?(?:多花|多付|贵|多|加|高)(?:一?点|一?些)/, (_, words, { how }) => { if (how === "no") return; if (!now.budget) return false; budget(nice(now.budget.amount * 1.1), words); });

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
  const nouns: [RegExp, Must["key"] | AimId][] = [[/\brooms?\b|房间数/, "rooms"], [/\bsize\b|面积|坪数/, "size"], [/\b(?:area|location|neighbou?rhood)\b|地段|区域|位置/, "area"], [/\bfloor\b|楼层/, "floor"], [/\bcommute\b|\bdistance\b|通勤(?:时间)?|距离/, "commute"], [/\b(?:queue(?:ing)?|waiting)(?: time)?\b|排队(?:时间)?/, "queue"]];
  for (const [re, key] of nouns) { const text = t.text; for (const m of text.matchAll(flat(re))) if (manner(text, m.index!, m.index! + m[0].length).how === "drop") { t = t.cut(m.index!, m.index! + m[0].length); if (must(key as Must["key"])) add({ do: "dropMust", key: key as Must["key"] }); if (key === "area" && must("notArea")) add({ do: "dropMust", key: "notArea" }); if (key === "commute" && now.aims.some(a => a.id === "commute")) add({ do: "dropAim", id: "commute" }); break; } }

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
    // "Which one is quiet at night?" asks for what they already want, and does not make it matter less.
    if (manners === "plain" && old && old.weight >= weight && /^[^.!?。！？]*[?？]/.test(t.text.slice(match.index! + match[0].length))) return;
    const standIn = id === "light" && windows.test(match[0]), literal = standIn && (insisted(words) || (how === "plain" && /^\s*(?:no|nej|non|不|不是)\s*[,，]/.test(t.text) && old != null && windows.test(normalize(old.said))));
    aim(id, literal ? 1 : weight, words, literal ? "literal" : cue.mode);
    if (id === "pets") add({ do: "must", must: { key: "feature", feature: "pets", want: true, said: words } });
  });

  // "Is the Bronx cheaper? Show me one." Homes there are shown when some fit. With none it stays a question.
  for (const { names, said, ranges } of askedOf) {
    const there: Change = { do: "must", must: { key: "area", names, said } };
    if (shown && names.length && homes && place.id === market.id && search(factsOf(homes, market), apply(now, [there]), Date.now()).order.length) add(there); else lost.push(ranges);
  }

  /* what is left */
  for (const words of rest(t.text, tongue)) {
    const typed = t.text.slice(words[0], words[1]), close = typed.length >= 6 && !/[\u4e00-\u9fff]/.test(typed) ? [...local.by].find(([name]) => name.length >= 6 && distance(name, typed) <= (typed.length >= 9 ? 2 : 1)) : undefined;
    if (close?.[1].area && refusing.test(t.text.slice(Math.max(0, words[0] - 80), words[0]).split(clause).pop()!)) { leaveOut([close[1]], said(t.ranges(...words))); steps.push(readAs(typed, areaOf(close[1]), lang)); }
    else if (close?.[1].area && !must("area")) { add({ do: "must", must: { key: "area", names: [areaOf(close[1])], said: said(t.ranges(...words)) } }); steps.push(readAs(typed, areaOf(close[1]), lang)); }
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
    case "must": { const { must } = change; if (must.key === "notArea") { const all = and(must.names, lang); return spaced({ en: `Leaving out ${all}`, "zh-Hans": `排除：${must.names.join("、")}`, "zh-Hant": `排除：${must.names.join("、")}`, fr: `J’écarte\u00a0: ${all}`, es: `Descarto: ${all}` }[lang]); } const what = lang === "en" && must.key === "rooms" && must.min != null && must.max == null ? `${roomsLabel(must.min, market, lang)} or more` : mustLabel(must, market, lang), plainly = must.key === "area" ? what : lower(what); return { en: `Checking ${what}`, "zh-Hans": `筛选：${what}`, "zh-Hant": `篩選：${what}`, fr: `Je vérifie\u00a0: ${plainly}`, es: `Compruebo: ${plainly}` }[lang]; }
    case "aim": { const said = quoted(change.aim.said, lang), by = knowledge[change.aim.id].decides[lang]; return { en: `Reading ${said} as ${by}`, "zh-Hans": `把${said}换成能衡量的：${by}`, "zh-Hant": `把${said}換成能衡量的：${by}`, fr: `${said}\u00a0: je mesure ${by}`, es: `${said}: mido ${by}` }[lang]; }
    case "goTo": { if (!change.place) return undefined; const to = change.place.name; return { en: `Measuring trips to ${to}`, "zh-Hans": `计算到 ${to} 的时间`, "zh-Hant": `計算到 ${to} 的時間`, fr: `Je mesure les trajets jusqu’à ${to}`, es: `Mido los trayectos hasta ${to}` }[lang]; }
    case "dropAim": { const what = aimLabel({ id: change.id }, brief.goTo, lang); return { en: `Letting go of ${lower(what)}`, "zh-Hans": `不再考虑${what}`, "zh-Hant": `不再考慮${what}`, fr: `Je ne tiens plus compte de\u00a0: ${lower(what)}`, es: `Dejo de contar con: ${lower(what)}` }[lang]; }
    default: return undefined;
  }
}

/* ---------------------------------------------------------------- words that carry nothing */

const filler = new Set((
  "doesnt isnt arent wont fine a an the i id im ive we were wed weve my our us you your me he she they it its this that these those there theres here use using one ones some something anything everything anywhere everywhere elsewhere except any all is are am be been being was will would could should can cant do does dont did have has had get got give show find search look looking want wants wanted need needs like love prefer hope hoping try think guess mean means please thanks thank hi hello hey ok okay yes no nope not actually instead rather well so then now today just only also too as at in on of for from to with without by into within than and or but if because since while when where which who what how why "
  + "haluan etsin asunto asunnon ja kanssa jossa lahella noin kuukausi kuussa kk vuokralla on olla ei "
  + "home homes house houses flat flats apartment apartments place places property properties condo unit building housing room rooms live living move moving moved stay new nice good great best better perfect really very quite pretty bit little lot lots more less much many most least enough max maximum minimum min about around roughly approximately under over up down per month monthly year week rent budget price cost important matters matter possible ideally preferably maybe least option options thing things kind sort own other another make change changes keep add set go going let lets see still even back again forget never mind drop remove ignore skip near close area areas neighbourhood neighborhood location town size bedroom bedrooms quite somewhere already ideally else example essential crucial key priority needed necessary required must definitely nothing "
  + "overallt bo flytta hyran far ska jag vi vill ha en ett och med i pa till for som ar det den de inte utan nara hogst minst max lagenhet lagenheten lagenheter bostad bostader rum kvm soker letar efter behover onskar garna helst kr kronor manad manaden per om att har kan mig oss min mitt vara bra nagot tack hej hyra ligger omkring runt mycket valdigt "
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
