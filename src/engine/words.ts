/**
 * How the engine and the interface write amounts, sizes, places and the plain facts of a home, in every language. Money
 * and sizes follow the place, so they match the listing. The words around them follow the reader.
 */
import type { Lang, Say } from "../i18n";
import { and, counted, number, spaced, type Tell } from "../i18n/say";
import { direction } from "../sun";
import { marketName, regionName } from "./names";
import type { Access, Home, Market } from "./types";
import { numbers } from "../i18n";

export { marketName, regionName };

/* ---------------------------------------------------------------- amounts */

const formats = new Map<string, Intl.NumberFormat>();
const format = (key: string, make: () => Intl.NumberFormat) => { if (!formats.has(key)) formats.set(key, make()); return formats.get(key)!; };
export const money = (amount: number, market: Pick<Market, "locale" | "currency">) =>
  format(market.locale + market.currency, () => new Intl.NumberFormat(market.locale, { style: "currency", currency: market.currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 })).format(Math.round(amount));
export const SQFT = 10.7639;
const feet: Say = { en: "sq\u00a0ft", "zh-Hans": "平方英尺", "zh-Hant": "平方呎", fr: "pieds carrés", es: "pies cuadrados" };
export function sizeLabel(squareMetres: number, market: Pick<Market, "sizeUnit" | "locale">, lang: Lang = "en") {
  const local = format(market.locale, () => new Intl.NumberFormat(market.locale, { maximumFractionDigits: 1 }));
  return market.sizeUnit === "sqft" ? `${local.format(Math.round(squareMetres * SQFT))}\u00a0${feet[lang]}` : `${local.format(squareMetres)}\u00a0m²`;
}
const [metreWord, kilometreWord]: Say[] = [{ en: "m", "zh-Hans": "米", "zh-Hant": "公尺", fr: "m", es: "m" }, { en: "km", "zh-Hans": "公里", "zh-Hant": "公里", fr: "km", es: "km" }];
export const metres = (m: number, lang: Lang) => m >= 950 ? `${number(m / 1000, lang, 1)}\u00a0${kilometreWord[lang]}` : `${Math.round(m / 10) * 10}\u00a0${metreWord[lang]}`;
export const hours = (h: number, lang: Lang) => number(Math.round(h * 10) / 10, lang, 1);
export const monthly = (amount: number, market: Market, lang: Lang = "en") => perMonth[lang](money(amount, market));
const perMonth: Tell<[amount: string]> = { en: a => `${a} a month`, "zh-Hans": a => `每月 ${a}`, "zh-Hant": a => `每月 ${a}`, fr: a => `${a} par mois`, es: a => `${a} al mes` };

/* ---------------------------------------------------------------- one home */

