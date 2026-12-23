/** The joints of a sentence that every language makes in its own way: lists, quotes, numbers, a French "d'". */
import { isChinese, numbers, type Lang, type Say } from "./index";

/** A sentence with blanks. One function for each language, because word order, gender and number differ. */
export type Tell<A extends unknown[]> = Record<Lang, (...args: A) => string>;

const plain = new Map<string, Intl.NumberFormat>(), rules = new Map<Lang, Intl.PluralRules>();
/** A number the way the reader writes it. Formatters are kept, because the engine writes thousands of them while a slider moves. */
export function number(value: number, lang: Lang, digits = 0) {
  const key = lang + digits; if (!plain.has(key)) plain.set(key, new Intl.NumberFormat(numbers[lang], { maximumFractionDigits: digits }));
  return plain.get(key)!.format(value);
}
/** The same words as `count`, for places that count hundreds of times. */
export function counted(lang: Lang, n: number, one: string, many: string) {
  if (!rules.has(lang)) rules.set(lang, new Intl.PluralRules(lang));
  return `${number(n, lang, 3)} ${rules.get(lang)!.select(n) === "one" ? one : many}`;
}

/** Chinese keeps a space next to Latin letters and digits. For names that may be written in either. */
export const spaced = (text: string) => text.replace(/([\u4e00-\u9fff])(?=[\p{Script=Latin}\d$€£])/gu, "$1 ").replace(/([\p{Script=Latin}\d$€£%²])(?=[\u4e00-\u9fff])/gu, "$1 ");
const join = (items: string[], lang: Lang, words: Say) => {
  if (items.length < 2) return items.join("");
  const end = items[items.length - 1], start = items.slice(0, -1); let word = words[lang];
  if (isChinese(lang)) return spaced(start.join("、") + word + end);
  // Spanish says "e" and "u" where "y" and "o" would run into the same vowel.
  if (word === "y" && /^h?i(?!e)/i.test(end)) word = "e"; else if (word === "o" && /^h?o/i.test(end)) word = "u";
  return `${start.join(", ")} ${word} ${end}`;
};
export const and = (items: string[], lang: Lang) => join(items, lang, { en: "and", "zh-Hans": "和", "zh-Hant": "和", fr: "et", es: "y" });
export const or = (items: string[], lang: Lang) => join(items, lang, { en: "or", "zh-Hans": "或", "zh-Hant": "或", fr: "ou", es: "o" });
const quotes: Tell<[text: string]> = { en: t => `“${t}”`, "zh-Hans": t => `“${t}”`, "zh-Hant": t => `「${t}」`, fr: t => `«\u00a0${t}\u00a0»`, es: t => `«${t}»` };
/** Words somebody typed, or a model wrote, set like the rest: round apostrophes, the quotes of the language, and a number on the same line as its unit. */
export function typeset(text: string, lang: Lang) {
  const set = text.replace(/(\p{L})'(?=\p{L})/gu, "$1’").replace(/(?<=\d ?)m2\b/g, "m²").replace(/"([^"]*)"/g, (_, words: string) => quotes[lang](words)).replace(/(?<=\d) (?=(?:h|m|km|min|m²|sq ft|小[时時]|分[钟鐘]|公里|公尺|米|平方[英公呎米尺])(?![\p{Script=Latin}²]))/gu, "\u00a0");
  return lang === "fr" ? set.replace(/ (?=[:;?!%»])|(?<=«) /g, "\u00a0") : set;
}
export const quoted = (text: string, lang: Lang) => quotes[lang](typeset(text, lang));

/** French "de" before a name: "de KTH", "d’Uppsala", and "de University of Alberta", which starts with the sound of "you". */
export const de = (name: string) => /^(?:(?!uni)[aeiouyàâäåéèêëîïôöùûüœ]|helsinki)/i.test(name) ? `d’${name}` : `de ${name}`;
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** For the middle of a sentence. An abbreviation such as KTH keeps its capitals. */
export const lower = (text: string) => /^\p{Lu}(?:[\p{Ll}\s'’]|$)/u.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
