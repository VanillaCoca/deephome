/**
 * One turn behind /api/chat. The engine reads every sentence at once and changes the search for what is plain. Then the
 * adviser answers, for everybody it is switched on for. When it is off, over its limit, slow or wrong, the engine's own
 * words are the answer. A sentence with an income in it or an unfair wish never reaches the model.
 */
import { apply, decide, read, speak } from "../engine";
import { isUnfair, statesIncome } from "../engine/fair";
import type { Brief, ChatEvent, Decision, Home, Market } from "../engine/types";
import type { Lang, Say } from "../i18n";
import { advise, profileFrom, type Chat, type Said } from "./adviser";
import { briefFrom, type MarketData } from "./checks";

export type { Chat, MarketData };
export interface Deps {
  markets(): Promise<Market[]>;
  load(id: string): Promise<MarketData | undefined>;
  /** Whom this answer counts for, or nothing when the adviser is not for them. */
  person(): Promise<string | undefined>;
  chat?: Chat;
  now?: Date;
  wait?: number;
  /** Tells that nobody is listening any more. */
  signal?: AbortSignal;
}

const noHomes: Say = { en: "No homes are loaded right now.", "zh-Hans": "现在没有可用的房源数据。", "zh-Hant": "現在沒有可用的房源資料。", fr: "Aucun logement n’est chargé pour le moment.", es: "Ahora mismo no hay viviendas cargadas." };
const noMarket: Say = { en: "That market is not loaded right now.", "zh-Hans": "现在还读不到那里的房源。", "zh-Hant": "現在還讀不到那裡的房源。", fr: "Ce lieu n’est pas chargé pour le moment.", es: "Ese lugar no está cargado ahora mismo." };


/* ---------------------------------------------------------------- how much one person may ask */

const seen = new Map<string, number[]>();
/** A limit from the settings. Nought means nought. */
const limit = (value: string | undefined, usual: number) => value?.trim() && Number(value) >= 0 ? Number(value) : usual;
const MINUTE = 8, DAY = limit(process.env.LLM_DAILY_LIMIT, 50), ALL = limit(process.env.LLM_TOTAL_LIMIT, 400);
let today = { day: 0, used: 0 };
/** Answers cost money, so there is a limit for a minute, for a day and for everybody together. In memory, so it holds for one server. */
export function allowed(person: string, now = Date.now()) {
  const day = Math.floor(now / 864e5); if (today.day !== day) today = { day, used: 0 };
  if (seen.size > 5000) for (const [key, times] of seen) if (now - times[times.length - 1] > 864e5) seen.delete(key);
  const times = (seen.get(person) ?? []).filter(t => now - t < 864e5);
  if (today.used >= ALL || times.length >= DAY || times.filter(t => now - t < 6e4).length >= MINUTE) { seen.set(person, times); return false; }
  today.used++; seen.set(person, [...times, now]); return true;
}

/* ---------------------------------------------------------------- one turn */

const text = (value: unknown, most: number) => typeof value === "string" ? value.slice(0, most) : "";
/** The last turns, as far as the model may see them. */
const pastOf = (raw: unknown) => (Array.isArray(raw) ? raw : []).slice(-12).flatMap((h: any): Said[] => { const said = text(h?.text, 900).trim(); return said && !statesIncome(said) && !(h.role !== "assistant" && isUnfair(said)) ? [{ role: h.role === "assistant" ? "assistant" : "user", text: said, ...(h.role === "assistant" && Array.isArray(h.homes) ? { homes: h.homes.slice(0, 3).map((id: unknown) => text(id, 120)) } : {}) }] : []; });

export async function* converse(body: { text: string; lang?: Lang; brief?: unknown; about?: unknown; history?: unknown; profile?: unknown }, deps: Deps): AsyncGenerator<ChatEvent> {
  const page = body.lang ?? "en", markets = await deps.markets(), asked = (body.brief as Brief | undefined)?.market, first = markets.find(m => m.id === asked) ?? markets[0];
  let data = first && await deps.load(first.id); if (!data) { yield { type: "error", message: noHomes[page] }; return; }
  const said = body.text.slice(0, 800), brief = briefFrom(body.brief, data.market), about = typeof body.about === "string" ? body.about : (body.about as Home | undefined)?.id;
  const open = data.homes.find(h => h.id === about), history = pastOf(body.history), last = history.findLast(h => h.role === "user")?.text;
  const heard = read(said, { brief, market: data.market, markets, homes: data.homes, about: open, lang: page, last }), { lang, changes, leftover } = heard;
  for (const step of heard.steps) yield { type: "step", text: step };
  yield { type: "changes", changes };

  const next = apply(brief, changes); let before: Decision | undefined = decide(brief, data.homes, data.market, deps.now, lang);
  if (next.market !== data.market.id) { const other = await deps.load(next.market); if (!other) { yield { type: "error", message: noMarket[page] }; return; } data = other; before = undefined; }
  const { market, homes } = data, after = decide(next, homes, market, deps.now, lang), own = speak({ said, lang, changes, before, after, market, homes, leftover, about: open, now: deps.now }).text;
  const person = deps.chat && !isUnfair(said) && !statesIncome(said) ? await deps.person().catch(() => undefined) : undefined;
  let spoke = false;
  if (person && deps.chat && allowed(person)) {
    const looking = open && homes.includes(open) ? after.ranked.find(r => r.id === open.id) ?? after.nearly.find(r => r.id === open.id) ?? decide({ ...next, budget: undefined, musts: [], belongsTo: open.access.only, tenure: open.tenure }, [open], market, deps.now, lang).ranked[0] : undefined;
    spoke = yield* advise({ said, lang, data, brief: next, done: changes, missed: leftover, engine: own, history, profile: profileFrom(body.profile), open: looking, chat: deps.chat, now: deps.now, wait: deps.wait ?? 40_000, signal: deps.signal, before });
  }
  if (!spoke) yield { type: "text", delta: own };
  yield { type: "done", by: spoke ? "model" : "engine" };
}