const roomWords: Record<Market["counts"], Record<Lang, [one: string, many: string]>> = {
  rooms: { en: ["room", "rooms"], "zh-Hans": ["个房间", "个房间"], "zh-Hant": ["個房間", "個房間"], fr: ["pièce", "pièces"], es: ["habitación", "habitaciones"] },
  bedrooms: { en: ["bedroom", "bedrooms"], "zh-Hans": ["间卧室", "间卧室"], "zh-Hant": ["間臥室", "間臥室"], fr: ["chambre", "chambres"], es: ["dormitorio", "dormitorios"] },
};
export const studio: Say = { en: "Studio", "zh-Hans": "单间", "zh-Hant": "開放式套房", fr: "Studio", es: "Estudio" };
/** "2 rooms" or "2 bedrooms", as they are counted there. */
export const roomsLabel = (n: number, market: Pick<Market, "counts">, lang: Lang) => counted(lang, n, ...roomWords[market.counts][lang]);
export const roomWord = (n: number, market: Pick<Market, "counts">, lang: Lang) => roomWords[market.counts][lang][n === 1 ? 0 : 1];
const ordinal = (n: number) => n === 1 ? "1er" : `${n}e`;
export const street: Say = { en: "Street level", "zh-Hans": "底层", "zh-Hant": "地面層", fr: "Rez-de-chaussée", es: "Planta baja" };
/** Floors count from the street, where Chinese would say one more, so Chinese says what it counts from. */
export const floorLabel: Tell<[floor: number]> = { en: n => `Floor ${n}`, "zh-Hans": n => `地面以上第 ${n} 层`, "zh-Hant": n => `地面以上第 ${n} 層`, fr: n => `${ordinal(n)} étage`, es: n => `Planta ${n}` };
const floorOf: Tell<[floor: number, floors: number]> = { en: (n, all) => `Floor ${n} of ${all}`, "zh-Hans": (n, all) => `地面以上第 ${n} 层（共 ${all} 层）`, "zh-Hant": (n, all) => `地面以上第 ${n} 層（共 ${all} 層）`, fr: (n, all) => `${ordinal(n)} étage sur ${all}`, es: (n, all) => `Planta ${n} de ${all}` };
const below: Tell<[floors: number]> = {
  en: n => n === 1 ? "Below street level" : `${n} floors below street level`, "zh-Hans": n => n === 1 ? "街面以下" : `街面以下第 ${n} 层`, "zh-Hant": n => n === 1 ? "街面以下" : `街面以下第 ${n} 層`,
  fr: n => n === 1 ? "Sous le niveau de la rue" : `${n} étages sous le niveau de la rue`, es: n => n === 1 ? "Por debajo de la calle" : `${n} plantas por debajo de la calle`,
};
/** Where a home is in its building: under the street, at the street or so many floors up. */
export const floorName = (floor: number, lang: Lang = "en", floors?: number | null) => floor < 0 ? below[lang](Math.ceil(-floor)) : floor === 0 ? street[lang] : floors ? floorOf[lang](floor, floors) : floorLabel[lang](floor);
/** The plain published facts of a home, in the order people compare them: size, rooms, floor. */
export function homeFacts(home: Home, market: Market, lang: Lang = "en"): string[] {
  const { rooms, floor, floors, size } = home;
  return [
    size != null && sizeLabel(size, market, lang),
    rooms != null && (rooms === 0 ? studio[lang] : roomsLabel(rooms, market, lang)),
    floor != null && floorName(floor, lang, floors),
  ].filter(Boolean) as string[];
}
export const cheaper: Tell<[amount: string]> = { en: a => `${a} less than similar homes`, "zh-Hans": a => `比类似房子便宜 ${a}`, "zh-Hant": a => `比類似的房子便宜 ${a}`, fr: a => `${a} de moins que des logements similaires`, es: a => `${a} menos que viviendas similares` };
export const dearer: Tell<[amount: string]> = { en: a => `${a} more than similar homes`, "zh-Hans": a => `比类似房子贵 ${a}`, "zh-Hant": a => `比類似的房子貴 ${a}`, fr: a => `${a} de plus que des logements similaires`, es: a => `${a} más que viviendas similares` };
/** "620 kr less than similar homes", or nothing when it is about the same. */
export function againstLabel(against: number | undefined, total: number, market: Market, lang: Lang = "en"): string | undefined {
  if (against == null || Math.abs(against) < total * .03) return undefined;
  return (against < 0 ? cheaper : dearer)[lang](money(Math.abs(against), market));
}

const clocks = new Map<string, Intl.DateTimeFormat>(), midnights = new Map<string, number>();
/** How far the clocks of a place are ahead of UTC at a moment, in ms. */
function ahead(at: number, timeZone: string) {
  if (!clocks.has(timeZone)) clocks.set(timeZone, new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }));
  const part = Object.fromEntries(clocks.get(timeZone)!.formatToParts(at).map(p => [p.type, Number(p.value)]));
  return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute, part.second) - at;
}
/** The midnight that ends a day, "2027-01-12", on the clocks of the place. */
function endOf(day: string, timeZone: string) {
  const key = timeZone + day; let end = midnights.get(key);
  if (end == null) { const next = Date.parse(day + "T00:00:00Z") + 864e5; midnights.set(key, end = Number.isNaN(next) ? Infinity : next - ahead(next - ahead(next, timeZone), timeZone)); }
  return end;
}
const momentOf = (iso: string | undefined, timeZone: string) => { if (!iso) return Infinity; const at = iso.length === 10 ? endOf(iso, timeZone) : Date.parse(iso); return Number.isNaN(at) ? Infinity : at; };
/** The moment a home closes, in ms. A last day to apply counts to its end where the home is. Infinity when nobody states one. */
export const closesAt = ({ access, expiresAt }: Pick<Home, "access" | "expiresAt">, { timeZone }: Pick<Market, "timeZone">) => Math.min(momentOf(expiresAt, timeZone), momentOf(access.applyBy, timeZone));

