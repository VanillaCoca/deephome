/**
 * What people say, why they say it, and what decides it. One row per aim: the words, the measure, the score on an
 * absolute scale, the sentence that explains it and the question to ask at a viewing. New knowledge is a row here.
 */
import { isChinese, type Lang, type Say } from "../i18n";
import { capital, de, lower, type Tell } from "../i18n/say";
import { direction } from "../sun";
import { cheaper, dearer, floorName, hours, metres, money, roomsLabel, sideName, sizeLabel, yearsLabel } from "./words";
import type { Aim, AimId, Brief, Home, LatLon, Market, MeasureId, Near, Place, Reason } from "./types";

/** Patterns run on text without accents, apostrophes, hyphens and capitals. French and Spanish are English by then (see language.ts). */
export interface Cue {
  re: RegExp;
  mode?: string;
  weight?: number;
  /** "Too dark" and "not so dark" both ask for light, so a negation in front changes nothing. */
  complaint?: boolean;
}
export interface Scene { market: Market; brief: Pick<Brief, "goTo" | "people"> & Partial<Pick<Brief, "musts">>; against?: (home: Home) => number | undefined }
export interface Verdict { score: number; basis: Reason["basis"] }
export interface Knowledge {
  id: AimId;
  name: Say;
  modes?: Record<string, Say>;
  /** What decides it, and what people overlook. */
  decides: Say;
  overlooked: Say;
  needs: MeasureId[];
  cues: Cue[];
  score(home: Home, scene: Scene, mode?: string): Verdict;
  fact(home: Home, scene: Scene, lang: Lang, mode?: string): string;
  ask(home: Home, scene: Scene, lang: Lang): string;
}

const clamp = (x: number) => Math.max(0, Math.min(1, x));
/** Straight lines between points, so every score can be read off a small table. */
export const curve = (x: number, ...points: [number, number][]) => {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) if (x <= points[i][0]) { const [[a, u], [b, v]] = [points[i - 1], points[i]]; return u + (v - u) * (x - a) / (b - a); }
  return points[points.length - 1][1];
};
const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
const UNKNOWN: Verdict = { score: .5, basis: "unknown" };
const computed = (score: number): Verdict => ({ score: clamp(score), basis: "computed" });
const published = (score: number): Verdict => ({ score: clamp(score), basis: "published" });
const near = (metres: number | undefined, far: number) => metres == null ? undefined : curve(metres, [150, 1], [far, 0]);
const known = (parts: [score: number | undefined, weight: number][]) => {
  let sum = 0, weight = 0, all = 0;
  for (const [score, w] of parts) { all += w; if (score != null) { sum += score * w; weight += w; } }
  return weight ? { score: (sum + .5 * (all - weight)) / all, share: weight / all } : undefined;
};

export function metresBetween([a, b]: LatLon, [c, d]: LatLon) {
  const x = (d - b) * Math.cos((a + c) * Math.PI / 360), y = c - a;
  return Math.hypot(x, y) * 111195;
}
/** Door to door from distance alone: the median trip in Stockholm's timetable, within about six minutes. Short trips are walked. */
function roughMinutes(home: Home, to: LatLon) {
  const metres = metresBetween(home.at!, to);
  return Math.min(metres * 1.3 / 80, Math.min(15, (home.place.transit?.metres ?? 400) * 1.25 / 80) + 15 + metres * 1.3 / 600);
}
/** Where a place stands in Home.travel: the centre first, then the market's list. */
function columnOf(to: Place | undefined, market: Market) {
  if (!to || to.name === market.centre.name || metresBetween(to.at, market.centre.at) < 150) return 0;
  const found = market.places.findIndex(p => p.name === to.name); return found < 0 ? undefined : found + 1;
}
/** Minutes to a place, or to the centre: from the timetable when it is known, else from distance, and then it says so. */
export function tripTo(home: Home, to: Place | undefined, market: Market): { minutes: number; estimate: boolean } | undefined {
  const column = columnOf(to, market), timed = column == null ? undefined : home.travel?.[column];
  if (timed != null && timed >= 0) return { minutes: timed, estimate: false };
  const centre = home.travel && home.travel[0] >= 0 ? home.travel[0] : home.place.transit?.toCentre;
  if (column === 0 && centre != null) return { minutes: centre, estimate: false };
  if (!home.at) return undefined;
  // Homes that are better connected to the centre than their distance suggests are usually better connected to the rest.
  const correction = centre == null || column === 0 ? 1 : 1 + (Math.max(.7, Math.min(1.5, centre / Math.max(1, roughMinutes(home, market.centre.at)))) - 1) / 2;
  return { minutes: Math.max(1, Math.round(roughMinutes(home, (to ?? market.centre).at) * correction)), estimate: true };
}
export const minutesTo = (home: Home, to: Place | undefined, market: Market) => tripTo(home, to, market)?.minutes;

type SunSide = NonNullable<Home["place"]["sun"]>["sides"][number];
/** Which hours count, how many of them are plenty, and what they are called. */
const suns = {
  morning: { of: (s: SunSide) => s.morning, full: 2.5, name: { en: "morning sun in March", "zh-Hans": "三月上午日照", "zh-Hant": "三月上午日照", fr: "soleil le matin en mars", es: "sol por la mañana en marzo" } as Say },
  evening: { of: (s: SunSide) => s.evening, full: 2.5, name: { en: "late afternoon sun in March", "zh-Hans": "三月傍晚日照", "zh-Hant": "三月傍晚日照", fr: "soleil en fin de journée en mars", es: "sol al final de la tarde en marzo" } as Say },
  winter: { of: (s: SunSide) => s.december, full: 4, name: { en: "sun in December", "zh-Hans": "十二月日照", "zh-Hant": "十二月日照", fr: "soleil en décembre", es: "sol en diciembre" } as Say },
  any: { of: (s: SunSide) => s.march, full: 6, name: { en: "sun in March", "zh-Hans": "三月日照", "zh-Hant": "三月日照", fr: "soleil en mars", es: "sol en marzo" } as Say },
};
const sunOf = (mode?: string) => suns[mode as keyof typeof suns] ?? suns.any;
/** Mean hours over the sides. Publishers rarely say which side a home faces, so this is the honest expectation. */
export const meanSun = (home: Home, mode?: string) => home.place.sun?.sides.length ? mean(home.place.sun.sides.map(sunOf(mode).of)) : undefined;
const bestSide = (home: Home, mode?: string) => home.place.sun!.sides.reduce((a, b) => sunOf(mode).of(b) > sunOf(mode).of(a) ? b : a);
const worstSide = (home: Home, mode?: string) => home.place.sun!.sides.reduce((a, b) => sunOf(mode).of(b) < sunOf(mode).of(a) ? b : a);
/** Without the surroundings a floor says a little about light and view, never a lot. */
const byFloor = (home: Home): Verdict => home.floor == null ? UNKNOWN : published(curve(home.floor, [-1, .2], [0, .38], [2, .5], [6, .62]));
const onFloor = (home: Home, lang: Lang) => floorName(home.floor!, lang);
/** Somebody in a wheelchair cannot use what "no stairs" is content with, such as a first floor without a lift. */
export const stepFree = ({ musts }: Scene["brief"]) => musts?.some(m => m.key === "feature" && m.feature === "accessible" && m.want) ?? false;
const missing: Record<"sun" | "view", Record<"known" | "calculated", Say>> = {
  sun: {
    known: { en: "The sun is not known here yet", "zh-Hans": "日照还不知道", "zh-Hant": "還沒有日照資料", fr: "L’ensoleillement n’est pas encore connu ici", es: "Aquí todavía no se conocen las horas de sol" },
    calculated: { en: "the sun is not calculated here yet", "zh-Hans": "日照还没有计算", "zh-Hant": "日照還沒有計算", fr: "ensoleillement pas encore calculé ici", es: "horas de sol aún sin calcular" },
  },
  view: {
    known: { en: "The view is not known here yet", "zh-Hans": "视野还不知道", "zh-Hant": "還沒有視野資料", fr: "La vue n’est pas encore connue ici", es: "Aquí todavía no se conocen las vistas" },
    calculated: { en: "the view is not calculated here yet", "zh-Hans": "视野还没有计算", "zh-Hant": "視野還沒有計算", fr: "vue pas encore calculée ici", es: "vistas aún sin calcular" },
  },
};
const comma = (lang: Lang) => isChinese(lang) ? "，" : ", ";
const floorFact = (home: Home, lang: Lang, what: keyof typeof missing) => home.floor == null ? missing[what].known[lang] : onFloor(home, lang) + comma(lang) + missing[what].calculated[lang];
const openSky: Tell<[share: number]> = { en: p => `${p}% of the sky is open above the roofs`, "zh-Hans": p => `窗外能看到 ${p}% 的天空`, "zh-Hant": p => `窗外看得到 ${p}% 的天空`, fr: p => `${p}\u00a0% du ciel dégagé au-dessus des toits`, es: p => `${p}\u00a0% del cielo despejado por encima de los tejados` };

