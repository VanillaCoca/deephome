/**
 * Which of the sample cities a sentence names. There are hundreds, and some are also ordinary words, first names or
 * neighbourhoods somewhere else: Independence, Charlotte, Elizabeth. So a name counts only after a word of place, with its
 * state, alone, or when it is a well-known city at the beginning. The reader then gets that one city beside the real places.
 */
import { toSimplified } from "../i18n/chinese";
import { nameKey } from "../web/sampleMarket";
import { marketName } from "./names";
import { stateNames, states } from "./states";
import type { Home, Market } from "./types";

interface Index { byName: Map<string, Market[]>; chinese: [name: string, market: Market][]; byState: Map<string, Market> }
const made = new WeakMap<Market, Index>();
/** Built once for a list. The list is new each time it is put together, its largest city is not. */
function indexOf(samples: Market[]): Index {
  const ready = made.get(samples[0]); if (ready) return ready;
  const index: Index = { byName: new Map(), chinese: [], byState: new Map() };
  for (const market of [...samples].sort((a, b) => b.homes - a.homes)) {
    const key = nameKey(market.name), { state } = market.sample!; index.byName.set(key, [...index.byName.get(key) ?? [], market]); if (!index.byState.has(state)) index.byState.set(state, market);
    for (const lang of ["zh-Hans", "zh-Hant"] as const) { const name = toSimplified(marketName(market, lang)); if (name !== market.name && !index.chinese.some(([n]) => n === name)) index.chinese.push([name, market]); }
  }
  index.chinese.sort((a, b) => b[0].length - a[0].length); made.set(samples[0], index); return index;
}
const placeWords = /(?:^|[\s,(])(?:in|near|around|to|within|outside|downtown|central|into|en|a|à|au|dans|près de|pres de|vers|cerca de|hacia|por)\s+(?:the\s+)?$/i;
/** "Lexington Avenue" and "Charlotte is six" are about something else. */
const street = /^\s+(?:ave(?:nue)?|st(?:reet)?|r(?:oa)?d|bl(?:vd|oulevard)|dr(?:ive)?|lane|way|square|univ\p{L}*|college|high|school|park|station|airport|stadium|hospital|cent(?:er|re))\b/iu, person = /^(?:['’]s\b|\s+(?:and i|is|was|has|says|works|goes|likes|wants|est|es)\b)/i;
const codes = new Set(states), stateKeys = new Map(states.flatMap(code => stateNames(code).filter(name => /[a-z]/i.test(name)).map(name => [nameKey(name.replace(/ State$/, "")), code] as const)));
interface Word { from: number; to: number }
/** Up to four words in a row, without the stop or the "'s" behind the last one. */
function phrase(text: string, words: Word[], i: number, n: number) {
  if (i + n > words.length || !words.slice(i + 1, i + n).every((w, k) => /^ +$/.test(text.slice(words[i + k].to, w.from)))) return undefined;
  const { from } = words[i], said = text.slice(from, words[i + n - 1].to).replace(/['’]s$|[.'’-]+$/, ""); return { text: said, from, to: from + said.length };
}
/** The state that stands behind a name, "Concord, NC" or "Concord North Carolina", and where it ends. */
function stateBehind(right: string): [code: string, length: number] | undefined {
  const short = /^[,\s]*\(?([A-Z]{2})\b\)?/.exec(right); if (short && codes.has(short[1])) return [short[1], short[0].length];
  const long = /^[,\s]+\p{L}+\s+\p{L}+/u.exec(right)?.[0], one = /^[,\s]+\p{L}+/u.exec(right)?.[0];
  for (const words of [long, one]) { const code = words && stateKeys.get(nameKey(words)); if (code) return [code, words.length]; }
  return undefined;
}

function find(text: string, samples: Market[], { market: here, homes = [] }: { market: Market; homes?: Home[] }): Market | undefined {
  const { byName, chinese, byState } = indexOf(samples), renamed = (market: Market, name: string) => market.sample!.state === here.sample?.state ? undefined : { ...market, name };
  if (/[\u4e00-\u9fff]/.test(text)) {
    const plain = toSimplified(text), city = chinese.find(([name]) => plain.includes(name)); if (city) return city[1];
    for (const [code, market] of byState) { const name = stateNames(code).find(name => /[\u4e00-\u9fff]/.test(name) && plain.includes(toSimplified(name))); if (name) return renamed(market, toSimplified(name)); }
  }
  const words = [...text.matchAll(/[\p{L}\p{M}][\p{L}\p{M}'’.-]*/gu)].map((m): Word => ({ from: m.index!, to: m.index! + m[0].length }));
  const local = new Set([here.name, ...here.places.flatMap(p => [p.name, ...p.also ?? []]), ...homes.map(h => h.area)].map(nameKey)), alone = nameKey(text);
  let inState: Market | undefined;
  for (let i = 0; i < words.length; i++) for (let n = 4; n > 0; n--) {
    const said = phrase(text, words, i, n); if (!said) continue;
    const key = nameKey(said.text), named = byName.get(key), left = text.slice(0, said.from), right = text.slice(said.to), after = placeWords.test(left), capital = /^\p{Lu}/u.test(said.text);
    if (named) {
      const [state, length] = stateBehind(right) ?? [], famous = marketName(named[0], "zh-Hans") !== named[0].name, first = !left.trim() && !person.test(right);
      if (state ? named.some(m => m.sample!.state === state) : !local.has(key) && !street.test(right) && (alone === key || after && (capital || famous) || famous && first)) {
        const city = named.find(m => m.sample!.state === (state ?? here.sample?.state)) ?? named[0];
        // The reader looks for the name as it was typed, with the state, so that no part of it is left over.
        return { ...city, name: text.slice(said.from, said.to + (length ?? 0)) };
      }
    }
    const code = said.text.length > 3 && (after && capital || alone === key) ? stateKeys.get(key) : undefined, largest = code && byState.get(code);
    if (largest && !street.test(right)) inState ??= renamed(largest, said.text);
  }
  return inState;
}
/** The markets that the reader may choose from for this sentence: the real ones, the one they are in, and the sample city it names. A state stands for its largest city. */
export function mentioned(text: string, markets: Market[], here: { market: Market; homes?: Home[] }): Market[] {
  const samples = markets.filter(m => m.sample); if (!samples.length) return markets;
  const others = markets.filter(m => !m.sample && m.id !== here.market.id), found = find(text.slice(0, 800), samples, here);
  return [here.market, ...others, ...(found && found.id !== here.market.id ? [found] : [])];
}