const dates = new Map<string, Intl.DateTimeFormat>();
/** "24 December", on the calendar of the place. */
export function dayLabel(iso: string, market: Pick<Market, "timeZone">, lang: Lang = "en") {
  const key = lang + market.timeZone; if (!dates.has(key)) dates.set(key, new Intl.DateTimeFormat(numbers[lang], { day: "numeric", month: "long", timeZone: market.timeZone }));
  const day = dates.get(key)!.format(new Date(iso.length > 10 ? iso : iso + "T12:00:00Z"));
  return lang === "fr" ? day.replace(/^1 /, "1er ") : spaced(day);
}

/** A side of the building, "the south-west side", or a few of them, "the south and west side". */
export function sideName(azimuth: number | number[], lang: Lang = "en") {
  const names = [...new Set([azimuth].flat().map(a => direction(a, lang)))], all = and(names, lang), many = names.length > 1;
  return { en: `the ${all} side`, "zh-Hans": `朝${all}一侧`, "zh-Hant": `朝${all}一側`, fr: many ? `les côtés ${all}` : `le côté ${all}`, es: many ? `los lados ${all}` : `el lado ${all}` }[lang];
}

/* ---------------------------------------------------------------- who may have it and how */

type Group = Access["only"][number];
const groupNames: Record<Group, Say> = {
  students: { en: "students", "zh-Hans": "学生", "zh-Hant": "學生", fr: "étudiants", es: "estudiantes" },
  youth: { en: "young people", "zh-Hans": "年轻人", "zh-Hant": "年輕人", fr: "jeunes", es: "jóvenes" },
  seniors: { en: "seniors", "zh-Hans": "老年人", "zh-Hant": "長者", fr: "seniors", es: "personas mayores" },
  income: { en: "people under an income limit", "zh-Hans": "收入有上限的家庭", "zh-Hant": "收入有上限的家庭", fr: "ménages sous plafond de revenus", es: "hogares con límite de ingresos" },
  shortTerm: { en: "short stays", "zh-Hans": "短租", "zh-Hant": "短租", fr: "courts séjours", es: "estancias cortas" },
};
export const groupName = (group: Group, lang: Lang = "en") => groupNames[group][lang];
const onlyFor = (groups: Group[], lang: Lang) => {
  const names = groups.map(group => groupName(group, lang)), who = and(names, lang);
  return { en: `Only for ${who}`, "zh-Hans": `只限${who}`, "zh-Hant": `只限${who}`, fr: `Réservé ${and(names.map(name => `aux ${name}`), lang)}`, es: `Solo para ${who}` }[lang];
};
/** "2 to 5 years", the waiting time that similar homes went for. */
export const yearsLabel = ([from, to]: [number, number], lang: Lang) => from === to ? counted(lang, from, ...yearWords[lang])
  : ({ en: `${from} to ${to} years`, "zh-Hans": `${from} 到 ${to} 年`, "zh-Hant": `${from} 到 ${to} 年`, fr: `${from} à ${to} ans`, es: `${from} a ${to} años` })[lang];
