/**
 * What people say, why they say it, and what decides it. One row per aim: the words, the measure, the score on an
 * absolute scale, the sentence that explains it and the question to ask at a viewing. New knowledge is a row here.
 */
import { direction, type Direction } from "../sun";
import type { Aim, AimId, Brief, Home, LatLon, Market, MeasureId, Place, Reason } from "./types";

export type Words = { en: string; zh: string; fr: string; sv: string };
/** Patterns run on text without accents, apostrophes, hyphens and capitals (see normalize in catalog/trace). */
export interface Cue {
  re: RegExp;
  mode?: string;
  weight?: number;
  /** "Too dark" and "not so dark" both ask for light, so a negation in front changes nothing. */
  complaint?: boolean;
}
export interface Scene { market: Market; brief: Pick<Brief, "goTo" | "people">; against?: (home: Home) => number | undefined }
export interface Verdict { score: number; basis: Reason["basis"] }
export interface Knowledge {
  id: AimId;
  name: Words;
  modes?: Record<string, { en: string; zh: string }>;
  /** What decides it, and what people overlook. */
  decides: { en: string; zh: string };
  overlooked: { en: string; zh: string };
  needs: MeasureId[];
  cues: Cue[];
  score(home: Home, scene: Scene, mode?: string): Verdict;
  fact(home: Home, scene: Scene, zh: boolean, mode?: string): string;
  ask(home: Home, scene: Scene, zh: boolean): string;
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
const hours = (h: number) => (Math.round(h * 10) / 10).toString();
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

const zhDirection: Record<Direction, string> = { north: "北", "north-east": "东北", east: "东", "south-east": "东南", south: "南", "south-west": "西南", west: "西", "north-west": "西北" };
const sideName = (azimuth: number, zh: boolean) => zh ? "朝" + zhDirection[direction(azimuth)] + "一侧" : "the " + direction(azimuth) + " side";
type SunSide = NonNullable<Home["place"]["sun"]>["sides"][number];
/** Which hours count, how many of them are plenty, and what they are called. */
const sunOf = (mode?: string) => mode === "morning" ? { of: (s: SunSide) => s.morning, full: 2.5, en: "morning sun in March", zh: "三月上午日照" }
  : mode === "evening" ? { of: (s: SunSide) => s.evening, full: 2.5, en: "late afternoon sun in March", zh: "三月傍晚日照" }
  : mode === "winter" ? { of: (s: SunSide) => s.december, full: 4, en: "sun in December", zh: "十二月日照" }
  : { of: (s: SunSide) => s.march, full: 6, en: "sun in March", zh: "三月日照" };
/** Mean hours over the sides. Publishers rarely say which side a home faces, so this is the honest expectation. */
export const meanSun = (home: Home, mode?: string) => home.place.sun?.sides.length ? mean(home.place.sun.sides.map(sunOf(mode).of)) : undefined;
const bestSide = (home: Home, mode?: string) => home.place.sun!.sides.reduce((a, b) => sunOf(mode).of(b) > sunOf(mode).of(a) ? b : a);
const worstSide = (home: Home, mode?: string) => home.place.sun!.sides.reduce((a, b) => sunOf(mode).of(b) < sunOf(mode).of(a) ? b : a);
/** Without the surroundings a floor says a little about light and view, never a lot. */
const byFloor = (home: Home): Verdict => home.floor == null ? UNKNOWN : published(curve(home.floor, [0, .38], [2, .5], [6, .62]));
const floorFact = (home: Home, zh: boolean, what: string, zhWhat: string) => home.floor == null
  ? zh ? `${zhWhat}还不知道` : `${what} is not known here yet`
  : zh ? `${home.floor === 0 ? "底层" : `地面以上第 ${home.floor} 层`}，${zhWhat}还没有计算` : `${home.floor <= 0 ? "Street level" : "Floor " + home.floor}, ${what.toLowerCase()} is not calculated here yet`;

/** Living rooms count as rooms in some countries and not in others. */
export const roomsWithDoors = (home: Home, market: Market) => home.rooms == null ? undefined : market.counts === "rooms" ? Math.max(0, home.rooms - 1) : home.rooms;
const size = (m2: number, market: Market, zh: boolean) => market.sizeUnit === "sqft" ? `${Math.round(m2 * 10.7639)} ${zh ? "平方英尺" : "sq ft"}` : `${Math.round(m2)} ${zh ? "平米" : "m²"}`;
const perPerson = (home: Home, scene: Scene) => home.size == null ? undefined : home.size / Math.max(1, scene.brief.people ?? 1);
const spaceScore = (m2: number) => curve(m2, [12, 0], [20, .25], [30, .5], [45, .75], [70, 1]);
const age = (home: Home, market: Market) => home.year == null ? undefined : Number(market.checkedAt.slice(0, 4)) - home.year;
const metres = (m: number, zh: boolean) => m >= 950 ? `${(m / 1000).toFixed(1)} ${zh ? "公里" : "km"}` : `${Math.round(m / 10) * 10} ${zh ? "米" : "m"}`;
const calm = (home: Home) => home.place.noise && 1 - home.place.noise.level;

const rows: Knowledge[] = [
  {
    id: "light", name: { en: "Sunlight", zh: "采光", fr: "Lumière", sv: "Ljus" },
    modes: { morning: { en: "Morning sun", zh: "早晨阳光" }, evening: { en: "Evening sun", zh: "傍晚阳光" }, winter: { en: "Winter sun", zh: "冬日阳光" }, literal: { en: "Big windows", zh: "大窗户" } },
    decides: { en: "hours of direct sun on that side at that floor", zh: "那一侧、那一层实际晒到太阳的小时数" },
    overlooked: { en: "Which way a window faces and what stands in front of it matter more than how big it is.", zh: "窗户朝哪边、前面有没有遮挡，比窗户大小更重要。" },
    needs: ["sun", "sky"],
    cues: [
      { re: /\b(?:morning (?:sun(?:light|shine)?|light)|sun(?:light|shine|ny)? (?:in the|every) mornings?|east facing|morgonsol|soleil (?:du|le) matin)\b|(?:早晨|早上|上午|清晨)(?:的|有|能|可以|会|要|晒(?:得)?到)*(?:阳光|太阳|日照|采光)|朝东|东向|晨光/, mode: "morning" },
      { re: /\b(?:(?:evening|afternoon|sunset) (?:sun(?:light|shine)?|light)|sun(?:light|shine|ny)? in the (?:evenings?|afternoons?)|west facing|sunsets?|kvallssol|soleil (?:du|le) soir)\b|(?:傍晚|下午|黄昏)(?:的|有|能|可以|会|要|晒(?:得)?到)*(?:阳光|太阳|日照|采光)|朝西|西向|夕阳|日落|西晒/, mode: "evening" },
      { re: /\b(?:winter (?:sun(?:light)?|light)|(?:sun(?:light|ny)?|light|bright) in (?:the )?winter|vintersol|soleil dhiver)\b|(?:冬天|冬季|冬日)(?:的|也|有|能|可以|会|要|晒(?:得)?到)*(?:阳光|太阳|日照|采光|也有阳光)/, mode: "winter" },
      { re: /\b(?:(?:big|large|huge|tall|lots of|many) windows?|floor to ceiling windows?|(?:stora|manga) fonster|(?:grandes?|larges) fenetres?|baies? vitrees?)\b|大窗户?|落地窗|窗户(?:要|得)?大|大玻璃窗/ },
      { re: /\b(?:too dark|dark|gloomy|dim|for mork|morkt?|(?:trop )?sombre)\b|太暗|昏暗|阴暗|很暗|暗/, complaint: true },
      { re: /\b(?:(?:good |great |natural |lots of |plenty of |more )*(?:day|sun)?light(?:er)?|sun(?:shine|light)?|sunny|sunnier|bright(?:er)?|well lit|sun ?filled|south facing|airy|ljusa?t?|ljusare|soligt?|soliga|sol|solljus|soderlage|valoisa|aurinkoinen|lumineu(?:x|se)|lumiere|ensoleillee?|soleil|plein sud)\b|采光(?:要)?(?:好|充足)?|阳光(?:充足|好)?|明亮|亮堂|敞亮|向阳|朝南|南向|日照(?:充足)?|晒(?:得)?到太阳|太阳|光线(?:好|充足)?|亮一?点/ },
    ],
    score(home, _, mode) {
      const sides = home.place.sun?.sides;
      if (!sides?.length) return home.place.sky != null ? computed(curve(home.place.sky, [.3, .2], [.9, .75])) : byFloor(home);
      const sun = sunOf(mode), direct = mean(sides.map(side => curve(sun.of(side), [0, 0], [sun.full / 3, .45], [sun.full * 2 / 3, .8], [sun.full, 1])));
      return computed(home.place.sky == null ? direct : direct * .85 + home.place.sky * .15);
    },
    fact(home, _, zh, mode) {
      if (!home.place.sun?.sides.length) return home.place.sky != null ? zh ? `窗外能看到 ${Math.round(home.place.sky * 100)}% 的天空` : `${Math.round(home.place.sky * 100)}% of the sky is open above the roofs` : floorFact(home, zh, "The sun", "日照");
      const sun = sunOf(mode), best = bestSide(home, mode), average = meanSun(home, mode)!, most = sun.of(best);
      if (most - sun.of(worstSide(home, mode)) < .8) return zh ? `${sun.zh}约 ${hours(average)} 小时` : `${hours(average)} h of ${sun.en}`;
      return zh ? `${sun.zh}平均 ${hours(average)} 小时，${sideName(best.azimuth, true)}有 ${hours(most)} 小时` : `${hours(average)} h of ${sun.en} on average, ${hours(most)} h on ${sideName(best.azimuth, false)}`;
    },
    ask(home, _, zh) {
      if (!home.place.sun?.sides.length) return zh ? "主要的窗户朝哪边？前面有楼挡着吗？" : "Which way do the main windows face, and what stands in front of them?";
      const best = bestSide(home), worst = worstSide(home);
      return zh ? `主要的窗户朝哪边？${sideName(best.azimuth, true)}三月有 ${hours(best.march)} 小时太阳，${sideName(worst.azimuth, true)}只有 ${hours(worst.march)} 小时。`
        : `Which way do the main windows face? In March ${sideName(best.azimuth, false)} gets ${hours(best.march)} h of sun and ${sideName(worst.azimuth, false)} ${hours(worst.march)} h.`;
    },
  },
  {
    id: "quiet", name: { en: "Quiet", zh: "安静", fr: "Calme", sv: "Lugnt" },
    decides: { en: "distance to big roads and rail", zh: "离大路和铁轨有多远" },
    overlooked: { en: "Noise comes from the street side. A courtyard side beats a high floor.", zh: "噪音来自临街一侧，朝院子比楼层高更管用。" },
    needs: ["noise"],
    cues: [
      { re: /\b(?:(?:too |so )?(?:noisy|loud)|noise|traffic noise|nois(?:e|y) neighbou?rs|(?:next to |near |by |on )(?:a |the )?(?:highway|motorway|freeway|main road|busy (?:road|street)|railway|train tracks)|bullrigt|buller|bruyante?|bruit)\b|(?:太)?吵(?:闹)?|噪音|噪声|嘈杂/, complaint: true },
      { re: /\b(?:quiet(?:er)?|silent|silence|peace(?:ful)?(?: and quiet)?|calm(?:er)?|sound ?proof(?:ed|ing)?|well insulated|low noise|light sleeper|(?:can |to )?sleep(?: well)?|tranquil|tyst(?:are)?|rauhalli(?:nen|sella)|hiljainen|lugnt?|lugna(?:re)?|calme|tranquille|silencieu(?:x|se))\b|安静(?:一?点)?|清静|隔音(?:好)?|不吵|宁静|睡眠(?:浅|不好)|静一?点/ },
    ],
    score: home => home.place.noise ? computed(1 - home.place.noise.level) : UNKNOWN,
    fact(home, _, zh) {
      const noise = home.place.noise; if (!noise) return zh ? "周边噪音还不知道" : "Noise is not known here yet";
      const level = noise.level < .3 ? zh ? "安静" : "Calm" : noise.level < .6 ? zh ? "有些声音" : "Some noise" : zh ? "吵" : "Loud";
      const rail = noise.rail && (!noise.road || noise.rail.metres < noise.road.metres) ? noise.rail : undefined;
      if (rail) return zh ? `${level}，离铁轨 ${metres(rail.metres, true)}` : `${level}, ${metres(rail.metres, false)} from the railway`;
      return noise.road ? zh ? `${level}，离 ${noise.road.name || "大路"} ${metres(noise.road.metres, true)}` : `${level}, ${metres(noise.road.metres, false)} from ${noise.road.name || "a big road"}` : zh ? `${level}，附近没有大路和铁轨` : `${level}, no big road or railway close by`;
    },
    ask: (home, _, zh) => home.place.noise?.road?.name ? zh ? `卧室朝院子还是朝 ${home.place.noise.road.name}？` : `Does the bedroom face the courtyard or ${home.place.noise.road.name}?` : zh ? "卧室临街还是朝院子？" : "Does the bedroom face the street or the courtyard?",
  },
  {
    id: "commute", name: { en: "Short commute", zh: "通勤", fr: "Trajet court", sv: "Kort resväg" },
    decides: { en: "minutes door to door to where you really go", zh: "到你真正要去的地方，门到门的时间" },
    overlooked: { en: "A station five minutes away beats a short distance on the map.", zh: "五分钟走到车站，比地图上离得近更重要。" },
    needs: ["transit"],
    cues: [
      { re: /\b(?:too far(?: away)?|far away|long commute|remote|for langt|trop loin)\b|太远|太偏|偏远/, complaint: true },
      { re: /\b(?:(?:(?:near|close to|in|next to) )?(?:the )?(?:down ?town|city cent(?:er|re)|centre ville|centrum|innerstan|keskusta(?:ssa)?|inner city|city)|(?:near |close to )?(?:the )?cent(?:er|re)|centralt?|centrala|(?:short|easy|good|quick|shorter|better) commute|commut(?:e|ing)|well connected|(?:good|near|close to|next to|by) (?:the |a )?(?:public )?(?:transit|transport(?:ation)?|metro|subway|tube|underground|stations?|train(?: station)?|tunnelbana(?:n)?|pendeltag)|(?:nara|pres du) (?:till )?(?:tunnelbanan?|metro|pendeltaget?|stationen)|(?:metro|subway|tube|train) (?:station )?(?:nearby|close by)|bra kommunikationer|closer)\b|市中心|市区|(?:近|靠近|离)?地铁(?:站)?(?:近|附近|旁边|旁)?|轻轨|车站附近|通勤(?:方便|短|近)?|交通(?:方便|便利)|上班(?:方便|近)|离(?:公司|学校|市中心)近(?:一?点)?|近一?点/ },
    ],
    score(home, scene) { const minutes = minutesTo(home, scene.brief.goTo, scene.market); return minutes == null ? UNKNOWN : computed(curve(minutes, [10, 1], [25, .75], [40, .45], [60, .1], [75, 0])); },
    fact(home, scene, zh) {
      const trip = tripTo(home, scene.brief.goTo, scene.market), to = scene.brief.goTo?.name ?? scene.market.centre.name;
      if (!trip) return zh ? `到 ${to} 的时间还不知道` : `The trip to ${to} is not known`;
      return trip.estimate ? zh ? `到 ${to} 约 ${trip.minutes} 分钟（按距离估算）` : `About ${trip.minutes} min to ${to}, estimated from distance` : zh ? `工作日早上到 ${to} ${trip.minutes} 分钟` : `${trip.minutes} min to ${to} on a weekday morning`;
    },
    ask: (home, _, zh) => home.place.transit ? zh ? `走到 ${home.place.transit.name} 真的只要几分钟吗？晚上几点停运？` : `How often does it run from ${home.place.transit.name} in the evening?` : zh ? "最近的车站在哪里？晚上几点停运？" : "Which stop is closest, and how often does it run in the evening?",
  },
  {
    id: "space", name: { en: "Space", zh: "空间", fr: "Espace", sv: "Yta" },
    decides: { en: "floor area for each person", zh: "每个人能分到的面积" },
    overlooked: { en: "Rooms divide space, they do not add it.", zh: "房间只是把空间隔开，并不会让空间变大。" },
    needs: [],
    cues: [
      { re: /\b(?:too (?:small|tiny|cramped)|tiny|cramped|for liten|for trangt?|trop petit)\b|太小|太挤|拥挤|局促/, complaint: true },
      { re: /\b(?:spacious|roomy|roomier|big(?:ger)?|larger?|generous|open plan|(?:more|lots of|plenty of|enough) (?:space|room)|space|stort?|stora|storre|rymligt?|rymliga|spacieu(?:x|se)|plus grande?|grande?s?)\b|宽敞|空间(?:要)?大|空间|大一?点|大一些|更大|大房子|开阔|不局促/ },
    ],
    score(home, scene) { const m2 = perPerson(home, scene); return m2 == null ? UNKNOWN : published(spaceScore(m2)); },
    fact(home, scene, zh) {
      if (home.size == null) return zh ? "面积没有公布" : "The size is not published";
      const people = scene.brief.people ?? 1, whole = size(home.size, scene.market, zh);
      return people > 1 ? zh ? `${whole}，每人 ${size(home.size / people, scene.market, true)}` : `${whole}, ${size(home.size / people, scene.market, false)} each` : whole;
    },
    ask: (_, __, zh) => zh ? "有平面图吗？走廊和墙占了多少面积？" : "Is there a floor plan? How much of the size is hallway?",
  },
  {
    id: "outdoors", name: { en: "Outdoors", zh: "户外", fr: "Extérieur", sv: "Ute" },
    modes: { park: { en: "Near a park", zh: "靠近公园" }, water: { en: "Near water", zh: "靠近水边" } },
    decides: { en: "a balcony and its sun, or a park or water within a short walk", zh: "阳台和它的日照，或者走几步就到的公园和水边" },
    overlooked: { en: "A park around the corner can replace a balcony for less.", zh: "转角的公园能替代阳台，而且更便宜。" },
    needs: ["park", "water"],
    cues: [
      { re: /\b(?:(?:near |close to |next to |by )?(?:the |a )?(?:parks?|forest|nature|green ?spaces?|greenery|woods)|(?:nara )?(?:skog(?:en)?|natur(?:en)?|parken)|(?:pres dun )?parcs?|foret|running trails?|jogging)\b|(?:靠近|近)?公园(?:附近|旁边|旁)?|绿地|绿化|森林|大自然|跑步/, mode: "park" },
      { re: /\b(?:(?:near |close to |next to |by )?(?:the |a )?(?:water(?:front)?|lakes?|sea|ocean|beach|river|canal)|(?:nara )?(?:vatten|vattnet|sjon?|havet)|(?:pres de )?leau|(?:un |le )lac|la mer)\b|(?:靠近|近)?(?:水边|湖边?|海边?|河边?)(?:附近)?/, mode: "water" },
      { re: /\b(?:outdoor (?:space|area)|outdoors|outside space|somewhere to sit outside|patio|terrace|uteplats|terrasse?|exterieur)\b|户外|露台|室外空间/ },
    ],
    score(home, _, mode) {
      const park = near(home.place.park?.metres, 900), water = near(home.place.water?.metres, 900);
      if (mode === "park" || mode === "water") { const one = mode === "park" ? park : water; return one == null ? UNKNOWN : computed(one); }
      const close = park == null && water == null ? undefined : Math.max(park ?? 0, water ?? 0), balcony = home.features.balcony || home.features.yard;
      if (balcony) { const sun = meanSun(home); return published(.65 + (close ?? .4) * .2 + (sun == null ? .05 : curve(sun, [0, 0], [5, .15]))); }
      return close == null ? home.features.balcony === false ? published(.15) : UNKNOWN : computed(close * .65);
    },
    fact(home, _, zh, mode) {
      const { park, water } = home.place, parts: string[] = [], balcony = home.features.yard ? zh ? "有院子" : "A yard" : home.features.balcony ? zh ? "有阳台" : "A balcony" : "";
      if (balcony && !mode) parts.push(balcony);
      const spot = mode === "water" ? water : mode === "park" ? park : water && (!park || water.metres < park.metres) ? water : park;
      const sea = spot?.name === "Sea";
      if (spot) parts.push(zh ? `离${sea ? "海边" : ` ${spot.name || (spot === water ? "水边" : "公园")}`} ${metres(spot.metres, true)}` : `${metres(spot.metres, false)} to ${sea ? "the sea" : spot.name || (spot === water ? "the water" : "a park")}`);
      return parts.join(zh ? "，" : ", ") || (zh ? "有没有阳台没有说明" : "No balcony is stated");
    },
    ask: (home, _, zh) => home.features.balcony ? zh ? "阳台朝哪边？有多大？" : "Which way does the balcony face, and does a table fit?" : zh ? "有阳台或公共院子吗？" : "Is there a balcony or a shared courtyard?",
  },
  {
    id: "view", name: { en: "Open view", zh: "视野", fr: "Vue", sv: "Utsikt" },
    decides: { en: "how much sky is open above the roofs around it", zh: "周围屋顶之上能看到多少天空" },
    overlooked: { en: "The fourth floor in a low area sees more than the tenth among towers.", zh: "矮楼区的四楼，比高楼群里的十楼看得更远。" },
    needs: ["sky"],
    cues: [{ re: /\b(?:(?:good |great |nice |open |sea |lake |city )*views?|(?:(?:on )?(?:a |the )?(?:high(?:er)?|upper|top)) floors?|penthouse|high up|skyline|utsikt|hogt? (?:upp|vaning)|hogst upp|vue|etage eleve|dernier etage)\b|视野(?:好|开阔)?|景观|风景|看得远|高楼层|高层|顶楼|顶层|楼层(?:要)?高(?:一?点)?/ }],
    score: home => home.place.sky != null ? computed(curve(home.place.sky, [.35, 0], [.6, .4], [.8, .8], [.92, 1])) : byFloor(home),
    fact: (home, _, zh) => home.place.sky != null ? zh ? `窗外能看到 ${Math.round(home.place.sky * 100)}% 的天空` : `${Math.round(home.place.sky * 100)}% of the sky is open above the roofs` : floorFact(home, zh, "The view", "视野"),
    ask: (_, __, zh) => zh ? "从客厅窗户看出去是什么？对面要盖新楼吗？" : "What do you see from the living room, and is anything planned across the street?",
  },
  {
    id: "daily", name: { en: "Shops close by", zh: "生活便利", fr: "Commerces", sv: "Nära service" },
    modes: { gym: { en: "Near a gym", zh: "靠近健身房" } },
    decides: { en: "walking distance to groceries", zh: "走到超市要多远" },
    overlooked: { en: "One good grocery shop close by matters more than a mall further away.", zh: "楼下有个超市，比远处的商场更有用。" },
    needs: ["grocery", "gym"],
    cues: [
      { re: /\b(?:near |close to |next to )?(?:the |a )?(?:gyms?|fitness|gymmet|salle de sport)\b|(?:靠近|近)?健身房/, mode: "gym" },
      { re: /\b(?:(?:near|close to|next to|by|walk(?:ing distance)? to) )?(?:the |a )?(?:shops?|shopping|grocer(?:y|ies)(?: stores?)?|supermarkets?|(?:grocery |food )stores?|mataffar|affarer|supermarches?|commerces|amenities)\b|(?:靠近|近)?(?:超市|商店|商场|菜市场)(?:近|附近)?|买菜(?:方便|近)?|生活(?:方便|便利)|购物方便/ },
    ],
    score(home, _, mode) { const one = near((mode === "gym" ? home.place.gym : home.place.grocery)?.metres, 1300); return one == null ? UNKNOWN : computed(one); },
    fact(home, _, zh, mode) {
      const spot = mode === "gym" ? home.place.gym : home.place.grocery, name = mode === "gym" ? zh ? "健身房" : "a gym" : zh ? "超市" : "groceries";
      return spot ? zh ? `离 ${spot.name || name} ${metres(spot.metres, true)}` : `${metres(spot.metres, false)} to ${spot.name || name}` : zh ? `最近的${name}还不知道` : `The way to ${name} is not known yet`;
    },
    ask: (_, __, zh) => zh ? "平时在哪里买菜？" : "Where do people here buy their groceries?",
  },
  {
    id: "work", name: { en: "Room to work", zh: "居家办公", fr: "Télétravail", sv: "Arbetsplats" },
    decides: { en: "a room with a door that nobody sleeps in, or enough size", zh: "一个能关门、没人睡觉的房间，或者足够的面积" },
    overlooked: { en: "A calm, light corner in a larger room can do the job of an extra room.", zh: "大房间里安静明亮的一角，也能代替多出来的一间。" },
    needs: ["noise", "sun"],
    cues: [{ re: /\b(?:home office|office(?: (?:space|room))?|study(?: room)?|work(?:ing)? (?:from|at) home|wfh|remote work|(?:room|space|place) (?:to|for) work|extra room|(?:a|with) den|hemmakontor|arbetsrum|jobbar hemifran|teletravail|bureau)\b|居家办公|在家(?:办公|工作|上班)|书房|办公(?:室|间|区)?|工作间/ }],
    score(home, scene) {
      const doors = roomsWithDoors(home, scene.market), people = scene.brief.people ?? 1, sleeping = Math.ceil(people / 2), m2 = perPerson(home, scene);
      const extra = doors == null ? undefined : doors > sleeping ? 1 : doors === sleeping ? .4 : .1;
      const all = known([[extra, .5], [m2 == null ? undefined : spaceScore(m2), .25], [calm(home), .15], [meanSun(home) == null ? undefined : curve(meanSun(home)!, [0, .2], [4, 1]), .1]]);
      return all && all.share >= .5 ? published(all.score) : UNKNOWN;
    },
    fact(home, scene, zh) {
      const doors = roomsWithDoors(home, scene.market), sleeping = Math.ceil((scene.brief.people ?? 1) / 2);
      if (doors == null) return zh ? "房间数没有公布" : "The number of rooms is not published";
      return doors > sleeping ? zh ? "多出一间能关门的房间" : "A spare room with a door" : zh ? `没有多余的房间${home.size ? "，" + size(home.size, scene.market, true) : ""}` : `No spare room${home.size ? ", " + size(home.size, scene.market, false) : ""}`;
    },
    ask: (_, __, zh) => zh ? "哪间能放下书桌？网速多少？" : "Where does a desk fit, and how fast is the internet?",
  },
  {
    id: "family", name: { en: "Good for children", zh: "适合孩子", fr: "Famille", sv: "Barnvänligt" },
    decides: { en: "rooms, school, park, a calm street and a lift for the pram", zh: "房间、学校、公园、安静的街道和能推婴儿车的电梯" },
    overlooked: { en: "The way to school and the park is walked every day.", zh: "去学校和公园的路，每天都要走。" },
    needs: ["school", "park", "noise"],
    cues: [{ re: /\b(?:kids?|child(?:ren)?|bab(?:y|ies)|toddlers?|(?:my |our |two )sons?|(?:my |our |two )?daughters?|famil(?:y|ies)(?: friendly)?|(?:good |near |near a |close to )*schools?|day ?care|kindergarten|playgrounds?|barn(?:en)?|barnvanligt?|familj(?:en)?|bebis|skolor|skolan?|forskola|dagis|enfants?|famille|ecoles?|creche|bebe)\b|孩子|小孩|宝宝|儿子|女儿|亲子|学区|上学|幼儿园|(?:离)?学校(?:近|附近)?|婴儿/ }],
    score(home, scene) {
      const doors = roomsWithDoors(home, scene.market), step = home.features.lift || (home.floor != null && home.floor <= 1) ? 1 : home.features.lift === false ? .2 : undefined;
      const all = known([[doors == null ? undefined : curve(doors, [0, 0], [1, .35], [2, .75], [3, 1]), .4], [near(home.place.school?.metres, 1500), .2], [near(home.place.park?.metres, 900), .15], [calm(home), .15], [step, .1]]);
      return all && all.share >= .4 ? computed(all.score) : UNKNOWN;
    },
    fact(home, scene, zh) {
      const doors = roomsWithDoors(home, scene.market), { school, park } = home.place, parts: string[] = [];
      if (doors != null) parts.push(zh ? doors ? `${Math.floor(doors)} 间卧室` : "没有独立卧室" : doors >= 1 ? `${Math.floor(doors)} bedroom${doors >= 2 ? "s" : ""}` : "No separate bedroom");
      if (school) parts.push(zh ? `离学校 ${metres(school.metres, true)}` : `${metres(school.metres, false)} to ${school.name || "a school"}`);
      else if (park) parts.push(zh ? `离公园 ${metres(park.metres, true)}` : `${metres(park.metres, false)} to ${park.name || "a park"}`);
      return parts.join(zh ? "，" : ", ") || (zh ? "还不知道" : "Not known yet");
    },
    ask: (_, __, zh) => zh ? "婴儿车放在哪里？这个地址分到哪所学校？" : "Where does the pram stand, and which school takes this address?",
  },
  {
    id: "pets", name: { en: "Pets welcome", zh: "可养宠物", fr: "Animaux", sv: "Husdjur" },
    decides: { en: "whether pets are allowed, and a park close by", zh: "是否允许养宠物，附近有没有公园" },
    overlooked: { en: "A park within five minutes matters twice a day.", zh: "五分钟内的公园，每天要用两次。" },
    needs: ["park"],
    cues: [{ re: /\b(?:(?:pet|dog|cat) friendly|(?:pets?|dogs?|cats?|pupp(?:y|ies)|kittens?)(?: (?:are |is )?(?:allowed|ok|okay|welcome))?|hund(?:en|ar|vanligt)?|koiran?|kissan?|katt(?:en|er)?|husdjur|chiens?|(?:un |mon |deux )chats?|animaux)\b|宠物|养狗|养猫|遛狗|狗狗?|猫咪?|小狗|小猫/ }],
    score(home) {
      const park = near(home.place.park?.metres, 900);
      if (home.features.pets === false) return published(0);
      if (home.features.pets) return published(.7 + (park ?? .5) * .3);
      return park == null ? UNKNOWN : computed(.3 + park * .4);
    },
    fact(home, _, zh) {
      const allowed = home.features.pets == null ? zh ? "没有说明能否养宠物" : "Pets are not mentioned" : home.features.pets ? zh ? "允许养宠物" : "Pets are allowed" : zh ? "不允许养宠物" : "Pets are not allowed";
      const park = home.place.park && (zh ? `离公园 ${metres(home.place.park.metres, true)}` : `${metres(home.place.park.metres, false)} to ${home.place.park.name || "a park"}`);
      return !park ? allowed : home.features.pets == null ? `${park}${zh ? "，" : ", "}${zh ? allowed : "pets are not mentioned"}` : `${allowed}${zh ? "，" : ", "}${park}`;
    },
    ask: (_, __, zh) => zh ? "允许养狗或养猫吗？" : "Are dogs and cats allowed?",
  },
  {
    id: "ease", name: { en: "No stairs", zh: "不爬楼", fr: "Sans escalier", sv: "Utan trappor" },
    decides: { en: "a lift, or a low floor", zh: "有电梯，或者楼层低" },
    overlooked: { en: "A low floor without a lift is often cheaper and does the same job.", zh: "没有电梯的低楼层往往更便宜，效果一样。" },
    needs: [],
    cues: [
      { re: /\b(?:(?:no|avoid|without|hate|cant (?:climb|do)|few) stairs|(?:low|lower) floors?|walk ups?|bad knees?|(?:utan|inga) trappor|sans escaliers?)\b|(?:不(?:想)?|少|别|怕)爬楼梯?|不用爬楼|低楼层|楼层(?:要)?低|腿脚不(?:便|好)|膝盖不好/, complaint: true },
    ],
    score: home => home.features.lift || (home.floor != null && home.floor <= 0) ? published(1) : home.floor == null ? UNKNOWN : published(curve(home.floor, [1, .8], [2, .5], [4, .1]) + (home.features.lift === false ? 0 : .1)),
    fact(home, _, zh) {
      const floor = home.floor == null ? zh ? "楼层没有公布" : "floor not published" : home.floor <= 0 ? zh ? "底层" : "street level" : zh ? `地面以上第 ${home.floor} 层` : `floor ${home.floor}`;
      const lift = home.features.lift == null ? zh ? "没有说明有没有电梯" : "No lift is stated" : home.features.lift ? zh ? "有电梯" : "A lift" : zh ? "没有电梯" : "No lift";
      return `${lift}${zh ? "，" : ", "}${floor}`;
    },
    ask: (_, __, zh) => zh ? "从街上到门口有几级台阶？" : "How many steps are there from the street to the door?",
  },
  {
    id: "condition", name: { en: "New or renovated", zh: "新或翻新过", fr: "Neuf ou rénové", sv: "Nytt eller renoverat" },
    decides: { en: "the year it was built and whether it was renovated", zh: "建造年份和是否翻新过" },
    overlooked: { en: "The premium for new is usually the largest one.", zh: "为“新”付的溢价，通常是最大的一笔。" },
    needs: [],
    cues: [
      { re: /\b(?:too old|run ?down|shabby|outdated|for gammalt?|trop vieux)\b|太旧|太老|破旧|老旧/, complaint: true },
      { re: /\b(?:renovated|refurbished|modern|newer|new(?! (?:to|york|here|job|in\b))|updated|move in ready|good condition|fresh|nyrenoverat?|renoverat?|modernt?|nyare|nytt?|frascht?|neuf|neuve|renovee?|moderne)\b|装修(?:好|新)?|精装(?:修)?|翻新(?:过)?|新一?点|比较新|现代|拎包入住/ },
    ],
    score(home, scene) {
      const years = age(home, scene.market);
      if (home.features.newBuild) return published(1);
      if (home.features.renovated) return published(.85);
      return years != null ? published(curve(years, [3, 1], [15, .8], [40, .4], [80, .25])) : home.features.newBuild === false ? published(.4) : UNKNOWN;
    },
    fact: (home, _, zh) => home.features.newBuild ? zh ? "新建" : "Newly built" : home.features.renovated ? zh ? "翻新过" : "Renovated" : home.year != null ? zh ? `建于 ${home.year} 年` : `Built in ${home.year}` : home.features.newBuild === false ? zh ? "不是新建" : "Not newly built" : zh ? "建造年份没有公布" : "The year is not published",
    ask: (_, __, zh) => zh ? "厨房、浴室和管道是哪一年换的？" : "When were the kitchen, the bathroom and the pipes last replaced?",
  },
  {
    id: "storage", name: { en: "Storage", zh: "储物", fr: "Rangement", sv: "Förvaring" },
    decides: { en: "published storage, and size", zh: "公布的储物间，以及面积" },
    overlooked: { en: "A cellar room replaces several square metres of rent.", zh: "一间地下储物室，能省下好几平米的租金。" },
    needs: [],
    cues: [{ re: /\b(?:(?:lots of |more |enough )?(?:storage|closets?|wardrobes?)(?: space)?|(?:room|space|somewhere|place|a place) (?:for|to (?:store|keep|put)) (?:my |our |the )?(?:things|stuff|bikes?|bicycles?)|forvaring|forrad|garderober|rangements?|placards?|une cave)\b|储物(?:间|空间)?|收纳(?:空间)?|衣柜|东西(?:很)?多/ }],
    score: (home, scene) => home.features.storage ? published(.9) : home.size == null ? UNKNOWN : published(curve(perPerson(home, scene)!, [20, .25], [70, .7]) * (home.features.storage === false ? .6 : 1)),
    fact: (home, scene, zh) => home.features.storage ? zh ? "有储物间" : "Has storage" : zh ? `没有说明储物间${home.size ? "，" + size(home.size, scene.market, true) : ""}` : `No storage is stated${home.size ? ", " + size(home.size, scene.market, false) : ""}`,
    ask: (_, __, zh) => zh ? "有地下储物室或阁楼吗？" : "Is there a cellar or attic room that belongs to it?",
  },
  {
    id: "soon", name: { en: "Get it soon", zh: "尽快入住", fr: "Vite", sv: "Snart" },
    decides: { en: "how homes are given out and how long people waited", zh: "房子怎么分配，别人等了多久" },
    overlooked: { en: "A lottery or a quick home does not count your years in the queue.", zh: "抽签和快速分配的房子，不看你排了多少年队。" },
    needs: [],
    cues: [{ re: /\b(?:soon|asap|quick(?:ly)?|right away|immediate(?:ly)?|urgent(?:ly)?|short(?:er)? (?:queue|wait)|no (?:queue|wait(?:ing)?)|without (?:a )?(?:queue|waiting)|move in now|next month|snart|snabbt?|kort ko|utan ko|vite|rapidement|tout de suite)\b|尽快|马上|很快|立刻|急(?:着|需|租)?|排队(?:短|少|时间短)|不(?:用|想)排队|早点入住|下个月/ }],
    score({ access }) {
      if (access.kind === "open") return published(1);
      if (access.kind === "lottery") return published(.7);
      const years = access.queueYears ? curve((access.queueYears[0] * 2 + access.queueYears[1]) / 3, [0, .9], [2, .65], [5, .3], [12, 0]) : undefined;
      return years == null ? access.quick ? published(.7) : access.kind === "application" ? published(.6) : UNKNOWN : published(access.quick ? Math.min(1, years + .15) : years);
    },
    fact({ access }, _, zh) {
      if (access.kind === "open") return zh ? "可以直接申请" : "Open to apply directly";
      if (access.kind === "lottery") return zh ? "抽签分配" : "Given out by lottery";
      if (access.queueYears) { const [from, to] = access.queueYears, years = from === to ? `${from}` : zh ? `${from} 到 ${to}` : `${from} to ${to}`; return zh ? `类似的房子排了 ${years} 年` : `Similar homes took ${years} years of queueing`; }
      return access.kind === "application" ? zh ? "需要申请" : "By application" : zh ? "排队时间没有公布" : "The queue is not published";
    },
    ask: (_, __, zh) => zh ? "最早什么时候能入住？现在有多少人在排？" : "When can you move in, and how many people are ahead?",
  },
  {
    id: "value", name: { en: "Good value", zh: "划算", fr: "Bon prix", sv: "Prisvärt" },
    decides: { en: "the monthly total against similar homes", zh: "每月总花费和类似房子相比" },
    overlooked: { en: "Rent alone hides power and travel.", zh: "只看房租，会漏掉电费和交通费。" },
    needs: [],
    cues: [{ re: /\b(?:cheap(?:est)?|affordable|good (?:deal|value|price)|bargain|value for money|inexpensive|save money|tight budget|billigt?|billiga(?:ste)?|prisvart|pas cher|bon marche|abordable)\b|便宜|性价比(?:高)?|划算|实惠|省钱|预算(?:有限|紧|不多)|不要太贵|别太贵/ }],
    score(home, scene) { const off = scene.against?.(home); return off == null || !home.price ? UNKNOWN : computed(curve(off / (home.price - off), [-.25, 1], [0, .5], [.25, 0])); },
    fact(home, scene, zh) {
      const off = scene.against?.(home); if (off == null) return zh ? "没有足够的类似房子可比" : "Too few similar homes to compare";
      const amount = money(Math.abs(off), scene.market);
      if (Math.abs(off) < (home.price ?? 0) * .03) return zh ? "和类似房子差不多" : "About what similar homes ask";
      return zh ? `比类似房子${off < 0 ? "便宜" : "贵"} ${amount}` : `${amount} ${off < 0 ? "less" : "more"} than similar homes`;
    },
    ask: (_, __, zh) => zh ? "房租里包括什么？明年会涨吗？" : "What does the rent include, and when does it go up next?",
  },
];
export const knowledge = Object.fromEntries(rows.map(row => [row.id, row])) as Record<AimId, Knowledge>;
export const aimIds = rows.map(row => row.id);

export const aimLabel = (aim: Pick<Aim, "id" | "mode">, goTo?: Place, zh = false) => aim.id === "commute" && goTo ? zh ? `离 ${goTo.name} 近` : `Near ${goTo.name}`
  : (aim.mode && knowledge[aim.id].modes?.[aim.mode]?.[zh ? "zh" : "en"]) || knowledge[aim.id].name[zh ? "zh" : "en"];

const formats = new Map<string, Intl.NumberFormat>();
export function money(amount: number, market: Pick<Market, "locale" | "currency">) {
  const key = market.locale + market.currency;
  if (!formats.has(key)) formats.set(key, new Intl.NumberFormat(market.locale, { style: "currency", currency: market.currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: 0 }));
  return formats.get(key)!.format(Math.round(amount));
}
export const sizeLabel = (squareMetres: number, market: Pick<Market, "sizeUnit">) => market.sizeUnit === "sqft" ? `${Math.round(squareMetres * 10.7639)} sq ft` : `${Math.round(squareMetres * 10) / 10} m²`;