/** "300 m to a park", "离公园 300 米", "à 300 m d'un parc", "a 300 m de un parque". */
const things: Record<"park" | "water" | "sea" | "school" | "grocery" | "gym", Say> = {
  park: { en: "a park", "zh-Hans": "公园 ", "zh-Hant": "公園 ", fr: "d’un parc", es: "de un parque" }, water: { en: "the water", "zh-Hans": "水边 ", "zh-Hant": "水邊 ", fr: "de l’eau", es: "del agua" },
  sea: { en: "the sea", "zh-Hans": "海边 ", "zh-Hant": "海邊 ", fr: "de la mer", es: "del mar" }, school: { en: "a school", "zh-Hans": "学校 ", "zh-Hant": "學校 ", fr: "d’une école", es: "de una escuela" },
  grocery: { en: "groceries", "zh-Hans": "超市 ", "zh-Hant": "超市 ", fr: "d’un supermarché", es: "de un supermercado" }, gym: { en: "a gym", "zh-Hans": "健身房 ", "zh-Hant": "健身房 ", fr: "d’une salle de sport", es: "de un gimnasio" },
};
function away(kind: keyof typeof things, { name, metres: m }: Near, lang: Lang) {
  const thing = name === "Sea" ? things.sea[lang] : !name ? things[kind][lang] : lang === "en" ? name : isChinese(lang) ? ` ${name} ` : lang === "fr" ? de(name) : `de ${name}`, far = metres(m, lang);
  return lang === "en" ? `${far} to ${thing}` : lang === "zh-Hans" ? `离${thing}${far}` : lang === "zh-Hant" ? `離${thing}${far}` : lang === "fr" ? `à ${far} ${thing}` : `a ${far} ${thing}`;
}

const whichWay: Say = { en: "Which way do the main windows face, and what stands in front of them?", "zh-Hans": "主要的窗户朝哪边？前面有楼挡着吗？", "zh-Hant": "主要的窗戶朝哪邊？前面有大樓擋著嗎？", fr: "De quel côté donnent les fenêtres principales, et qu’y a-t-il en face\u00a0?", es: "¿Hacia dónde dan las ventanas principales y qué hay delante?" };
const loudness: Record<"calm" | "some" | "loud", Say> = {
  calm: { en: "Calm", "zh-Hans": "安静", "zh-Hant": "安靜", fr: "Calme", es: "Tranquila" }, some: { en: "Some noise", "zh-Hans": "有些声音", "zh-Hant": "有些聲音", fr: "Un peu de bruit", es: "Algo de ruido" }, loud: { en: "Loud", "zh-Hans": "吵", "zh-Hant": "吵", fr: "Bruyant", es: "Ruidosa" },
};

/* The sentences that every home in a list needs are kept as functions, so only the one that is asked for is built. */
const sunny: { even: Tell<[average: string, sun: string]>; uneven: Tell<[average: string, sun: string, most: string, way: string]> } = {
  even: { en: (h, sun) => `${h}\u00a0h of ${sun}`, "zh-Hans": (h, sun) => `${sun}约 ${h}\u00a0小时`, "zh-Hant": (h, sun) => `${sun}約 ${h}\u00a0小時`, fr: (h, sun) => `${h}\u00a0h de ${sun}`, es: (h, sun) => `${h}\u00a0h de ${sun}` },
  uneven: {
    en: (h, sun, most, way) => `${h}\u00a0h of ${sun} on average, ${most}\u00a0h on the ${way} side`, "zh-Hans": (h, sun, most, way) => `${sun}平均 ${h}\u00a0小时，朝${way}一侧有 ${most}\u00a0小时`, "zh-Hant": (h, sun, most, way) => `${sun}平均 ${h}\u00a0小時，朝${way}一側有 ${most}\u00a0小時`,
    fr: (h, sun, most, way) => `${h}\u00a0h de ${sun} en moyenne, ${most}\u00a0h côté ${way}`, es: (h, sun, most, way) => `${h}\u00a0h de ${sun} de media, ${most}\u00a0h en el lado ${way}`,
  },
};
const whichSide: Tell<[best: string, most: string, worst: string, least: string]> = {
  en: (a, m, b, n) => `Which way do the main windows face? In March ${a} gets ${m}\u00a0h of sun and ${b} ${n}\u00a0h.`, "zh-Hans": (a, m, b, n) => `主要的窗户朝哪边？${a}三月有 ${m}\u00a0小时太阳，${b}只有 ${n}\u00a0小时。`, "zh-Hant": (a, m, b, n) => `主要的窗戶朝哪邊？${a}三月有 ${m}\u00a0小時陽光，${b}只有 ${n}\u00a0小時。`,
  fr: (a, m, b, n) => `De quel côté donnent les fenêtres principales\u00a0? En mars, ${a} reçoit ${m}\u00a0h de soleil et ${b} ${n}\u00a0h.`, es: (a, m, b, n) => `¿Hacia dónde dan las ventanas principales? En marzo, ${a} recibe ${m}\u00a0h de sol y ${b}, ${n}\u00a0h.`,
};
const fromRail: Tell<[far: string]> = { en: d => `${d} from the railway`, "zh-Hans": d => `离铁轨 ${d}`, "zh-Hant": d => `離鐵軌 ${d}`, fr: d => `à ${d} de la voie ferrée`, es: d => `a ${d} de las vías del tren` };
const fromRoad: Tell<[far: string, road: string]> = { en: (d, r) => `${d} from ${r || "a big road"}`, "zh-Hans": (d, r) => `离${r ? ` ${r} ` : "大路 "}${d}`, "zh-Hant": (d, r) => `離${r ? ` ${r} ` : "大馬路 "}${d}`, fr: (d, r) => `à ${d} ${r ? de(r) : "d’une grande route"}`, es: (d, r) => `a ${d} de ${r || "una carretera grande"}` };
const noTraffic: Say = { en: "no big road or railway close by", "zh-Hans": "附近没有大路和铁轨", "zh-Hant": "附近沒有大馬路和鐵軌", fr: "ni grande route ni voie ferrée à proximité", es: "sin carreteras grandes ni vías del tren cerca" };
const bedroomTo: Tell<[road: string]> = { en: r => `Does the bedroom face the courtyard or ${r}?`, "zh-Hans": r => `卧室朝院子还是朝 ${r}？`, "zh-Hant": r => `臥室朝中庭還是朝 ${r}？`, fr: r => `La chambre donne-t-elle sur la cour ou sur ${r}\u00a0?`, es: r => `¿El dormitorio da al patio o a ${r}?` };
const timed: Tell<[minutes: number, to: string]> = { en: (n, to) => `${n}\u00a0min to ${to} on a weekday morning`, "zh-Hans": (n, to) => `工作日早上到 ${to} ${n}\u00a0分钟`, "zh-Hant": (n, to) => `平日早上到 ${to} ${n}\u00a0分鐘`, fr: (n, to) => `${n}\u00a0min jusqu’à ${to} un matin de semaine`, es: (n, to) => `${n}\u00a0min hasta ${to} un día laborable por la mañana` };
const about: Tell<[minutes: number, to: string]> = { en: (n, to) => `About ${n}\u00a0min to ${to}, estimated from distance`, "zh-Hans": (n, to) => `到 ${to} 约 ${n}\u00a0分钟（按距离估算）`, "zh-Hant": (n, to) => `到 ${to} 約 ${n}\u00a0分鐘（按距離估算）`, fr: (n, to) => `Environ ${n}\u00a0min jusqu’à ${to}, estimé d’après la distance`, es: (n, to) => `Unos ${n}\u00a0min hasta ${to}, calculados por la distancia` };
const howOften: Tell<[stop: string]> = { en: s => `How often does it run from ${s} in the evening?`, "zh-Hans": s => `走到 ${s} 真的只要几分钟吗？晚上几点停运？`, "zh-Hant": s => `走到 ${s} 真的只要幾分鐘嗎？晚上幾點收班？`, fr: s => `Quelle est la fréquence des passages le soir à ${s}\u00a0?`, es: s => `¿Cada cuánto pasa por la noche en ${s}?` };

/** Living rooms count as rooms in some countries and not in others. */
export const roomsWithDoors = (home: Home, market: Market) => home.rooms == null ? undefined : market.counts === "rooms" ? Math.max(0, home.rooms - 1) : home.rooms;
const perPerson = (home: Home, scene: Scene) => home.size == null ? undefined : home.size / Math.max(1, scene.brief.people ?? 1);
const spaceScore = (m2: number) => curve(m2, [12, 0], [20, .25], [30, .5], [45, .75], [70, 1]);
const age = (home: Home, market: Market) => home.year == null ? undefined : Number(market.checkedAt.slice(0, 4)) - home.year;
const calm = (home: Home) => home.place.noise && 1 - home.place.noise.level;

