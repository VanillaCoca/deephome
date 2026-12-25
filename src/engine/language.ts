/**
 * Which language a sentence is in, and the one form in which it is read. Chinese is folded to Simplified. French and
 * Spanish become the English of the patterns, phrase by phrase, and every word still points at what was typed.
 */
import { normalize, Traced } from "../catalog/trace";
import type { Lang } from "../i18n";
import { chineseOf, hasChinese, toSimplified } from "../i18n/chinese";
import { french, frenchFiller } from "./french";
import { spanish, spanishFiller } from "./spanish";

/** What a sentence is written in. Swedish is read, and answered in the language of the page. */
export type Tongue = "en" | "zh" | "fr" | "es" | "sv";

/**
 * One character for one: Simplified Chinese, and a space after an elided French letter, "l'ascenseur" to "l ascenseur".
 * Without its accent the wooden floor "parqué" would be a park, so it gets another letter.
 */
export const fold = (text: string) => toSimplified(text).replace(/(?<=parqu)é(?!\p{L})/giu, "t").replace(/(?<![\p{L}'’])((?:jus|lors|puis|quel)?qu|aujourd|[cdjlmnst])['’](?=\p{L})/giu, "$1 ");
/** Any words, ready for a pattern without accents and capitals. */
export const plain = (text: string) => normalize(fold(text.normalize("NFKC")));

/* ---------------------------------------------------------------- which language */

/** Words that settle it, and words that only lean, because lists and labels borrow them. */
const tells: Record<Exclude<Tongue, "zh">, [sure: RegExp, leaning: RegExp]> = {
  en: [/\b(?:the|with|near|want|and|for|to|under|quiet(?:er)?|bright(?:er)?|my|of|is|are|not|need|cheap(?:er)?|we|i|im|big(?:ger)?|it|this|that|too|more|less|than|within|without|close|looking|live|work|have|what|why|how|does|doesnt|dont|sunny|forget|at|least|our|you|be|can|or|but|where|expensive|a bit|years?|income|salary|earn|avoid|adults?|kids?|included|deadline)\b/g, /\b(?:in|no|rooms?|bedrooms?|flat|apartment|homes?|house|windows?|sun(?:light)?|light|me|balcony|lift|elevator|rent|month|floor|dogs?|cats?|high|view|water|school|safe|area)\b/g],
  fr: [/\b(?:au (?:plus|moins)|je|j|nous|avec|sans|cherch(?:e|ons)|pour|pas|les|des|du|et|est|une|dans|pres|moins|tres|trop|lumineu(?:x|se)|calmes?|ascenseur|logement|etage|loyer|mois|veux|voudrais|jusqu|fenetres?|ensoleillee?|chere?|oubliez?|mon|ma|notre|ou|aux|qui|pourquoi|combien|au|proche|quartier|chambres|couronnes|bruyant|sombre|plutot|quelque|rez|travaille|grandes?(?= fenetres?)|d|l|n|qu|meuble|chien|chat|enfants?|besoin|soleil|finalement|jardin|importe|prix|recommenc\w+|coute|plusieurs|bruit|travail|immeubles?|etage|pieces? et|mieux|vite|rapidement|serait|aimerais|peux|pouvons|salle|supermarche|velo|meubles|gagn(?:e|ons)|lave|cote|loin|ecole|lumiere|sympa|vue|ouest|sud|proximite|surtout|jamais|rien|cave|louer|metres|carres|animaux|acceptes|aussi|encore|sera|compris|charges|comprises|tout|cher|teletravail\w*|traversant|endroit|evit(?:er|ez|e|ons)|sauf|partout|habiter|vivre|hors|ailleurs|peut|veut|adultes?|bebe|finlande|suede|norvege|ici|acheter|budget de|bien|maison)\b/g, /\b(?:un|la|le|de|a|en|pieces?|chambre|appartement|balcon|plus|terrasse|que|metro|animaux|maison|parc|seule?|budget max)\b/g],
  es: [/\b(?:como (?:mucho|maximo|minimo)|busc(?:o|amos)|quiero|queremos|con|sin|para|el|los|las|una|del|cerca|menos|mas|muy|piso|vivienda|luminos[oa]s?|tranquil[oa]s?|barat[oa]s?|y|al|mes|coronas|hasta|ventanas?|ventanales|ascensor|alquiler|necesit(?:o|amos)|somos|soy|tengo|tenemos|mi|por|olvida|esta|este|ruidos?|oscur[oa]|trabaj(?:o|amos)|caro|cuanto|cuesta|planta|maximo|minimo|presupuesto|grandes|perro|gato|ninos|hijos|pero|prefiero|zona|barrio|sol(?= )|luz|segur[oa]|mascotas?|amueblado|dormitorios|jardin|trastero|quita|centro|minutos|mejor|empez\w+|empecemos|nuevo|nueva|precio|importa|calle|lavadora|garaje|plaza|bajo|bien|algo|podemos|puedo|pagar|gan(?:o|amos)|vistas|terraza|cuanto antes|pronto|sitio|tren|parque|colegio|igual|antes|vivir|vivo|sueldo|comprar|alquilar|tarde|manana|silencio\w*|espacio\w*|orientacion|demasiad[oa]|pequen[oa]s?|evit(?:a|ar|o|amos)|gustan?|excepto|salvo|fuera|lejos|cualquier|adultos?|bebe|cambia|sigue|tambien|aun|teletrabaj\w+|dias|semana|incluidos?|suecia|finlandia|metros|cuadrados|aqui|oeste|reformad[oa]|moderno)\b/g, /\b(?:un|la|de|a|en|no|que|habitacion(?:es)?|balcon|terraza|apartamento|estudio|metro|parque|es|me)\b/g],
  sv: [/\b(?:och|ett|med|jag|vill|hogst|lagenhet(?:er)?|rok|nara|ar|inte|ljust?|tyst|lugnt?|kronor|manaden|balkong|hiss|billigare|utan|minst|tvaa?|trea|etta|hund|soker|behover|garna|som|pa|kok|billig|rum|ingar|kotid|undvik|overallt|vuxna|barn)\b/g, /\b(?:till|ha|vi|en|max|per|det)\b/g],
};
const hints: Record<Exclude<Tongue, "zh">, RegExp> = { en: /(?!)/, fr: /[çœèêùâîû]/i, es: /[ñ¿¡]|[áíóú]/i, sv: /å/i };
/** The language of a sentence, or `given` when it could be any: "12 000 kr, KTH" and "2 rooms" are no reason to change. */
export function languageOf(text: string, given: Lang = "en"): { tongue: Tongue; lang: Lang } {
  if (hasChinese(text)) return { tongue: "zh", lang: chineseOf(text, given) };
  const words = plain(text), own = given === "fr" || given === "es" ? given : "en";
  const score = (key: Exclude<Tongue, "zh">) => (words.match(tells[key][0])?.length ?? 0) * 2 + (words.match(tells[key][1])?.length ?? 0) + (hints[key].test(text) ? .5 : 0);
  const [first, second] = (["en", "fr", "es", "sv"] as const).map(key => ({ key, points: score(key) })).sort((a, b) => b.points - a.points || Number(b.key === own) - Number(a.key === own));
  if (!first.points) return { tongue: own, lang: given };
  return { tongue: first.key, lang: first.key !== "sv" && first.points >= 2 && first.points > second.points ? first.key : given };
}

/* ---------------------------------------------------------------- numbers in words */

const count = (words: string) => Object.fromEntries(words.split(" ").map(pair => { const [word, value] = pair.split(":"); return [word, Number(value)]; }));
const numerals: Record<Exclude<Tongue, "zh">, Record<string, number>> = {
  en: count("one:1 two:2 three:3 four:4 five:5 six:6 seven:7 eight:8 nine:9 ten:10 eleven:11 twelve:12 thirteen:13 fourteen:14 fifteen:15 sixteen:16 seventeen:17 eighteen:18 nineteen:19 twenty:20 thirty:30 forty:40 fifty:50 sixty:60 seventy:70 eighty:80 ninety:90 hundred:100 thousand:1000"),
  fr: count("deux:2 trois:3 quatre:4 cinq:5 six:6 sept:7 huit:8 neuf:9 dix:10 onze:11 douze:12 treize:13 quatorze:14 quinze:15 seize:16 vingt:20 vingts:20 trente:30 quarante:40 cinquante:50 soixante:60 cent:100 cents:100 mille:1000"),
  es: count("dos:2 tres:3 cuatro:4 cinco:5 seis:6 siete:7 ocho:8 nueve:9 diez:10 once:11 doce:12 trece:13 catorce:14 quince:15 dieciseis:16 diecisiete:17 dieciocho:18 diecinueve:19 veinte:20 veintiun:21 veintiuno:21 veintidos:22 veintitres:23 veinticuatro:24 veinticinco:25 veintiseis:26 veintisiete:27 veintiocho:28 veintinueve:29 treinta:30 cuarenta:40 cincuenta:50 sesenta:60 setenta:70 ochenta:80 noventa:90 cien:100 ciento:100 doscientos:200 doscientas:200 trescientos:300 trescientas:300 cuatrocientos:400 cuatrocientas:400 quinientos:500 quinientas:500 seiscientos:600 seiscientas:600 setecientos:700 setecientas:700 ochocientos:800 ochocientas:800 novecientos:900 novecientas:900 mil:1000"),
  sv: count("elva:11 tolv:12 tretton:13 fjorton:14 femton:15 sexton:16 sjutton:17 arton:18 nitton:19 tjugo:20 trettio:30 fyrtio:40 femtio:50"),
};
const joiner: Record<Exclude<Tongue, "zh">, string> = { en: "(?: and| a)?", fr: "(?: et)?", es: "(?: y)?", sv: "" };
const numeral = Object.fromEntries((Object.keys(numerals) as Exclude<Tongue, "zh">[]).map(tongue => {
  const words = Object.keys(numerals[tongue]).sort((a, b) => b.length - a.length).join("|");
  return [tongue, new RegExp(`(?<!\\d ?)\\b(?:a (?=hundred|thousand))?(?:${words})(?:${joiner[tongue]} (?:${words}))*\\b`, "g")];
})) as Record<Exclude<Tongue, "zh">, RegExp>;
/** "Douze mille cinq cents" is 12500. English keeps its words up to ten, which the patterns know as words. */
function digits(words: string, tongue: Exclude<Tongue, "zh">) {
  let total = 0, section = 0;
  for (const word of words.replace(/quatre vingts?/g, "quatrevingt").split(" ")) {
    const value = word === "quatrevingt" ? 80 : numerals[tongue][word]; if (value == null) continue;
    if (value === 1000) { total += (section || 1) * 1000; section = 0; } else if (value === 100) section = (section || 1) * 100; else section += value;
  }
  return total + section;
}

/** Every number that a text without accents writes in words, in any of the languages. */
export const numbersInWords = (text: string) => (["en", "fr", "es"] as const).flatMap(tongue => [...text.matchAll(numeral[tongue])].map(match => digits(match[0], tongue)));

/* ---------------------------------------------------------------- phrases */

type Shape = [pattern: RegExp, words: (match: RegExpMatchArray) => string];
const nth: Record<string, number> = count("premier:1 premiere:1 second:2 seconde:2 deuxieme:2 troisieme:3 quatrieme:4 cinquieme:5 sixieme:6 septieme:7 huitieme:8 neuvieme:9 dixieme:10 primer:1 primera:1 primero:1 segundo:2 segunda:2 tercer:3 tercera:3 tercero:3 cuarto:4 cuarta:4 quinto:5 quinta:5 sexto:6 sexta:6 septimo:7 septima:7 octavo:8 octava:8 noveno:9 novena:9 decimo:10 decima:10");
const th = Object.keys(nth).sort((a, b) => b.length - a.length).join("|"), floor = (raw: string) => `floor ${nth[raw] ?? parseInt(raw)}`;
/** What a word for a word cannot do: floors, hours and how many people. */
const shapes: Record<"fr" | "es", Shape[]> = {
  fr: [
    [/\bneuf(?= (?:mille|cents?|pieces?|chambres?|min|mn|minutes?|personnes?|m2|euros?|couronnes?)\b)/g, () => "9"], [/\bneu(?:f|ve)s?\b/g, () => "recent"],
    [/\b(?:une |1 )?demi(?:e)? heure\b/g, () => "30 min"], [/\b(?:trois|3) quarts d heure\b/g, () => "45 min"], [/\b(?:un )?quart d heure\b/g, () => "15 min"], [/\b(?:une |1 ?)h(?:eure)?(?: et demie| ?30)\b/g, () => "90 min"], [/\b(?:une heure|1 ?h(?:eure)?)\b/g, () => "60 min"],
  ],
  es: [
    [/\bmedia hora\b/g, () => "30 min"], [/\b(?:tres|3) cuartos de hora\b/g, () => "45 min"], [/\b(?:un )?cuarto de hora\b/g, () => "15 min"], [/\b(?:(?:una|1) )?hora y media\b/g, () => "90 min"], [/\b(?:una|1) (?:hora|h)\b/g, () => "60 min"],
  ],
};
const later: Record<"fr" | "es", Shape[]> = {
  fr: [
    [new RegExp(`\\b(?:(\\d+)(?:er|ere|eme|ieme|e|nd|nde)?|(${th})) etage(?: (?:ou|et) (?:plus(?: haut)?|au dessus|au dela)| minimum| mini| min| au moins)?\\b`, "g"), m => floor(m[1] ?? m[2])],
    [/\b[tf](\d) (?:ou|et|a) [tf](\d)\b/g, m => `${m[1]} to ${m[2]} pieces`],
    [/\b([1-9]|un|une) adultes?\b/g, m => `${Number(m[1]) || 1} adults`], [/\b(?:(?:nous sommes|on est|on sera|nous serons|on serait|nous) |(?:pour|a) (?=[2-6] *(?:$|[,.;!]|dans|avec|et|personnes)))([1-9])(?: personnes?)?\b(?! ?(?:min|m2|pieces|chambres|adults|k\b|\d))/g, m => `${m[1]} people`], [/\b([1-9]) personnes\b/g, m => `${m[1]} people`],
  ],
  es: [
    [new RegExp(`\\b(?:(\\d+)\\.?(?:a|o|er|ra|ro|da|do|ta|to|va|vo|na|no)?|(${th})) (?:planta|piso)(?: (?:o|y) (?:mas(?: alt[oa]| arriba)?|superior(?:es)?)| en adelante| para arriba| hacia arriba| minimo| como minimo)?\\b`, "g"), m => floor(m[1] ?? m[2])],
    [/\b(?:planta|piso) (\d{1,2})(?: (?:o|y) (?:mas(?: alt[oa]| arriba)?|superior(?:es)?)| en adelante| para arriba| hacia arriba| minimo| como minimo)?\b(?! ?(?:hab|dorm|cuart|amb|recam|m2|mil|min|[.,]?\d))/g, m => floor(m[1])],
    [/\b([1-9]|un|una) adult[oa]s?\b/g, m => `${Number(m[1]) || 1} adults`], [/\b(?:somos|seremos|estamos|vivimos|viviremos|para) ([1-9])(?: personas?)?\b(?! ?(?:hab|dorm|cuart|amb|recam|min|m2|mil|adults|k\b|\d))/g, m => `${m[1]} people`], [/\b([1-9]) personas\b/g, m => `${m[1]} people`],
  ],
};
function dictionary(table: string): (t: Traced) => Traced {
  const rows = table.trim().split("\n").map(line => { const at = line.indexOf(" = "); return [line.slice(0, at), line.slice(at + 3)]; });
  const re = new RegExp(`\\b(?:${rows.map(([, pattern]) => `(${pattern})`).join("|")})\\b`, "g");
  return t => t.reword(re, match => rows[match.findIndex((group, i) => i > 0 && group != null) - 1][0]);
}
const phrases = { fr: dictionary(french), es: dictionary(spanish) };
/** Words of Taiwan and Hong Kong where the patterns know another one, already folded. */
const elsewhere: [RegExp, string][] = [
  [/有没有|有无|有冇/g, "有"], [/能不能/g, "能"], [/可不可以/g, "可以"], [/要不要/g, "要"], [/会不会/g, "会"], [/是不是/g, "是"], [/想不想/g, "想"],   [/毛小孩|毛孩子?/g, "宠物"], [/甚么|咩/g, "什么"], [/点解/g, "为什么"], [/几多钱|几钱/g, "多少钱"], [/平(?:一)?啲|平D|平少少/gi, "便宜一点"], [/大(?:一)?啲|大D|大少少/gi, "大一点"], [/静(?:一)?啲/g, "静一点"], [/近(?:一)?啲/g, "近一点"], [/啲|嘅|嗰/g, "的"], [/唔好|唔要|唔想/g, "不要"], [/唔使|唔駛|唔驶|唔需要/g, "不需要"], [/唔/g, "不"], [/冇/g, "没有"], [/嘈/g, "吵"], [/搵/g, "找"],
  [/捷运|港铁|MRT/gi, "地铁"], [/开放式套房|开放式(?!厨)|套房|雅房/g, "单间"], [/升降机|𨋢/g, "电梯"], [/超商|便利商店|便利店|街市|全联/g, "超市"], [/小朋友/g, "孩子"], [/(?:附|连)(?:全?套)?(?:家[具俱]|家私|家电)|家[俱私]/g, "带家具"], [/露台/g, "阳台"], [/公尺/g, "米"], [/高楼(?!层)/g, "高楼层"], [/低楼(?!层)/g, "低楼层"], [/车库位|机车位/g, "车位"],
];
/** The sentence as the patterns read it. */
export function english(t: Traced, tongue: Tongue): Traced {
  // Chinese puts a space next to a name or not, so the patterns do without.
  if (tongue === "zh") return elsewhere.reduce((all, [from, to]) => all.reword(from, to), t.reword(/(?<=[\u4e00-\u9fff\ue100-\ue1ff])\s+(?=[\u4e00-\u9fff\ue100-\ue1ff\d])|(?<=\d)\s+(?=[\u4e00-\u9fff])/g, ""));
  const [first, last] = tongue === "fr" || tongue === "es" ? [shapes[tongue], later[tongue]] : [[], []];
  for (const [pattern, words] of first) t = t.reword(pattern, words);
  t = t.reword(numeral[tongue], match => { const value = digits(match[0], tongue); return tongue === "en" && value <= 10 ? match[0] : String(value); });
  for (const [pattern, words] of last) t = t.reword(pattern, words);
  return tongue === "fr" || tongue === "es" ? phrases[tongue](t) : t;
}
/** The same for a whole sentence whose words need no places in it, such as a question. */
export function understood(text: string) { const { tongue } = languageOf(text); return english(Traced.normalized(fold(text.normalize("NFKC"))), tongue).text; }

const fillers: Partial<Record<Tongue, Set<string>>> = { fr: new Set(frenchFiller.split(" ")), es: new Set(spanishFiller.split(" ")) };
export const carriesNothing = (word: string, tongue: Tongue) => fillers[tongue]?.has(word) ?? false;