const yearWords: Record<Lang, [string, string]> = { en: ["year", "years"], "zh-Hans": ["年", "年"], "zh-Hant": ["年", "年"], fr: ["an", "ans"], es: ["año", "años"] };
const ways: Record<Access["kind"], Say> = {
  open: { en: "First come, first served", "zh-Hans": "先到先得", "zh-Hant": "先到先得", fr: "Premier arrivé, premier servi", es: "Por orden de llegada" },
  lottery: { en: "Lottery", "zh-Hans": "抽签", "zh-Hant": "抽籤", fr: "Tirage au sort", es: "Sorteo" },
  application: { en: "Application to the publisher", "zh-Hans": "向发布方申请", "zh-Hant": "向刊登方申請", fr: "Candidature auprès de l’annonceur", es: "Solicitud al anunciante" },
  queue: { en: "Public queue", "zh-Hans": "公共排队", "zh-Hant": "公共排隊", fr: "File d’attente publique", es: "Lista de espera pública" },
};
const took: Tell<[years: string]> = { en: y => `Similar homes took ${y}`, "zh-Hans": y => `类似的房子排了 ${y}`, "zh-Hant": y => `類似的房子排了 ${y}`, fr: y => `${y} d’attente pour des logements similaires`, es: y => `${y} de espera en viviendas similares` };
const closed: Tell<[day: string]> = { en: d => `Closed ${d}`, "zh-Hans": d => `已于 ${d}截止`, "zh-Hant": d => `已於 ${d}截止`, fr: d => `Clôturé le ${d}`, es: d => `Cerrada el ${d}` };
const applyBy: Tell<[day: string]> = { en: d => `Apply by ${d}`, "zh-Hans": d => `申请截止 ${d}`, "zh-Hant": d => `申請截止 ${d}`, fr: d => `Candidature jusqu’au ${d}`, es: d => `Solicitudes hasta el ${d}` };
/** How a home is given out, one short line for each thing that is known: the way first, then the wait, the group, the last day. */
export function givenOut(home: Home, market: Market, lang: Lang = "en", now = Date.now()): string[] {
  const { access, expiresAt } = home, { timeZone } = market, last = momentOf(expiresAt, timeZone) < momentOf(access.applyBy, timeZone) ? expiresAt : access.applyBy;
  return [
    ways[access.kind][lang],
    access.kind === "queue" && access.queueYears && took[lang](yearsLabel(access.queueYears, lang)),
    access.only.length > 0 && onlyFor(access.only, lang),
    last && closesAt(home, market) < now ? closed[lang](dayLabel(last, market, lang)) : access.applyBy && applyBy[lang](dayLabel(access.applyBy, market, lang)),
  ].filter(Boolean) as string[];
}
const sentences: Record<Access["kind"] | "quick", Say> = {
  open: { en: "First come, first served.", "zh-Hans": "先到先得。", "zh-Hant": "先到先得。", fr: "Premier arrivé, premier servi.", es: "Por orden de llegada." },
  lottery: { en: "Given out by lottery.", "zh-Hans": "抽签分配。", "zh-Hant": "抽籤分配。", fr: "Attribué par tirage au sort.", es: "Se adjudica por sorteo." },
  application: { en: "By application to the publisher.", "zh-Hans": "向发布方提交申请。", "zh-Hant": "向刊登方提出申請。", fr: "Sur candidature auprès de l’annonceur.", es: "Mediante solicitud al anunciante." },
  queue: { en: "Through the public queue.", "zh-Hans": "通过公共排队分配。", "zh-Hant": "透過公共排隊分配。", fr: "Par la file d’attente publique.", es: "A través de la lista de espera pública." },
  quick: { en: "Through the public queue, and this one asks for little or no waiting time.", "zh-Hans": "通过公共排队分配，这一套几乎不用等。", "zh-Hant": "透過公共排隊分配，這一間幾乎不用等。", fr: "Par la file d’attente publique, et celui-ci demande peu ou pas d’attente.", es: "A través de la lista de espera pública, y esta pide poca o ninguna espera." },
};
const waited: Tell<[years: string]> = { en: y => `Similar homes went to people who had waited ${y}.`, "zh-Hans": y => `类似的房子给了排队 ${y}的人。`, "zh-Hant": y => `類似的房子分配給了排隊 ${y}的人。`, fr: y => `Des logements similaires sont allés à des personnes qui attendaient depuis ${y}.`, es: y => `Viviendas similares fueron para personas con ${y} de espera.` };
/** The same in two or three sentences, for the page of one home. */
export function accessLabel({ access }: Pick<Home, "access">, lang: Lang = "en") {
  const { kind, only, queueYears: years, quick } = access, gap = lang.startsWith("zh") ? "" : " ", stop = gap ? "." : "。";
  return [only.length > 0 && onlyFor(only, lang) + stop, sentences[kind === "queue" && quick ? "quick" : kind][lang], kind === "queue" && years && waited[lang](yearsLabel(years, lang))].filter(Boolean).join(gap);
}