const rows: Knowledge[] = [
  {
    id: "light", name: { en: "Sunlight", "zh-Hans": "采光", "zh-Hant": "採光", fr: "Lumière naturelle", es: "Luz natural" },
    modes: {
      morning: { en: "Morning sun", "zh-Hans": "早晨阳光", "zh-Hant": "早晨陽光", fr: "Soleil le matin", es: "Sol por la mañana" },
      evening: { en: "Evening sun", "zh-Hans": "傍晚阳光", "zh-Hant": "傍晚陽光", fr: "Soleil le soir", es: "Sol por la tarde" },
      winter: { en: "Winter sun", "zh-Hans": "冬日阳光", "zh-Hant": "冬日陽光", fr: "Soleil en hiver", es: "Sol en invierno" },
      literal: { en: "Big windows", "zh-Hans": "大窗户", "zh-Hant": "大窗戶", fr: "Grandes fenêtres", es: "Ventanas grandes" },
    },
    decides: { en: "hours of direct sun on that side at that floor", "zh-Hans": "那一侧、那一层实际晒到太阳的小时数", "zh-Hant": "那一側、那一層實際曬到太陽的時數", fr: "les heures de soleil direct de ce côté, à cet étage", es: "las horas de sol directo en ese lado y a esa altura" },
    overlooked: {
      en: "Which way a window faces and what stands in front of it matter more than how big it is.", "zh-Hans": "窗户朝哪边、前面有没有遮挡，比窗户大小更重要。", "zh-Hant": "窗戶朝哪邊、前面有沒有遮擋，比窗戶大小更重要。",
      fr: "L’orientation d’une fenêtre et ce qui se dresse devant comptent plus que sa taille.", es: "Hacia dónde mira una ventana y qué tiene delante importa más que su tamaño.",
    },
    needs: ["sun", "sky"],
    cues: [
      { re: /\b(?:morning (?:sun(?:light|shine)?|light)|sun(?:light|shine|ny)? (?:in the|every) mornings?|east facing|morgonsol|soleil (?:du|le) matin)\b|(?:早晨|早上|上午|清晨)(?:的|有|能|可以|会|要|晒(?:得)?到)*(?:阳光|太阳|日照|采光)|朝东|东向|晨光|晨曦/, mode: "morning" },
      { re: /\b(?:(?:evening|afternoon|sunset) (?:sun(?:light|shine)?|light)|sun(?:light|shine|ny)? in the (?:evenings?|afternoons?)|west facing|sunsets?|kvallssol|soleil (?:du|le) soir)\b|(?:傍晚|下午|黄昏)(?:的|有|能|可以|会|要|晒(?:得)?到)*(?:阳光|太阳|日照|采光)|朝西|西向|夕阳|日落|西晒/, mode: "evening" },
      { re: /\b(?:winter (?:sun(?:light)?|light)|(?:sun(?:light|ny)?|light|bright) in (?:the )?winter|vintersol|soleil dhiver)\b|(?:冬天|冬季|冬日)(?:的|也|有|能|可以|会|要|晒(?:得)?到)*(?:阳光|太阳|日照|采光|也有阳光)/, mode: "winter" },
      { re: /\b(?:(?:big|large|huge|tall|lots of|many) windows?|floor to ceiling windows?|(?:stora|manga) fonster|(?:grandes?|larges) fenetres?|baies? vitrees?)\b|大(?:片)?(?:的)?窗户?|落地窗|窗户?(?:要|得|很|够)?大|大玻璃窗|大面(?:的)?窗/ },
      { re: /\b(?:too dark|dark|gloomy|dim|for mork|morkt?|(?:trop )?sombre)\b|太暗|昏暗|阴暗|很暗|暗/, complaint: true },
      { re: /\b(?:(?:good |great |natural |lots of |plenty of |more )*(?:day|sun)?light(?:er)?|sun(?:shine|light)?|sunny|sunnier|bright(?:er)?|well lit|sun ?filled|south facing|airy|ljusa?t?|ljusare|soligt?|soliga|sol|solljus|soderlage|valoisa|aurinkoinen|lumineu(?:x|se)|lumiere|ensoleillee?|soleil|plein sud)\b|采光(?:要)?(?:好|充足)?|阳光(?:充足|好)?|自然光|光照|明亮|亮堂|敞亮|向阳|朝南|南向|日照(?:充足)?|晒(?:得)?到太阳|太阳|光线(?:要)?(?:好|充足|明亮)?|对外窗|通透|亮一?点/ },
    ],
    score(home, _, mode) {
      const sides = home.place.sun?.sides;
      if (!sides?.length) return home.place.sky != null ? computed(curve(home.place.sky, [.3, .2], [.9, .75])) : byFloor(home);
      const sun = sunOf(mode), direct = mean(sides.map(side => curve(sun.of(side), [0, 0], [sun.full / 3, .45], [sun.full * 2 / 3, .8], [sun.full, 1])));
      return computed(home.place.sky == null ? direct : direct * .85 + home.place.sky * .15);
    },
    fact(home, _, lang, mode) {
      if (!home.place.sun?.sides.length) return home.place.sky != null ? openSky[lang](Math.round(home.place.sky * 100)) : floorFact(home, lang, "sun");
      const sun = sunOf(mode), best = bestSide(home, mode), average = hours(meanSun(home, mode)!, lang), most = sun.of(best), name = sun.name[lang];
      return most - sun.of(worstSide(home, mode)) < .8 ? sunny.even[lang](average, name) : sunny.uneven[lang](average, name, hours(most, lang), direction(best.azimuth, lang));
    },
    ask(home, _, lang) {
      if (!home.place.sun?.sides.length) return whichWay[lang];
      const best = bestSide(home), worst = worstSide(home), [a, b] = [sideName(best.azimuth, lang), sideName(worst.azimuth, lang)], [most, least] = [hours(best.march, lang), hours(worst.march, lang)];
      return whichSide[lang](a, most, b, least);
    },
  },
  {
    id: "quiet", name: { en: "Quiet", "zh-Hans": "安静", "zh-Hant": "安靜", fr: "Calme", es: "Tranquilidad" },
    decides: { en: "distance to big roads and rail", "zh-Hans": "离大路和铁轨有多远", "zh-Hant": "離大馬路和鐵軌有多遠", fr: "la distance aux grandes routes et aux voies ferrées", es: "la distancia a las carreteras grandes y a las vías del tren" },
    overlooked: {
      en: "Noise comes from the street side. A courtyard side beats a high floor.", "zh-Hans": "噪音来自临街一侧，朝院子比楼层高更管用。", "zh-Hant": "噪音來自臨街的一側，朝中庭比樓層高更有用。",
      fr: "Le bruit vient du côté rue. Donner sur cour vaut mieux qu’un étage élevé.", es: "El ruido viene del lado de la calle. Dar a un patio vale más que una planta alta.",
    },
    needs: ["noise"],
    cues: [
      { re: /\b(?:(?:too |so )?(?:noisy|loud)|noise|traffic noise|nois(?:e|y) neighbou?rs|(?:next to |near |by |on )(?:a |the )?(?:highway|motorway|freeway|main road|busy (?:road|street)|railway|train tracks)|(?:far |away )from (?:the |any |all )*(?:noise|traffic|highways?|motorways?|main roads?|busy (?:roads?|streets?)|railways?|train tracks|bars?)|(?:highway|motorway|busy (?:road|street)|railway)|bullrigt|buller|bruyante?|bruit)\b|(?:太)?吵(?:闹)?|噪音|噪声|嘈杂|车流声|(?:临|靠|近)(?:大)?(?:马路|街)/, complaint: true },
      { re: /(?<!\b(?:too|trop|demasiado|tan|so) )\b(?:quiet(?:er)?|silent|silence|peace(?:ful)?(?: and quiet)?|calm(?:er)?|sound ?proof(?:ed|ing)?|well insulated|low noise|light sleeper|(?:can |to )?sleep(?: well)?|tranquil|tyst(?:are)?|rauhalli(?:nen|sella)|hiljainen|lugnt?|lugna(?:re)?|calme|tranquille|silencieu(?:x|se))\b|(?<!太|过于|过分)安静(?!得)(?:一?点)?|清静|隔音(?:要)?(?:好|佳)?|不吵|幽静|宁静|睡眠(?:浅|不好)|静一?点/ },
    ],
    score: home => home.place.noise ? computed(1 - home.place.noise.level) : UNKNOWN,
    fact(home, _, lang) {
      const noise = home.place.noise; if (!noise) return { en: "Noise is not known here yet", "zh-Hans": "周边噪音还不知道", "zh-Hant": "還沒有周邊噪音資料", fr: "Le bruit n’est pas encore connu ici", es: "Aquí todavía no se conoce el ruido" }[lang];
      const level = (noise.level < .3 ? loudness.calm : noise.level < .6 ? loudness.some : loudness.loud)[lang], { road } = noise, rail = noise.rail && (!road || noise.rail.metres < road.metres) ? noise.rail : undefined;
      return level + comma(lang) + (rail ? fromRail[lang](metres(rail.metres, lang)) : road ? fromRoad[lang](metres(road.metres, lang), road.name) : noTraffic[lang]);
    },
    ask(home, _, lang) {
      const road = home.place.noise?.road?.name;
      return road ? bedroomTo[lang](road)
        : { en: "Does the bedroom face the street or the courtyard?", "zh-Hans": "卧室临街还是朝院子？", "zh-Hant": "臥室臨街還是朝中庭？", fr: "La chambre donne-t-elle sur la rue ou sur la cour\u00a0?", es: "¿El dormitorio da a la calle o al patio?" }[lang];
    },
  },
  {
    id: "commute", name: { en: "Short commute", "zh-Hans": "通勤", "zh-Hant": "通勤", fr: "Trajet court", es: "Trayecto corto" },
    decides: { en: "minutes door to door to where you really go", "zh-Hans": "到你真正要去的地方，门到门的时间", "zh-Hant": "到你真正要去的地方，門到門的時間", fr: "les minutes porte à porte jusqu’à l’endroit où vous allez vraiment", es: "los minutos de puerta a puerta hasta donde vas de verdad" },
    overlooked: {
      en: "A station five minutes away beats a short distance on the map.", "zh-Hans": "五分钟走到车站，比地图上离得近更重要。", "zh-Hant": "五分鐘走到車站，比地圖上離得近更重要。",
      fr: "Une station à cinq minutes vaut mieux qu’une courte distance sur la carte.", es: "Una estación a cinco minutos vale más que una distancia corta en el mapa.",
    },
    needs: ["transit"],
    cues: [
      { re: /\b(?:too far(?: away)?|far away|long commute|remote|for langt|trop loin)\b|太远|太偏|偏远/, complaint: true },
      { re: /\b(?:(?:(?:near|close to|in|next to) )?(?:the )?(?:down ?town|city cent(?:er|re)|centre ville|centrum|innerstan|keskusta(?:ssa)?|inner city|city)|(?:near |close to )?(?:the )?cent(?:er|re)|centralt?|centrala|(?:short|easy|good|quick|shorter|better) commute|commut(?:e|ing)|well connected|(?:the )?(?:metro|subway|public transport(?:ation)?|public transit)|(?:good|near|close to|next to|by) (?:the |a )?(?:public )?(?:transit|transport(?:ation)?|metro|subway|tube|underground|stations?|train(?: station)?|tunnelbana(?:n)?|pendeltag)|(?:nara|pres du) (?:till )?(?:tunnelbanan?|metro|pendeltaget?|stationen)|(?:metro|subway|tube|train) (?:station )?(?:nearby|close by)|bra kommunikationer|closer)\b|市中心|市区|(?:近|靠近|离)?(?:地铁|火车|电车|公车|公交)(?:站)?(?:要)?(?:近|附近|旁边|旁)?|轻轨|(?:近|靠近|离)?车站(?:要)?(?:近|附近|旁边|旁)|通勤(?:方便|短|近)?|交通(?:方便|便利)|(?:上班|上学|通车)(?:要)?(?:方便|近)|离(?:公司|学校|市中心)近(?:一?点)?|近一?点/ },
    ],
    score(home, scene) { const minutes = minutesTo(home, scene.brief.goTo, scene.market); return minutes == null ? UNKNOWN : computed(curve(minutes, [10, 1], [25, .75], [40, .45], [60, .1], [75, 0])); },
    fact(home, scene, lang) {
      const trip = tripTo(home, scene.brief.goTo, scene.market), to = scene.brief.goTo?.name ?? scene.market.centre.name;
      if (!trip) return { en: `The trip to ${to} is not known`, "zh-Hans": `到 ${to} 的时间还不知道`, "zh-Hant": `到 ${to} 的時間還不知道`, fr: `Le trajet jusqu’à ${to} n’est pas connu`, es: `No se conoce el trayecto hasta ${to}` }[lang];
      return (trip.estimate ? about : timed)[lang](trip.minutes, to);
    },
    ask(home, { market }, lang) {
      const stop = home.place.transit?.name; if (!stop && !market.measures.includes("transit")) return undefined; // nobody has looked for stops here, so there may be none
      return stop ? howOften[lang](stop)
        : { en: "Which stop is closest, and how often does it run in the evening?", "zh-Hans": "最近的车站在哪里？晚上几点停运？", "zh-Hant": "最近的車站在哪裡？晚上幾點收班？", fr: "Quel est l’arrêt le plus proche, et quelle est la fréquence le soir\u00a0?", es: "¿Cuál es la parada más cercana y cada cuánto pasa por la noche?" }[lang];
    },
  },
  {
    id: "space", name: { en: "Space", "zh-Hans": "空间", "zh-Hant": "空間", fr: "Espace", es: "Espacio" },
    decides: { en: "floor area for each person", "zh-Hans": "每个人能分到的面积", "zh-Hant": "每個人能分到的面積", fr: "la surface par personne", es: "los metros por persona" },
    overlooked: { en: "Rooms divide space, they do not add it.", "zh-Hans": "房间只是把空间隔开，并不会让空间变大。", "zh-Hant": "房間只是把空間隔開，並不會讓空間變大。", fr: "Les pièces divisent l’espace, elles n’en ajoutent pas.", es: "Las habitaciones dividen el espacio, no lo aumentan." },
    needs: [],
    cues: [
      { re: /\b(?:too (?:small|tiny|cramped)|tiny|cramped|for liten|for trangt?|trop petit)\b|太小|太挤|拥挤|局促/, complaint: true },
      { re: /\b(?:spacious|roomy|roomier|big(?:ger)?|larger?|generous|open plan|(?:more|lots of|plenty of|enough) (?:space|room)|space|stort?|stora|storre|rymligt?|rymliga|spacieu(?:x|se)|plus grande?|grande?s?)\b|宽敞|空间(?:要)?大|空间|大一?点|大一些|更大|大房子|开阔|不局促|坪数(?:要)?大/ },
    ],
    score(home, scene) { const m2 = perPerson(home, scene); return m2 == null ? UNKNOWN : published(spaceScore(m2)); },
    fact(home, scene, lang) {
      if (home.size == null) return { en: "The size is not published", "zh-Hans": "面积没有公布", "zh-Hant": "面積沒有公布", fr: "La surface n’est pas publiée", es: "La superficie no está publicada" }[lang];
      const people = scene.brief.people ?? 1, whole = sizeLabel(home.size, scene.market, lang); if (people < 2) return whole;
      const share = home.size / people, each = sizeLabel(scene.market.sizeUnit === "sqft" ? share : Math.round(share), scene.market, lang);
      return { en: `${whole}, ${each} each`, "zh-Hans": `${whole}，每人 ${each}`, "zh-Hant": `${whole}，每人 ${each}`, fr: `${whole}, soit ${each} par personne`, es: `${whole}, ${each} por persona` }[lang];
    },
    ask: (_, __, lang) => ({ en: "Is there a floor plan? How much of the size is hallway?", "zh-Hans": "有平面图吗？走廊和墙占了多少面积？", "zh-Hant": "有平面圖嗎？走道和牆占了多少面積？", fr: "Y a-t-il un plan\u00a0? Quelle part de la surface est prise par le couloir\u00a0?", es: "¿Hay un plano? ¿Cuánta superficie se va en pasillo?" })[lang],
  },
  {
    id: "outdoors", name: { en: "Outdoors", "zh-Hans": "户外", "zh-Hant": "戶外", fr: "Extérieur", es: "Exterior" },
    modes: { park: { en: "Near a park", "zh-Hans": "靠近公园", "zh-Hant": "靠近公園", fr: "Près d’un parc", es: "Cerca de un parque" }, water: { en: "Near water", "zh-Hans": "靠近水边", "zh-Hant": "靠近水邊", fr: "Près de l’eau", es: "Cerca del agua" } },
    decides: { en: "a balcony and its sun, or a park or water within a short walk", "zh-Hans": "阳台和它的日照，或者走几步就到的公园和水边", "zh-Hant": "陽台和它的日照，或是走幾步就到的公園和水邊", fr: "un balcon et son ensoleillement, ou un parc ou de l’eau à quelques pas", es: "un balcón y su sol, o un parque o el agua a un paseo corto" },
    overlooked: { en: "A park around the corner can replace a balcony for less.", "zh-Hans": "转角的公园能替代阳台，而且更便宜。", "zh-Hant": "轉角的公園可以代替陽台，而且更便宜。", fr: "Un parc au coin de la rue peut remplacer un balcon, pour moins cher.", es: "Un parque a la vuelta de la esquina puede sustituir a un balcón por menos." },
    needs: ["park", "water"],
    cues: [
      { re: /\b(?:(?:near |close to |next to |by )?(?:the |a )?(?:parks?|forest|nature|green ?spaces?|greenery|woods)|(?:nara )?(?:skog(?:en)?|natur(?:en)?|parken)|(?:pres dun )?parcs?|foret|running trails?|jogging)\b|(?:靠近|近)?公园(?:附近|旁边|旁)?|绿地|绿化|森林|大自然|跑步/, mode: "park" },
      { re: /\b(?:(?:near |close to |next to |by )?(?:the |a )?(?:water(?:front)?|lakes?|sea|ocean|beach|river|canal)|(?:nara )?(?:vatten|vattnet|sjon?|havet)|(?:pres de )?leau|(?:un |le )lac|la mer)\b|(?:靠近|近)?(?:水边|湖边?|海边?|河边?)(?:附近)?/, mode: "water" },
      { re: /\b(?:outdoor (?:space|area)|outdoors|outside space|somewhere to sit outside|patio|terrace|uteplats|terrasse?|exterieur|gardens?)\b|花园|户外|露台|室外空间/ },
    ],
    score(home, _, mode) {
      const park = near(home.place.park?.metres, 900), water = near(home.place.water?.metres, 900);
      if (mode === "park" || mode === "water") { const one = mode === "park" ? park : water; return one == null ? UNKNOWN : computed(one); }
      const close = park == null && water == null ? undefined : Math.max(park ?? 0, water ?? 0), balcony = home.features.balcony || home.features.yard;
      if (balcony) { const sun = meanSun(home); return published(.65 + (close ?? .4) * .2 + (sun == null ? .05 : curve(sun, [0, 0], [5, .15]))); }
      return close == null ? home.features.balcony === false ? published(.15) : UNKNOWN : computed(close * .65);
    },
    fact(home, _, lang, mode) {
      const { park, water } = home.place, parts: string[] = [];
      if (!mode && home.features.yard) parts.push({ en: "A yard", "zh-Hans": "有院子", "zh-Hant": "有院子", fr: "Un jardin", es: "Con patio" }[lang]); else if (!mode && home.features.balcony) parts.push({ en: "A balcony", "zh-Hans": "有阳台", "zh-Hant": "有陽台", fr: "Un balcon", es: "Con balcón" }[lang]);
      const spot = mode === "water" ? water : mode === "park" ? park : water && (!park || water.metres < park.metres) ? water : park;
      if (spot) parts.push(away(spot === water ? "water" : "park", spot, lang));
      return capital(parts.join(comma(lang))) || { en: "No balcony is stated", "zh-Hans": "有没有阳台没有说明", "zh-Hant": "沒有說明有沒有陽台", fr: "Aucun balcon n’est indiqué", es: "No se indica ningún balcón" }[lang];
    },
    ask: (home, _, lang) => home.features.balcony ? { en: "Which way does the balcony face, and does a table fit?", "zh-Hans": "阳台朝哪边？有多大？", "zh-Hant": "陽台朝哪邊？放得下桌子嗎？", fr: "De quel côté donne le balcon, et peut-on y mettre une table\u00a0?", es: "¿Hacia dónde da el balcón? ¿Cabe una mesa?" }[lang]
      : { en: "Is there a balcony or a shared courtyard?", "zh-Hans": "有阳台或公共院子吗？", "zh-Hant": "有陽台或共用的中庭嗎？", fr: "Y a-t-il un balcon ou une cour commune\u00a0?", es: "¿Hay balcón o un patio comunitario?" }[lang],
  },
  {
    id: "view", name: { en: "Open view", "zh-Hans": "视野", "zh-Hant": "視野", fr: "Vue dégagée", es: "Vistas despejadas" },
    decides: { en: "how much sky is open above the roofs around it", "zh-Hans": "周围屋顶之上能看到多少天空", "zh-Hant": "周圍屋頂之上看得到多少天空", fr: "la part de ciel dégagé au-dessus des toits voisins", es: "cuánto cielo se ve por encima de los tejados de alrededor" },
    overlooked: { en: "The fourth floor in a low area sees more than the tenth among towers.", "zh-Hans": "矮楼区的四楼，比高楼群里的十楼看得更远。", "zh-Hant": "矮房子區的四樓，比高樓群裡的十樓看得更遠。", fr: "Le quatrième étage d’un quartier bas voit plus loin que le dixième au milieu des tours.", es: "La cuarta planta en una zona baja ve más que la décima entre torres." },
    needs: ["sky"],
    cues: [{ re: /\b(?:(?:good |great |nice |open |sea |lake |city )*views?|(?:(?:on )?(?:a |the )?(?:high(?:er)?|upper|top)) floors?|penthouse|high up|skyline|utsikt|hogt? (?:upp|vaning)|hogst upp|vue|etage eleve|dernier etage)\b|视野(?:要)?(?:好|开阔|佳)?|景观(?:要)?(?:好|开阔|佳)?|(?:看|望)(?:得|能)?(?:到|见)(?:的)?(?:大)?(?:海|山|河|湖|水|公园|天空)|风景|(?:海|山|河|湖|夜)景|看得远|高楼层|高层|顶楼|顶层|楼层(?:要)?高(?:一?点)?|高一点的楼层/ }],
    score: home => home.place.sky != null ? computed(curve(home.place.sky, [.35, 0], [.6, .4], [.8, .8], [.92, 1])) : byFloor(home),
    fact: (home, _, lang) => home.place.sky != null ? openSky[lang](Math.round(home.place.sky * 100)) : floorFact(home, lang, "view"),
    ask: (_, __, lang) => ({ en: "What do you see from the living room, and is anything planned across the street?", "zh-Hans": "从客厅窗户看出去是什么？对面要盖新楼吗？", "zh-Hant": "從客廳窗戶看出去是什麼？對面要蓋新大樓嗎？", fr: "Que voit-on depuis le séjour, et un chantier est-il prévu en face\u00a0?", es: "¿Qué se ve desde el salón? ¿Hay alguna obra prevista enfrente?" })[lang],
  },
  {
    id: "daily", name: { en: "Shops nearby", "zh-Hans": "生活便利", "zh-Hant": "生活機能", fr: "Commerces à proximité", es: "Tiendas cerca" },
    modes: { gym: { en: "Near a gym", "zh-Hans": "靠近健身房", "zh-Hant": "靠近健身房", fr: "Près d’une salle de sport", es: "Cerca de un gimnasio" } },
    decides: { en: "walking distance to groceries", "zh-Hans": "走到超市要多远", "zh-Hant": "走到超市有多遠", fr: "la distance à pied jusqu’au supermarché", es: "la distancia a pie hasta el supermercado" },
    overlooked: { en: "One good grocery shop close by matters more than a mall further away.", "zh-Hans": "楼下有个超市，比远处的商场更有用。", "zh-Hant": "樓下有間超市，比遠處的商場更有用。", fr: "Un bon supermarché tout près compte plus qu’un centre commercial éloigné.", es: "Un buen supermercado al lado importa más que un centro comercial lejos." },
    needs: ["grocery", "gym"],
    cues: [
      { re: /\b(?:near |close to |next to )?(?:the |a )?(?:gyms?|fitness|gymmet|salle de sport)\b|(?:靠近|近)?健身房/, mode: "gym" },
      { re: /\b(?:(?:near|close to|next to|by|walk(?:ing distance)? to) )?(?:the |a )?(?:shops?|shopping|grocer(?:y|ies)(?: stores?)?|supermarkets?|(?:grocery |food )stores?|mataffar|affarer|supermarches?|commerces|amenities)\b|(?:靠近|近)?(?:超市|商店|商场|菜市场|传统市场)(?:近|附近|旁边|旁)?|买菜(?:方便|近)?|买东西(?:方便|近)?|生活(?:机能)?(?:要)?(?:方便|便利|好|佳)|生活机能|机能(?:要)?(?:好|佳|方便|便利)|购物方便/ },
    ],
    score(home, _, mode) { const one = near((mode === "gym" ? home.place.gym : home.place.grocery)?.metres, 1300); return one == null ? UNKNOWN : computed(one); },
    fact(home, _, lang, mode) {
      const kind = mode === "gym" ? "gym" : "grocery", spot = home.place[kind]; if (spot) return capital(away(kind, spot, lang));
      return kind === "gym" ? { en: "The way to a gym is not known yet", "zh-Hans": "最近的健身房还不知道", "zh-Hant": "最近的健身房還不知道", fr: "La salle de sport la plus proche n’est pas encore connue", es: "Aún no se conoce el gimnasio más cercano" }[lang]
        : { en: "The way to groceries is not known yet", "zh-Hans": "最近的超市还不知道", "zh-Hant": "最近的超市還不知道", fr: "Le supermarché le plus proche n’est pas encore connu", es: "Aún no se conoce el supermercado más cercano" }[lang];
    },
    ask: (_, __, lang) => ({ en: "Where do people here buy their groceries?", "zh-Hans": "平时在哪里买菜？", "zh-Hant": "平常在哪裡買菜？", fr: "Où fait-on ses courses par ici\u00a0?", es: "¿Dónde se hace la compra por aquí?" })[lang],
  },
  {
    id: "work", name: { en: "Home office", "zh-Hans": "居家办公", "zh-Hant": "在家工作", fr: "Télétravail", es: "Espacio para trabajar" },
    decides: { en: "a room with a door that nobody sleeps in, or enough size", "zh-Hans": "一个能关门、没人睡觉的房间，或者足够的面积", "zh-Hant": "一間能關門、沒人睡的房間，或是足夠的面積", fr: "une pièce qui ferme et où personne ne dort, ou assez de surface", es: "una habitación con puerta donde no duerma nadie, o metros suficientes" },
    overlooked: { en: "A calm, light corner in a larger room can do the job of an extra room.", "zh-Hans": "大房间里安静明亮的一角，也能代替多出来的一间。", "zh-Hant": "大房間裡安靜明亮的一角，也能代替多出來的一間。", fr: "Un coin calme et clair dans une grande pièce peut remplacer une pièce de plus.", es: "Un rincón tranquilo y con luz en una habitación grande puede hacer de despacho." },
    needs: ["noise", "sun"],
    cues: [{ re: /\b(?:home office|office(?: (?:space|room))?|study(?: room)?|(?<!\b(?:nobody|dont|doesnt|didnt|cant|wont) )work(?:s|ing)? (?:from|at) home|work(?:s|ing)? remotely|wfh|remote work|(?:room|space|place) (?:to|for) work|extra room|(?:a|with) den|hemmakontor|arbetsrum|jobbar (?:hemifran|hemma)|teletravail|bureau)\b|(?:居家|远距|远程)(?:办公|工作|上班)|在家(?:里)?(?:办公|工作|上班)(?:的)?(?:空间|地方|房间)?|书房|办公(?:室|间|区)?|工作间/ }],
    score(home, scene) {
      const doors = roomsWithDoors(home, scene.market), people = scene.brief.people ?? 1, sleeping = Math.ceil(people / 2), m2 = perPerson(home, scene);
      const extra = doors == null ? undefined : doors > sleeping ? 1 : doors === sleeping ? .4 : .1;
      const all = known([[extra, .5], [m2 == null ? undefined : spaceScore(m2), .25], [calm(home), .15], [meanSun(home) == null ? undefined : curve(meanSun(home)!, [0, .2], [4, 1]), .1]]);
      return all && all.share >= .5 ? published(all.score) : UNKNOWN;
    },
    fact(home, scene, lang) {
      const doors = roomsWithDoors(home, scene.market), sleeping = Math.ceil((scene.brief.people ?? 1) / 2);
      if (doors == null) return { en: "The number of rooms is not published", "zh-Hans": "房间数没有公布", "zh-Hant": "房間數沒有公布", fr: "Le nombre de pièces n’est pas publié", es: "El número de habitaciones no está publicado" }[lang];
      if (doors > sleeping) return { en: "A spare room with a door", "zh-Hans": "多出一间能关门的房间", "zh-Hant": "多出一間能關門的房間", fr: "Une pièce de plus, avec une porte", es: "Una habitación libre con puerta" }[lang];
      return [{ en: "No spare room", "zh-Hans": "没有多余的房间", "zh-Hant": "沒有多餘的房間", fr: "Pas de pièce en plus", es: "Sin habitación libre" }[lang], home.size && sizeLabel(home.size, scene.market, lang)].filter(Boolean).join(comma(lang));
    },
    ask: (_, __, lang) => ({ en: "Where does a desk fit, and how fast is the internet?", "zh-Hans": "哪间能放下书桌？网速多少？", "zh-Hant": "哪一間放得下書桌？網路速度多快？", fr: "Où peut-on mettre un bureau, et quel est le débit internet\u00a0?", es: "¿Dónde cabe un escritorio? ¿Qué velocidad tiene internet?" })[lang],
  },
  {
    id: "family", name: { en: "Suitable for children", "zh-Hans": "适合孩子", "zh-Hant": "適合孩子", fr: "Adapté aux enfants", es: "Adecuada para niños" },
    decides: { en: "rooms, school, park, a calm street and a lift for the pram", "zh-Hans": "房间、学校、公园、安静的街道和能推婴儿车的电梯", "zh-Hant": "房間、學校、公園、安靜的街道和推得進嬰兒車的電梯", fr: "les pièces, l’école, le parc, une rue calme et un ascenseur pour la poussette", es: "las habitaciones, la escuela, el parque, una calle tranquila y un ascensor para el carrito" },
    overlooked: { en: "The way to school and the park is walked every day.", "zh-Hans": "去学校和公园的路，每天都要走。", "zh-Hant": "去學校和公園的路，每天都要走。", fr: "Le chemin de l’école et du parc se fait tous les jours.", es: "El camino a la escuela y al parque se hace todos los días." },
    needs: ["school", "park", "noise"],
    cues: [{ re: /\b(?:kids?|child(?:ren)?|bab(?:y|ies)|toddlers?|(?:my |our |two )sons?|(?:my |our |two )?daughters?|famil(?:y|ies)(?: friendly)?|(?:good |near |near a |close to )*schools?|day ?care|kindergarten|playgrounds?|barn(?:en)?|barnvanligt?|familj(?:en)?|bebis|skolor|skolan?|forskola|dagis|enfants?|famille|ecoles?|creche|bebe)\b|孩子|小孩|宝宝|儿子|女儿|亲子|学区|上学|幼儿园|(?:离)?学校(?:近|附近)?|婴儿|公园游乐场|游乐场|托儿所|托婴|保姆/ }],
    score(home, scene) {
      const doors = roomsWithDoors(home, scene.market), step = home.features.lift || (home.floor != null && home.floor >= 0 && home.floor <= 1) ? 1 : home.features.lift === false ? .2 : undefined;
      const all = known([[doors == null ? undefined : curve(doors, [0, 0], [1, .35], [2, .75], [3, 1]), .4], [near(home.place.school?.metres, 1500), .2], [near(home.place.park?.metres, 900), .15], [calm(home), .15], [step, .1]]);
      return all && all.share >= .4 ? computed(all.score) : UNKNOWN;
    },
    fact(home, scene, lang) {
      const doors = roomsWithDoors(home, scene.market), { school, park } = home.place, parts: string[] = [];
      if (doors != null) parts.push(doors >= 1 ? roomsLabel(Math.floor(doors), { counts: "bedrooms" }, lang) : { en: "No separate bedroom", "zh-Hans": "没有独立卧室", "zh-Hant": "沒有獨立臥室", fr: "Pas de chambre séparée", es: "Sin dormitorio aparte" }[lang]);
      if (school) parts.push(away("school", school, lang)); else if (park) parts.push(away("park", park, lang));
      return capital(parts.join(comma(lang))) || { en: "Not known yet", "zh-Hans": "还不知道", "zh-Hant": "還不知道", fr: "Pas encore connu", es: "Aún no se sabe" }[lang];
    },
    ask: (_, __, lang) => ({ en: "Where does the pram stand, and which school takes this address?", "zh-Hans": "婴儿车放在哪里？这个地址分到哪所学校？", "zh-Hant": "嬰兒車放在哪裡？這個地址分到哪所學校？", fr: "Où range-t-on la poussette, et de quelle école dépend cette adresse\u00a0?", es: "¿Dónde se deja el carrito? ¿Qué escuela corresponde a esta dirección?" })[lang],
  },
  {
    id: "pets", name: { en: "Pets welcome", "zh-Hans": "可养宠物", "zh-Hant": "可養寵物", fr: "Animaux acceptés", es: "Admite mascotas" },
    decides: { en: "whether pets are allowed, and a park close by", "zh-Hans": "是否允许养宠物，附近有没有公园", "zh-Hant": "能不能養寵物，附近有沒有公園", fr: "l’accord pour les animaux et un parc à proximité", es: "si se admiten mascotas y si hay un parque cerca" },
    overlooked: { en: "A park within five minutes matters twice a day.", "zh-Hans": "五分钟内的公园，每天要用两次。", "zh-Hant": "五分鐘內的公園，每天要用兩次。", fr: "Un parc à cinq minutes, on s’en sert deux fois par jour.", es: "Un parque a cinco minutos se usa dos veces al día." },
    needs: ["park"],
    cues: [{ re: /\b(?:(?:pet|dog|cat) friendly|(?:(?:an?|one|two|three|\d) )?(?:(?:small|big|little) )?(?:pets?|dogs?|cats?|pupp(?:y|ies)|kittens?)(?: (?:are |is |must be )?(?:allowed|ok|okay|welcome))?|hund(?:en|ar|vanligt)?|koiran?|kissan?|katt(?:en|er)?|husdjur|chiens?|(?:un |mon |deux )chats?|animaux)\b|宠物|遛狗|(?:养(?:了)?)?(?:[一两二三\d]?(?:只|条))?(?:小|大)?(?:狗狗?|猫咪?)/ }],
    score(home) {
      const park = near(home.place.park?.metres, 900);
      if (home.features.pets === false) return published(0);
      if (home.features.pets) return published(.7 + (park ?? .5) * .3);
      return park == null ? UNKNOWN : computed(.3 + park * .4);
    },
    fact(home, _, lang) {
      const { pets } = home.features, allowed = pets == null ? { en: "Pets are not mentioned", "zh-Hans": "没有说明能否养宠物", "zh-Hant": "沒有說明能不能養寵物", fr: "Rien n’est dit sur les animaux", es: "No se dice nada de mascotas" }[lang]
        : pets ? { en: "Pets are allowed", "zh-Hans": "允许养宠物", "zh-Hant": "可以養寵物", fr: "Animaux acceptés", es: "Se admiten mascotas" }[lang] : { en: "Pets are not allowed", "zh-Hans": "不允许养宠物", "zh-Hant": "不能養寵物", fr: "Animaux refusés", es: "No se admiten mascotas" }[lang];
      const park = home.place.park && away("park", home.place.park, lang);
      return !park ? allowed : (pets == null ? [capital(park), lower(allowed)] : [allowed, park]).join(comma(lang));
    },
    ask: (_, __, lang) => ({ en: "Are dogs and cats allowed?", "zh-Hans": "允许养狗或养猫吗？", "zh-Hant": "可以養狗或養貓嗎？", fr: "Les chiens et les chats sont-ils acceptés\u00a0?", es: "¿Se admiten perros y gatos?" })[lang],
  },
  {
    id: "ease", name: { en: "No stairs", "zh-Hans": "无需爬楼", "zh-Hant": "無需爬樓梯", fr: "Sans escaliers", es: "Sin escaleras" },
    decides: { en: "a lift, or a low floor", "zh-Hans": "有电梯，或者楼层低", "zh-Hant": "有電梯，或是樓層低", fr: "un ascenseur, ou un étage bas", es: "un ascensor, o una planta baja" },
    overlooked: { en: "A low floor without a lift is often cheaper and does the same job.", "zh-Hans": "没有电梯的低楼层往往更便宜，效果一样。", "zh-Hant": "沒有電梯的低樓層通常更便宜，效果一樣。", fr: "Un étage bas sans ascenseur coûte souvent moins cher et rend le même service.", es: "Una planta baja sin ascensor suele costar menos y resuelve lo mismo." },
    needs: [],
    cues: [
      { re: /\b(?:(?:no|avoid|without|hate|cant (?:climb|do)|few)(?: (?:the|any|climbing|too many))* stairs|(?:low|lower) floors?|walk ups?|bad knees?|(?:utan|inga) trappor|sans escaliers?)\b|(?:不(?:想|能|要|喜欢)?|少|别|怕|讨厌)(?:爬|走)楼梯?|不用(?:爬|走)楼梯?|低楼层|楼层(?:要)?低|爬楼梯?(?:很|太|有点)?(?:吃力|累|辛苦|困难)|腿脚不(?:便|好)|膝盖不好/, complaint: true },
    ],
    score(home, scene) {
      const { floor, features: { lift, accessible } } = home;
      if (stepFree(scene.brief)) return accessible != null ? published(accessible ? 1 : 0) : lift ? published(.9) : floor === 0 ? published(.7) : floor == null ? UNKNOWN : published(lift === false ? 0 : .1);
      return lift || floor === 0 ? published(1) : floor == null ? UNKNOWN : published(curve(Math.abs(floor), [1, .8], [2, .5], [4, .1]) + (lift === false ? 0 : .1));
    },
    fact(home, _, lang) {
      const { lift } = home.features, floor = home.floor == null ? { en: "floor not published", "zh-Hans": "楼层没有公布", "zh-Hant": "樓層沒有公布", fr: "étage non publié", es: "planta sin publicar" }[lang] : lower(onFloor(home, lang));
      return (lift == null ? { en: "No lift is stated", "zh-Hans": "没有说明有没有电梯", "zh-Hant": "沒有說明有沒有電梯", fr: "Ascenseur non précisé", es: "No se indica si hay ascensor" }[lang]
        : lift ? { en: "A lift", "zh-Hans": "有电梯", "zh-Hant": "有電梯", fr: "Avec ascenseur", es: "Con ascensor" }[lang] : { en: "No lift", "zh-Hans": "没有电梯", "zh-Hant": "沒有電梯", fr: "Sans ascenseur", es: "Sin ascensor" }[lang]) + comma(lang) + floor;
    },
    ask: (_, __, lang) => ({ en: "How many steps are there from the street to the door?", "zh-Hans": "从街上到门口有几级台阶？", "zh-Hant": "從街上到門口有幾階？", fr: "Combien de marches y a-t-il de la rue à la porte\u00a0?", es: "¿Cuántos escalones hay de la calle a la puerta?" })[lang],
  },
  {
    id: "condition", name: { en: "New or renovated", "zh-Hans": "新或翻新过", "zh-Hant": "新或翻新過", fr: "Neuf ou rénové", es: "Nueva o reformada" },
    decides: { en: "the year it was built and whether it was renovated", "zh-Hans": "建造年份和是否翻新过", "zh-Hant": "建造年份和有沒有翻新過", fr: "l’année de construction et les rénovations", es: "el año de construcción y si está reformada" },
    overlooked: { en: "The premium for new is usually the largest one.", "zh-Hans": "为“新”付的溢价，通常是最大的一笔。", "zh-Hant": "為「新」多付的錢，通常是最大的一筆。", fr: "Le supplément pour du neuf est en général le plus élevé de tous.", es: "Lo que se paga de más por lo nuevo suele ser el mayor sobrecoste." },
    needs: [],
    cues: [
      { re: /\b(?:too old|run ?down|shabby|outdated|for gammalt?|trop vieux)\b|太旧|太老|破旧|老旧/, complaint: true },
      { re: /\b(?:renovated|refurbished|modern|newer|new(?! (?:to|york|here|job|in\b|jersey|orleans|england|mexico|hampshire|haven|rochelle|brunswick|zealand|delhi|westminster|year|leon|escocia))|updated|move in ready|good condition|fresh|nyrenoverat?|renoverat?|modernt?|nyare|nytt?|frascht?|neuf|neuve|renovee?|moderne)\b|装修(?:好|新)?|精装(?:修)?|翻新(?:过)?|新一?点|比较新|现代|拎包入住/ },
    ],
    score(home, scene) {
      const years = age(home, scene.market);
      if (home.features.newBuild) return published(1);
      if (home.features.renovated) return published(.85);
      return years != null ? published(curve(years, [3, 1], [15, .8], [40, .4], [80, .25])) : home.features.newBuild === false ? published(.4) : UNKNOWN;
    },
    fact: (home, _, lang) => home.features.newBuild ? { en: "Newly built", "zh-Hans": "新建", "zh-Hant": "新建", fr: "Construction neuve", es: "Obra nueva" }[lang] : home.features.renovated ? { en: "Renovated", "zh-Hans": "翻新过", "zh-Hant": "翻新過", fr: "Rénové", es: "Reformada" }[lang]
      : home.year != null ? { en: `Built in ${home.year}`, "zh-Hans": `建于 ${home.year} 年`, "zh-Hant": `建於 ${home.year} 年`, fr: `Construit en ${home.year}`, es: `Construida en ${home.year}` }[lang]
      : home.features.newBuild === false ? { en: "Not newly built", "zh-Hans": "不是新建", "zh-Hant": "不是新建", fr: "Pas une construction neuve", es: "No es obra nueva" }[lang] : { en: "The year is not published", "zh-Hans": "建造年份没有公布", "zh-Hant": "建造年份沒有公布", fr: "L’année n’est pas publiée", es: "El año no está publicado" }[lang],
    ask: (_, __, lang) => ({ en: "When were the kitchen, the bathroom and the pipes last replaced?", "zh-Hans": "厨房、浴室和管道是哪一年换的？", "zh-Hant": "廚房、浴室和管線是哪一年換的？", fr: "De quand datent la cuisine, la salle de bains et la plomberie\u00a0?", es: "¿De qué año son la cocina, el baño y las tuberías?" })[lang],
  },
  {
    id: "storage", name: { en: "Storage", "zh-Hans": "储物", "zh-Hant": "收納", fr: "Rangement", es: "Almacenaje" },
    decides: { en: "published storage, and size", "zh-Hans": "公布的储物间，以及面积", "zh-Hant": "公布的儲藏室，以及面積", fr: "les rangements publiés, et la surface", es: "el trastero publicado y los metros" },
    overlooked: { en: "A cellar room replaces several square metres of rent.", "zh-Hans": "一间地下储物室，能省下好几平米的租金。", "zh-Hant": "一間地下儲藏室，能省下好幾平方公尺的租金。", fr: "Une cave remplace plusieurs mètres carrés de loyer.", es: "Un trastero ahorra varios metros cuadrados de alquiler." },
    needs: [],
    cues: [{ re: /\b(?:(?:lots of |more |enough )?(?:storage|closets?|wardrobes?)(?: space)?|(?:room|space|somewhere|place|a place) (?:for|to (?:store|keep|put)) (?:my |our |the )?(?:things|stuff|bikes?|bicycles?)|forvaring|forrad|garderober|rangements?|placards?|une cave)\b|储物(?:间|空间)?|收纳(?:空间)?|(?:衣|壁|储藏|置物)柜|东西(?:很|太|比较)?多|(?:停|放|摆)(?:得下|得了|下)?(?:自行车|脚踏车|单车|行李|杂物)/ }],
    score: (home, scene) => home.features.storage ? published(.9) : home.size == null ? UNKNOWN : published(curve(perPerson(home, scene)!, [20, .25], [70, .7]) * (home.features.storage === false ? .6 : 1)),
    fact: (home, scene, lang) => home.features.storage ? { en: "Has storage", "zh-Hans": "有储物间", "zh-Hant": "有儲藏室", fr: "Avec un espace de rangement", es: "Con trastero" }[lang]
      : [{ en: "No storage is stated", "zh-Hans": "没有说明储物间", "zh-Hant": "沒有說明儲藏室", fr: "Rangement non précisé", es: "No se indica trastero" }[lang], home.size && sizeLabel(home.size, scene.market, lang)].filter(Boolean).join(comma(lang)),
    ask: (_, __, lang) => ({ en: "Is there a cellar or attic room that belongs to it?", "zh-Hans": "有地下储物室或阁楼吗？", "zh-Hant": "有附地下儲藏室或閣樓嗎？", fr: "Une cave ou un grenier est-il compris\u00a0?", es: "¿Incluye trastero en el sótano o en el ático?" })[lang],
  },
  {
    id: "soon", name: { en: "Early move-in", "zh-Hans": "尽快入住", "zh-Hant": "盡快入住", fr: "Emménagement rapide", es: "Entrada rápida" },
    decides: { en: "how homes are given out and how long people waited", "zh-Hans": "房子怎么分配，别人等了多久", "zh-Hant": "房子怎麼分配，別人等了多久", fr: "le mode d’attribution et le temps d’attente des autres", es: "cómo se adjudican las viviendas y cuánto esperó la gente" },
    overlooked: { en: "A lottery or a quick home does not count your years in the queue.", "zh-Hans": "抽签和快速分配的房子，不看你排了多少年队。", "zh-Hant": "抽籤和快速分配的房子，不看你排了多少年隊。", fr: "Un tirage au sort ou une attribution rapide ne tient pas compte de vos années d’attente.", es: "Un sorteo o una adjudicación rápida no cuenta tus años en la lista de espera." },
    needs: [],
    cues: [{ re: /\b(?:soon|asap|(?:as )?soon as possible|quick(?:ly)?|right away|immediate(?:ly)?|urgent(?:ly)?|short(?:er)? (?:queue|wait)|no (?:queue|wait(?:ing)?)|without (?:a |the |any )?(?:long )?(?:queue|waiting(?: (?:list|time))?)|move in now|next month|snart|snabbt?|kort ko|utan ko|vite|rapidement|tout de suite)\b|尽快|马上|很快|立刻|急(?:着|需|租)?|排队(?:短|少|时间短)|不(?:用|想)排队|(?:早点|立刻|马上|随时|即时)(?:可以)?(?:入住|搬进去|起租)|早日入住|赶快|下个月/ }],
    score({ access }) {
      if (access.kind === "open") return published(1);
      if (access.kind === "lottery") return published(.7);
      const years = access.queueYears ? curve((access.queueYears[0] * 2 + access.queueYears[1]) / 3, [0, .9], [2, .65], [5, .3], [12, 0]) : undefined;
      return years == null ? access.quick ? published(.7) : access.kind === "application" ? published(.6) : UNKNOWN : published(access.quick ? Math.min(1, years + .15) : years);
    },
    fact({ access }, _, lang) {
      if (access.kind === "open") return { en: "Open to apply directly", "zh-Hans": "可以直接申请", "zh-Hant": "可以直接申請", fr: "Candidature directe", es: "Se puede solicitar directamente" }[lang];
      if (access.kind === "lottery") return { en: "Given out by lottery", "zh-Hans": "抽签分配", "zh-Hant": "抽籤分配", fr: "Attribué par tirage au sort", es: "Se adjudica por sorteo" }[lang];
      if (access.queueYears) { const years = yearsLabel(access.queueYears, lang); return { en: `Similar homes took ${years} of queueing`, "zh-Hans": `类似的房子排了 ${years}`, "zh-Hant": `類似的房子排了 ${years}`, fr: `Logements similaires\u00a0: ${years} d’attente`, es: `Viviendas similares: ${years} de espera` }[lang]; }
      return access.kind === "application" ? { en: "By application", "zh-Hans": "需要申请", "zh-Hant": "需要申請", fr: "Sur candidature", es: "Con solicitud" }[lang] : { en: "The queue is not published", "zh-Hans": "排队时间没有公布", "zh-Hant": "排隊時間沒有公布", fr: "Le temps d’attente n’est pas publié", es: "El tiempo de espera no está publicado" }[lang];
    },
    ask: (_, __, lang) => ({ en: "When can you move in, and how many people are ahead?", "zh-Hans": "最早什么时候能入住？现在有多少人在排？", "zh-Hant": "最早什麼時候能入住？現在有多少人在排？", fr: "Quand peut-on emménager, et combien de personnes sont devant vous\u00a0?", es: "¿Cuándo se puede entrar? ¿Cuánta gente hay por delante?" })[lang],
  },
  {
    id: "value", name: { en: "Good value", "zh-Hans": "性价比", "zh-Hant": "性價比", fr: "Bon rapport qualité-prix", es: "Buena relación calidad-precio" },
    decides: { en: "the monthly total against similar homes", "zh-Hans": "每月总花费和类似房子相比", "zh-Hant": "每月總花費和類似的房子相比", fr: "le total par mois comparé à des logements similaires", es: "el total al mes frente a viviendas similares" },
    overlooked: { en: "Rent alone hides what the trips cost.", "zh-Hans": "只看房租，会漏掉交通费。", "zh-Hant": "只看房租，會漏掉交通費。", fr: "Le loyer seul cache le coût des transports.", es: "El alquiler solo no deja ver lo que cuesta el transporte." },
    needs: [],
    cues: [{ re: /\b(?:(?:the )?cheap(?:est)?|low(?:er)? rent|affordable|good (?:deal|value|price)|bargain|value for money|inexpensive|save money|tight budget|billigt?|billiga(?:ste)?|prisvart|pas cher|bon marche|abordable)\b|便宜|性价比(?:高)?|划算|实惠|省钱|预算(?:有限|紧|不多)|不要太贵|别太贵|不(?:会)?太贵|平价|cp ?值(?:高)?|高cp/ }],
    score(home, scene) { const off = scene.against?.(home); return off == null || !home.price ? UNKNOWN : computed(curve(off / (home.price - off), [-.25, 1], [0, .5], [.25, 0])); },
    fact(home, scene, lang) {
      const off = scene.against?.(home); if (off == null) return { en: "Too few similar homes to compare", "zh-Hans": "没有足够的类似房子可比", "zh-Hant": "沒有足夠的類似房子可比", fr: "Trop peu de logements similaires pour comparer", es: "Hay muy pocas viviendas similares para comparar" }[lang];
      if (Math.abs(off) < (home.price ?? 0) * .03) return { en: "About what similar homes ask", "zh-Hans": "和类似房子差不多", "zh-Hant": "和類似的房子差不多", fr: "Proche du prix des logements similaires", es: "Más o menos lo que piden viviendas similares" }[lang];
      return (off < 0 ? cheaper : dearer)[lang](money(Math.abs(off), scene.market));
    },
    ask: (_, __, lang) => ({ en: "What does the rent include, and when does it go up next?", "zh-Hans": "房租里包括什么？明年会涨吗？", "zh-Hant": "房租包含什麼？明年會漲嗎？", fr: "Que comprend le loyer, et quand sera-t-il révisé\u00a0?", es: "¿Qué incluye el alquiler? ¿Cuándo sube la próxima vez?" })[lang],
  },
];
export const knowledge = Object.fromEntries(rows.map(row => [row.id, row])) as Record<AimId, Knowledge>;
export const aimIds = rows.map(row => row.id);

const nearTo: Tell<[place: string]> = { en: to => `Near ${to}`, "zh-Hans": to => `离 ${to} 近`, "zh-Hant": to => `離 ${to} 近`, fr: to => `Près ${de(to)}`, es: to => `Cerca de ${to}` };
export const aimLabel = (aim: Pick<Aim, "id" | "mode">, goTo?: Place, lang: Lang = "en") => aim.id === "commute" && goTo ? nearTo[lang](goTo.name) : (aim.mode && knowledge[aim.id].modes?.[aim.mode]?.[lang]) || knowledge[aim.id].name[lang];
