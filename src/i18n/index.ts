/** The languages of DeepHome. The engine, the product and the website all read them from here. No page or server code. */
export const langs = ["en", "zh-Hans", "zh-Hant", "fr", "es"] as const;
export type Lang = (typeof langs)[number];
/** One text in every language. A missing one is a type error, never an English word in a French page. */
export type Say = Record<Lang, string>;
/** Each language by its own name, so people find theirs whatever the page is set to. */
export const langNames: Say = { en: "English", "zh-Hans": "简体中文", "zh-Hant": "繁體中文", fr: "Français", es: "Español" };

export const isLang = (value: unknown): value is Lang => typeof value === "string" && (langs as readonly string[]).includes(value);
export const isChinese = (lang: Lang) => lang === "zh-Hans" || lang === "zh-Hant";
/** One tag as browsers write it, "zh-TW" or "fr-CA", to one of ours. */
export function langOf(tag: string): Lang | undefined {
  const [base, ...rest] = tag.toLowerCase().split(/[-_]/);
  if (base === "zh") return rest.some(part => ["hant", "tw", "hk", "mo"].includes(part)) ? "zh-Hant" : "zh-Hans";
  return isLang(base) ? base : undefined;
}
/** The best of ours for an Accept-Language header or navigator.languages. */
export function negotiate(accepted: string | readonly string[] | null | undefined): Lang {
  const wanted = typeof accepted === "string"
    ? accepted.split(",").map(part => { const [tag, q] = part.trim().split(/;\s*q=/); return { tag, q: q ? Number(q) : 1 }; }).sort((a, b) => b.q - a.q).map(x => x.tag) : accepted ?? [];
  for (const tag of wanted) { const lang = langOf(tag); if (lang) return lang; }
  return "en";
}
const forms = new Map<Lang, { rules: Intl.PluralRules; number: Intl.NumberFormat }>();
/** "1 home", "2 homes", "1 logement", "0 logement". Chinese has one form. The formatters are kept, because making one takes longer than all the rest. */
export function count(lang: Lang, n: number, one: string, many: string) {
  if (!forms.has(lang)) forms.set(lang, { rules: new Intl.PluralRules(lang), number: new Intl.NumberFormat(numbers[lang]) });
  const { rules, number } = forms.get(lang)!;
  return `${number.format(n)} ${rules.select(n) === "one" ? one : many}`;
}
/** Where numbers and dates follow the reader. Money and sizes follow the place, so they match the listing. */
export const numbers: Say = { en: "en-GB", "zh-Hans": "zh-CN", "zh-Hant": "zh-TW", fr: "fr-FR", es: "es-ES" };
const regions = new Map<Lang, Intl.DisplayNames>();
/** "Sweden", "瑞典", "Suède". */
export function countryOf({ country }: { country: string }, lang: Lang) {
  if (!regions.has(lang)) regions.set(lang, new Intl.DisplayNames([lang], { type: "region" }));
  return regions.get(lang)!.of(country) ?? country;
}
