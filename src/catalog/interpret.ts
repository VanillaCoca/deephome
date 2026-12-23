/** Translate everyday housing requests into conditions we can verify in the catalog. */
import { inOrder, normalize, Traced, type Range, type Span } from "./trace";

export { normalize };
export const tokens = (value: string) => normalize(value).match(/[\p{L}\p{N}]+/gu) || [];

export const concepts = [
  { key: "workspace", label: "Dedicated workspace", ask: /\b(?:work(?:ing)? from home|home office|office space|(?:place|room|space) to work|den)\b|居家办公|书房/i, fact: /\bden\b|home office|office space/ },
  { key: "storage", label: "Storage", ask: /\b(?:storage|room for my things|locker)\b|储物|收纳/i, fact: /storage|locker/ },
  { key: "in-suite-laundry", label: "In-suite laundry", ask: /\b(?:in (?:suite|unit) (?:laundry|washer)|own washer|private laundry)\b|室内洗衣|独立洗衣/i, fact: /in (?:suite|unit) laundry|laundry in (?:suite|unit)/ },
  { key: "parking-included", label: "Parking included", ask: /\b(?:free parking|parking included|included parking)\b|免费停车/i, fact: /parking included|free parking|included parking/ },
  { key: "air-conditioning", label: "Air conditioning", ask: /\b(?:air condition(?:ed|ing)|central air|air con)\b|空调/i, fact: /air condition|central air/ },
  { key: "yard", label: "Yard", ask: /\b(?:yards?|backyards?|outdoor yard)\b|院子|庭院/i, fact: /yard/ },
  { key: "co-op", label: "Co-operative housing", ask: /\bco[\s-]?(?:ops?|operatives?)\b|合作社|合作住房/i, fact: /co\s?(?:op(?:erative)?s?)\b/ },
  { key: "accessible", label: "Accessible housing", ask: /\b(?:wheelchair(?: accessible)?|accessible|accessibility|barrier free|step free|mobility friendly)\b|无障碍|轮椅/i, fact: /wheelchair|accessible|barrier free|adapted units/ },
  { key: "balcony", label: "Balcony", ask: /\bbalcon(?:y|ies|s)?\b|阳台/i, fact: /balcon/ },
  { key: "parking", label: "Parking", ask: /\b(?:parking(?: space)?|somewhere to park|car space)\b|车位|停车/i, fact: /parking/ },
  { key: "elevator", label: "Elevator", ask: /\b(?:elevators?|lifts?|no stairs)\b|电梯/i, fact: /elevator|lift access/ },
  { key: "pets", label: "Pets allowed", ask: /\b(?:(?:room|space|place) for (?:(?:the|an?|my|our|one|two|three|\d+) )?(?:dogs?|cats?|pets?)|(?:pet|dog|cat) ?friendly|(?:pets?|dogs?|cats?)(?: (?:are |is )?(?:allowed|permitted|welcome|ok|okay))?)\b|宠物|养狗|养猫/i, fact: /pet friendly|pets? (?:permitted|allowed)|(?:dog|cat)s? (?:welcome|allowed)/ },
  { key: "laundry", label: "Laundry", ask: /\b(?:laundry|washing machine|washer)\b|洗衣/i, fact: /laundry|washer/ },
  { key: "heat", label: "Heat included", ask: /\bheat(?:ing)? included\b|包暖气/i, fact: /heat.*included|includes heat/ },
  { key: "electricity", label: "Electricity included", ask: /\b(?:electricity|hydro) included\b|包电/i, fact: /(?:hydro|electricity) included/ },
  { key: "utilities", label: "Included utilities", ask: /\b(?:utilities included|bills included)\b|包水电/i, fact: /(?:hydro|electricity|water|utilities) included|includes (?:hydro|electricity|heat)/ },
  { key: "seniors", label: "Seniors housing", ask: /\b(?:seniors?|older adults?|elderly|retirees?)\b|老人|长者/i, fact: /senior|older adult|elderly/ },
  { key: "family", label: "Family housing", ask: /\b(?:famil(?:y|ies)(?: friendly)?|children|kids)\b|家庭|孩子/i, fact: /famil(?:y|ies)/ },
  { key: "affordable", label: "Affordable housing", ask: /\b(?:affordable|subsidized|subsidised|low income|rent geared to income|non market|social housing)\b|保障房|廉租|可负担/i, fact: /affordable|subsidized|subsidised|non market|rent geared|supportive housing/ },
  { key: "land", label: "Residential land", ask: /\b(?:vacant lots?|residential lots?|lots?|land|parcels?)\b|地块|土地/i, fact: /vacant lot|residential lot|land|parcel/ },
  { key: "townhouse", label: "Townhouse", ask: /\b(?:town\s?(?:homes?|houses?)|row houses?)\b|联排|镇屋/i, fact: /town ?(?:house|home)|row house/ },
  { key: "apartment", label: "Apartment", ask: /\b(?:apartments?|flats?)\b|公寓/i, fact: /apartment|multi unit/ },
  { key: "park", label: "Within 1 km of a park", ask: /\b(?:parks?|greenspace|green space|greenery)\b|公园|绿地/i, fact: /$^/ },
  { key: "transit", label: "Within 1 km of rail transit", ask: /\b(?:public (?:transportation|transport|transit)|rapid transit|subways?|skytrain|metro|ttc|transit|train station|car free|without a car)\b|轨道交通|地铁|天车|轻轨/i, fact: /$^/ },
];
export type Concept = typeof concepts[number];
export const cityAliases: Record<string, string[]> = {
  Toronto: ["多伦多"], Vancouver: ["温哥华"], Edmonton: ["埃德蒙顿"], Saskatoon: ["萨斯卡通"], Winnipeg: ["温尼伯"], Calgary: ["卡尔加里"], Ottawa: ["渥太华"], Montreal: ["蒙特利尔"], Boston: ["波士顿"], Cambridge: ["剑桥"],
};
const numbers: Record<string, number> = {zero:0,one:1,two:2,three:3,four:4,five:5,six:6,一:1,两:2,二:2,三:3,四:4,五:5,六:6};
const stop = new Set(("a an the i id im we wed my our is it am in on near by around close with for of at to from and or that me show find looking want need must have would like ideally prefer preferably place places property properties home homes house houses housing building buildings canada canadian within where walk walking distance steps short next easy access friendly more please has includes included for which as can live do cad dollars month monthly per about somewhere").split(" "));
const statusPatterns = [
  ["housing-directory", /\b(?:housing directory|directory)\b|住房名录|名录/gi],
  ["waitlist", /\b(?:wait(?:ing)?\s?lists?|liste dattente)\b|轮候|候补/gi],
  ["for-rent", /\b(?:for rent|to rent|rentals?|rent(?:ing)?|lease)\b|出租|租房|租/gi],
  ["for-sale", /\b(?:for sale|to buy|buy(?:ing)?|purchase|sale)\b|出售|买房|买/gi],
] as const;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function localize(query: Traced) {
  return query
    .reword(/\bmoins de\b/g," under ")
    .reword(/\b(?:pres (?:du|de la|des|de)|proche (?:du|de la|des|de))\b/g, " near ")
    .reword(/\ba louer\b|\blocation\b/g," for rent ").reword(/\ba (?:acheter|vendre)\b/g," for sale ")
    .reword(/\b(?:stationnement|parking) inclus\b/g," parking included ").reword(/\bstationnement\b/g," parking ")
    .reword(/\bfauteuil roulant\b/g,"wheelchair").reword(/\bascenseur\b/g,"elevator")
    .reword(/\bparcs?\b/g,"park").reword(/\bchambres?\b/g,"bedrooms").reword(/\bdeux\b/g,"two").reword(/\btrois\b/g,"three")
    .reword(/\b(?:appartements?)\b/g,"apartment").take(/\b(?:logements?|je|cherche|avec|et|des?|du|une?|au|la|le|dans|pour)\b/g)
    .reword(/(?:低于|最多|不高于|不超过)\s*/g," under ")
    .reword(/([\d,.]+\s*(?:万)?)\s*(?:加元|元|刀)?\s*(?:以内|以下)/g, match => " under " + match[1] + " ")
    .reword(/月租(?:金)?/g," rent ").take(/(?:加元|每月|一个月)/g);
}

const typedQuery = (params: URLSearchParams) => (params.get("q") || params.get("intent") || "").slice(0,350);
export const traceQuery = (params: URLSearchParams) => Traced.normalized(typedQuery(params));
const dollars = (amount: number) => "$" + amount.toLocaleString("en-CA");

/**
 * `spans` are the words that decided a condition. `termSpans` are the words left over, which are looked up as
 * plain text in each record. A word that a filter overruled is in neither.
 */
export function interpret(params: URLSearchParams, cities: string[], query = traceQuery(params)) {
  let text = localize(query);
  const interpreted: string[] = [];
  const spans: Span[] = [];
  const mark = (key: string, label: string, ranges: Range[]) => spans.push(...ranges.map(([start, end]) => ({ start, end, label, key })));
  let city = params.get("city")?.trim() || "";
  for (const name of new Set([...cities, ...Object.keys(cityAliases)])) {
    const pattern = new RegExp(["\\b"+esc(normalize(name))+"\\b", ...(cityAliases[name] ?? [])].join("|"), "gi");
    text = text.take(pattern, (_, ranges) => {
      city ||= name;
      if (normalize(city) === normalize(name)) mark("city", name, ranges);
    });
  }
  if (city) interpreted.push(city);
  let maxPrice = positive(params.get("maxPrice"));
  let minPrice = positive(params.get("minPrice"));
  const money = (amount: string, unit?: string) => Number(amount.replaceAll(",","")) * ({k:1e3,thousand:1e3,m:1e6,million:1e6,"万":1e4}[unit ?? ""] ?? 1);
  text = text.take(/\bbetween\s*\$?([\d,.]+)\s*(k|m|万)?\s+and\s+\$?([\d,.]+)\s*(k\b|m\b|万)?/i, ([, low, lowUnit, high, highUnit], ranges) => {
    const from = money(low,lowUnit || highUnit), to = money(high,highUnit);
    if (minPrice == null && maxPrice == null) mark("maxPrice", dollars(from) + " to " + dollars(to), ranges);
    minPrice ??= from; maxPrice ??= to;
  });
  text = text.take(/(?:\b(?:over|above|at least|more than)\s*(?:(?:usd?|cad?)\s*)?\$\s*|高于\s*)([\d,.]+)\s*(million|thousand|k\b|m\b|万)?/i, ([, amount, unit], ranges) => {
    if (minPrice == null) mark("minPrice", "From " + dollars(money(amount,unit)), ranges);
    minPrice ??= money(amount,unit);
  });
  const budget = /(?:\b(?:under|below|up to|at most|less than|budget(?: of)?)\s*(?:(?:usd?|cad?)\s*)?\$?\s*|(?:\b(?:us|ca)\s*)?\$\s*|不超过\s*|预算\s*)([\d,]+(?:\.\d+)?)\s*(million|thousand|k\b|m\b|万)?(?:\s*(?:per month|a month|\/mo(?:nth)?))?/i;
  text = text.take(budget, ([, amount, unit], ranges) => {
    if (maxPrice == null) mark("maxPrice", "Up to " + dollars(money(amount,unit)), ranges);
    maxPrice ??= money(amount,unit);
  });
  if (maxPrice != null) interpreted.push("Up to " + dollars(maxPrice));
  if (minPrice != null) interpreted.push("From " + dollars(minPrice));
  let beds = positive(params.get("minBeds"));
  let exact = false;
  text = text.take(/(?:(at least|minimum(?: of)?)\s*)?(\d+|one|two|three|four|five|six|[一两二三四五六])\s*(\+)?\s*(?:bedrooms?|beds?|br\b|bd\b|居室|卧室|房|卧)/i, ([, atLeast, n, plus], ranges) => {
    if (beds != null) return;
    beds = numbers[n] ?? Number(n); exact = !(atLeast || plus);
    mark("beds", beds + (exact ? "" : "+") + (beds === 1 && exact ? " bedroom" : " bedrooms"), ranges);
  });
  text = text.take(/\b(?:studio|bachelor)(?: apartment)?\b|单间/i, (_, ranges) => {
    if (beds != null) return;
    beds = 0; exact = true;
    mark("beds", "Studio", ranges);
  });
  if (beds != null) interpreted.push(beds === 0 ? "Studio" : String(beds) + (exact ? "" : "+") + " bedrooms");
  let status = params.get("status") || "";
  const wanted: Concept[] = [];
  const preferred: Concept[] = [];
  const excluded: Concept[] = [];
  for (const concept of concepts) {
    const hit = concept.ask.exec(text.text);
    const explicit = params.get("feature") === concept.key;
    if (!hit && !explicit) continue;
    const prefix = hit ? text.text.slice(0, hit.index) : "";
    const no = /(?:\b(?:without|avoid|no|not)\s+(?:a\s+)?|不要|避免|不想要)$/.exec(prefix);
    const ideally = /(?:\b(?:ideally|preferably|prefer|would like)\s+(?:with\s+|a\s+)?|最好有?|偏好)$/.exec(prefix);
    const negative = !explicit && Boolean(no);
    const optional = !explicit && Boolean(ideally);
    (negative ? excluded : optional ? preferred : wanted).push(concept);
    const label = (negative ? "Exclude: " : optional ? "Prefer: " : "") + concept.label;
    interpreted.push(label);
    if (!hit) continue;
    const end = hit.index + hit[0].length;
    // With the filter on, "no balcony" asks for a balcony. Marking it would say the opposite of what happened.
    if (!(explicit && no)) mark(concept.key, label, text.ranges(negative ? no!.index : optional ? ideally!.index : hit.index, end));
    text = text.cut(negative ? no!.index : hit.index, end);
  }
  for (const [key, pattern] of statusPatterns) {
    text = text.take(pattern, (_, ranges) => {
      status ||= key;
      if (status === key) mark("status", statusName(key), ranges);
    });
  }
  if (status) interpreted.push(statusName(status));
  const extraFeature = params.get("feature");
  if (extraFeature && !concepts.some(c => c.key === extraFeature)) text = text.append(" " + normalize(extraFeature));
  text = text.take(/我想找|我需要|我想|我希望|靠近|附近|想找|希望|需要|最好|有|的|在|和|带|找|住宅|房子/g);
  const terms = [...new Set(tokens(text.text).filter(word => !stop.has(word)))];
  const termSpans: Span[] = [];
  for (const word of text.text.matchAll(/[\p{L}\p{N}]+/gu)) {
    if (!terms.includes(word[0])) continue;
    for (const [start, end] of text.ranges(word.index, word.index + word[0].length)) {
      termSpans.push({ start, end, label: "“" + text.source.slice(start, end) + "” in the record", key: "term" });
    }
  }
  return { city, status, beds, exact, maxPrice, minPrice, wanted, preferred, excluded, terms, interpreted, spans: inOrder(spans), termSpans: inOrder(termSpans) };
}

const statusName = (status: string) => status === "housing-directory" ? "Housing directory" : status === "waitlist" ? "Waiting list" : status === "for-rent" ? "For rent" : "For sale";

function positive(raw: string | null) {
  if (raw === null || raw.trim() === "") return undefined;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}
