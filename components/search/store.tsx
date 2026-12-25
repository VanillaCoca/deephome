"use client";
/**
 * One search and everything that happened to it. Talking and moving controls shape a draft; the stage behind stays as it is.
 * When the draft leads to other homes it becomes a result, and only showing that result changes the stage. Every result
 * stays in the conversation, so each earlier search is one press away. docs/product.md, "The interface", explains why.
 */
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useLang, useText } from "@/components/preferences/Language";
import { apply, compare, decide, marketName, read, speak, startBrief } from "@/src/engine";
import { statesIncome } from "@/src/engine/fair";
import type { Lang } from "@/src/i18n";
import type { Brief, Change, ChatEvent, Decision, Home, Market, Plans, Reply, Travel, Version } from "@/src/engine/types";

export interface Loaded { market: Market; homes: Home[]; byId: Map<string, Home> }
export type Turn =
  | { id: string; kind: "said"; text: string }
  | { id: string; kind: "result"; version: string }
  /** `draft` is the state its offers belong to. `same` says that the change was taken in without another list. */
  | { id: string; kind: "reply"; draft: number; reply: Reply; steps: string[]; same?: boolean; live?: boolean };
export type Phase = "resting" | "reading" | "answering";
/** `shown` is when it was first put on the stage. `hand` keeps the names of moved controls, so that several moves are one result. */
export type Result = Version & { shown?: number; hand?: Record<string, string> };
interface Draft { brief: Brief; from?: string; at: number }

const ids = () => Math.random().toString(36).slice(2, 10);
const files = new Map<string, Promise<unknown>>();
function file<T>(path: string): Promise<T> {
  if (!files.has(path)) files.set(path, fetch(path).then(r => r.ok ? r.json() : Promise.reject(new Error(`${path} ${r.status}`))).catch(error => { files.delete(path); throw error; }));
  return files.get(path) as Promise<T>;
}
export const loadPlans = (market: string) => file<Plans>(`/markets/${market}-plans.json`);

/** An address can be shared and is kept by browsers and servers, so what somebody earns is never part of it. */
const encode = ({ income: _, ...brief }: Brief) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(brief)))).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
export function decodeBrief(text: string): Brief | undefined {
  try {
    const brief = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0))));
    return typeof brief?.market === "string" && Array.isArray(brief.musts) && Array.isArray(brief.aims) && Array.isArray(brief.belongsTo) ? brief : undefined;
  } catch { return undefined; }
}

/** The place somebody picks is where the next visit starts. */
const remember = (market: string) => { document.cookie = `place=${market}; path=/; max-age=31536000; samesite=lax`; };

const LOOKED_AT = 12;
/** Whether somebody would see another list: other homes, another order at the top, or another count. */
function differs(a: Decision | undefined, b: Decision) {
  const top = (d: Decision) => [d.brief.market, d.brief.tenure, d.ranked.length, ...d.ranked.slice(0, LOOKED_AT).map(r => r.id), ...d.picks.map(p => p.kind + p.id)].join();
  return !a || top(a) !== top(b);
}
/** A brief never changes once it is made, so each is decided once in each language. */
const decided = new WeakMap<Brief, Map<string, Decision>>();
function decisionOf(brief: Brief, { homes, market }: Loaded, lang: Lang) {
  const known = decided.get(brief) ?? new Map<string, Decision>(), key = lang + market.id; decided.set(brief, known);
  if (!known.has(key)) known.set(key, decide(brief, homes, market, undefined, lang));
  return known.get(key)!;
}
const summaryOf = (decision: Decision, label: string): Version["summary"] => ({ homes: decision.ranked.length, best: decision.picks[0]?.id, from: decision.ranked.length ? Math.min(...decision.ranked.map(r => r.cost.total)) : undefined, label });

function useSearchState({ markets, model, start, words }: { markets: Market[]; model: boolean; start?: string; words?: string }) {
  const { lang } = useLang(), t = useText();
  const [loaded, setLoaded] = useState<Record<string, Loaded>>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [versions, setVersions] = useState<Result[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  /** The sentence that came with the link, until its homes are there. */
  const [arrived, setArrived] = useState(words ?? "");
  const [phase, setPhase] = useState<Phase>(words ? "reading" : "resting");
  const [doing, setDoing] = useState("");
  const [marketId, setMarketId] = useState(start ?? markets[0].id);
  const [homeId, setHomeId] = useState<string | null>(null);
  const [pointer] = useState(makePointer);
  const [open, setOpen] = useState(false);
  /** A place whose homes are still on their way. */
  const [moving, setMoving] = useState<string | null>(null);
  const busy = useRef(0), drafts = useRef(0), moves = useRef(0);
  /** What had the focus before a home was opened over the page. */
  const opener = useRef<HTMLElement | null>(null);
  /** Where the field stood when the first sentence left it, so that the capsule grows out of that place. */
  const origin = useRef<DOMRect | null>(null);

  const load = useCallback(async (id: string) => {
    // Travel times to named places are a separate file. Without it everything works except "30 minutes to KTH".
    const [data, travel] = await Promise.all([file<{ market: Market; homes: Home[] }>(`/markets/${id}.json`), file<Travel>(`/markets/${id}-addresses.json`).catch(() => undefined)]);
    if (travel) for (const home of data.homes) if (home.at) home.travel = travel.at[home.at.map(n => n.toFixed(5)).join()]?.minutes;
    const ready = { ...data, byId: new Map(data.homes.map(home => [home.id, home])) };
    setLoaded(all => all[id] ? all : { ...all, [id]: ready });
    return ready;
  }, []);
  useEffect(() => { load(marketId).then(() => setFailed(null), () => setFailed(marketId)); }, [load, marketId]);

  const deciding = useCallback((brief: Brief, data: Loaded, language: Lang = lang) => decisionOf(brief, data, language), [lang]);
  const version = versions.find(v => v.id === current), place = loaded[version?.brief.market ?? marketId];
  const decision = useMemo(() => version && place ? deciding(version.brief, place) : undefined, [version, place, deciding]);
  /** What the last step changed, for the line above the list and the marks on new homes. */
  const before = useMemo(() => { const parent = version?.parent && versions.find(v => v.id === version.parent); return parent && place && parent.brief.market === version.brief.market ? deciding(parent.brief, place) : undefined; }, [version, versions, place, deciding]);
  const difference = useMemo(() => before && decision ? compare(before, decision, lang) : undefined, [before, decision, lang]);
  /** The place somebody came from, when what they had set there could not come along. */
  const left = useMemo(() => {
    const from = version?.parent ? versions.find(v => v.id === version.parent)?.brief : undefined;
    if (!from || !version || from.market === version.brief.market) return undefined;
    const { budget, goTo, income } = version.brief, places = (brief: Brief) => brief.musts.filter(m => m.key === "area" || m.key === "commute").length;
    return from.budget && !budget || from.goTo && !goTo || from.income && !income || places(from) && !places(version.brief) ? from.market : undefined;
  }, [version, versions]);
  const latest = versions.findLast(v => v.shown);
  /** What the conversation and the conditions are about: the draft, or the search on the stage when nothing was changed. */
  const brief = draft?.brief ?? version?.brief, draftPlace = brief && loaded[brief.market];
  const drafted = useMemo(() => !draft || draft.brief === version?.brief ? decision : draftPlace ? deciding(draft.brief, draftPlace) : undefined, [draft, version, decision, draftPlace, deciding]);
  /** A result that nobody has looked at yet. The newest one waits in the capsule until it is shown. */
  const pending = versions.find(v => v.id === draft?.from && !v.shown);

  const address = useCallback((next: Version | undefined, home: string | null, replace = false) => {
    const url = (home ? `/home/${encodeURIComponent(home)}` : "/") + (next ? `?s=${encode(next.brief)}` : "");
    history[replace ? "replaceState" : "pushState"]({ version: next?.id, home }, "", url);
  }, []);
  const settle = useCallback(() => { setPhase("resting"); setTurns(all => all.some(turn => turn.kind === "reply" && turn.live) ? all.map(turn => turn.kind === "reply" && turn.live ? { ...turn, live: false } : turn) : all); }, []);
  const bring = useCallback(async (id: string) => loaded[id] ?? await load(id), [load, loaded]);

  /** Puts a result on the stage. This is the only way the homes behind the conversation change. */
  const stage = useCallback((next: Result, replace = false) => {
    setVersions(all => { const kept = next.shown ? next : { ...next, parent: next.parent ?? current ?? undefined, shown: Date.now() }; return all.some(v => v.id === kept.id) ? all.map(v => v.id === kept.id ? kept : v) : [...all, kept]; });
    setMarketId(next.brief.market); setCurrent(next.id); setDraft(null); setHomeId(null); setArrived(""); address(next, null, replace);
  }, [address, current]);
  const show = useCallback((id: string) => {
    const next = versions.find(v => v.id === id); if (!next) return;
    busy.current++; settle(); setOpen(false); if (id !== pending?.id) drafts.current++; // offers of the last reply belong to another search now
    if (id === current && !homeId) { setDraft(null); return; }
    stage(next); if (scrollY > 80) scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [current, homeId, pending, settle, stage, versions]);

  /** A control on the stage itself: the budget line, a better lever, the place in the header. It answers where it stands. */
  const change = useCallback(async (changes: Change[], label: string, together?: string) => {
    const target = changes.findLast(c => c.do === "market")?.market ?? version?.brief.market ?? marketId, elsewhere = target !== version?.brief.market, run = ++moves.current;
    if (elsewhere) setMoving(target);
    const data = await bring(target).catch(() => undefined); if (run !== moves.current) return;
    setMoving(null); setFailed(data ? null : target); if (!data) return; // the search stays where it is, and the page says why
    if (elsewhere) remember(target); drafts.current++;
    const next = apply(version?.brief ?? startBrief(data.market), changes), summary = summaryOf(deciding(next, data), label);
    // Small moves of one control in a row are one search.
    if (together && version?.hand?.[together] && version === latest && Date.now() - version.at < 4000) { stage({ ...version, at: Date.now(), brief: next, changes, summary, hand: { [together]: label } }, true); return; }
    const made: Result = { id: ids(), at: Date.now(), brief: next, changes, summary, ...(together ? { hand: { [together]: label } } : {}) };
    stage(made); setTurns(all => [...all, { id: ids(), kind: "result", version: made.id }]);
  }, [deciding, latest, marketId, bring, stage, version]);

  /** Moves the draft on. Other homes make it a result; without them it only remembers. `hand` is the control that was moved. */
  const advance = useCallback((next: Brief, data: Loaded, changes: Change[], label: string, { said, hand }: { said?: string; hand?: string } = {}) => {
    const after = deciding(next, data), last = pending ?? version, lastPlace = last && loaded[last.brief.market], at = ++drafts.current;
    // Back to the homes on the stage: there is nothing to show, and what the controls had made is undone.
    if (decision && !differs(decision, after)) {
      if (pending?.hand) { setVersions(all => all.filter(v => v.id !== pending.id)); setTurns(all => all.filter(turn => turn.kind !== "result" || turn.version !== pending.id)); }
      setDraft({ brief: next, from: undefined, at }); return { at };
    }
    const other = changes.length > 0 && after.ranked.length > 0 && differs(last && lastPlace ? deciding(last.brief, lastPlace) : undefined, after);
    const moved = hand && pending?.hand ? { ...pending.hand, [hand]: label } : hand ? { [hand]: label } : undefined, name = moved ? Object.values(moved).join(", ") : label;
    // Until it was looked at, a result made with the controls takes in the next move, and any result takes in a change that keeps its homes.
    if (pending && after.ranked.length > 0 && (hand && pending.hand || !other)) {
      setVersions(all => all.map(v => v.id === pending.id ? { ...v, at: Date.now(), brief: next, changes: [...v.changes, ...changes], summary: summaryOf(after, hand && pending.hand ? name : v.summary.label), hand: pending.hand && moved } : v));
      setDraft({ brief: next, from: pending.id, at }); return { at };
    }
    if (!other) { setDraft({ brief: next, from: undefined, at }); return { at }; }
    const made: Result = { id: ids(), at: Date.now(), said, brief: next, changes, summary: summaryOf(after, name), hand: moved };
    setVersions(all => [...all, made]); setDraft({ brief: next, from: made.id, at });
    if (hand) setTurns(all => [...all, { id: ids(), kind: "result", version: made.id }]);
    return { at, made };
  }, [deciding, decision, loaded, pending, version]);
  /** A control beside the conversation. It moves the draft, never the stage. */
  const adjust = useCallback((changes: Change[], label: string, hand: string) => { if (brief && draftPlace) advance(apply(brief, changes), draftPlace, changes, label, { hand }); }, [advance, brief, draftPlace]);

  /** A sentence, or an offer taken from a reply. The engine answers at once; the model, when there is one, may refine what it did not understand. */
  const say = useCallback(async (text: string, taken?: Change[]) => {
    const said = text.trim(); if (!said) return;
    const run = ++busy.current; setPhase("reading"); setDoing(t.capsule.reading); const started = performance.now();
    // The homes may still be on their way. The field says so, and keeps the sentence when they do not come.
    const data = draftPlace ?? await bring(marketId).catch(() => undefined); if (run !== busy.current) return; if (!data) { setPhase("resting"); return; }
    const about = homeId ? data.byId.get(homeId) : undefined, base = brief ?? startBrief(data.market);
    setTurns(all => [...all, { id: ids(), kind: "said", text: said }]);
    const heard = taken ? { changes: taken, steps: [], leftover: [], lang } : read(said, { brief: base, market: data.market, markets, about, homes: data.homes, lang, last: turns.findLast(turn => turn.kind === "said")?.text });
    let { changes } = heard, steps: string[] = heard.steps, reply: string | undefined;
    // A sentence with an income in it stays in the browser.
    if (model && heard.leftover.length && !statesIncome(said)) {
      try {
        const answer = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: said, lang, brief: { ...base, income: undefined }, about: about?.id, history: turns.flatMap(turn => turn.kind === "reply" ? [{ role: "assistant", text: turn.reply.text }] : turn.kind === "said" && !statesIncome(turn.text) ? [{ role: "user", text: turn.text }] : []).slice(-6) }) });
        let told = "", rest = "", sent = false; const reader = answer.ok && answer.body ? answer.body.pipeThrough(new TextDecoderStream()).getReader() : undefined;
        for (let part = await reader?.read(); part && !part.done; part = await reader!.read()) {
          rest += part.value; const lines = rest.split("\n"); rest = lines.pop()!;
          for (const event of lines.filter(Boolean).map(l => JSON.parse(l) as ChatEvent)) {
            if (run !== busy.current) return;
            if (event.type === "step") { setDoing(event.text); steps = [...steps, event.text]; } else if (event.type === "changes") { changes = sent ? [...changes, ...event.changes] : event.changes; sent = true; } // the engine first, then what the model adds
            else if (event.type === "text") told += event.delta;
          }
        }
        if (told) reply = told;
      } catch { /* the engine's own answer stands */ }
    }
    if (run !== busy.current) return;
    const after = apply(base, changes), there = after.market === data.market.id ? data : await bring(after.market).catch(() => undefined); if (run !== busy.current) return;
    if (!there) {
      if (version) setTurns(all => [...all, { id: ids(), kind: "reply", draft: draft?.at ?? drafts.current, reply: { text: t.start.failed(marketName(markets.find(m => m.id === after.market)!, lang)), offers: [] }, steps: [], live: true }]);
      else setMarketId(after.market); // the start page tries it once more and says so
      setPhase(version ? "answering" : "resting"); return;
    }
    const own = speak({ said: taken ? "" : said, lang: heard.lang, changes, before: brief ? deciding(brief, data, heard.lang) : undefined, after: deciding(after, there, heard.lang), market: there.market, homes: there.homes, leftover: heard.leftover, about });
    // The first sentence has nothing behind it to protect, so its homes appear at once.
    let made: Result | undefined, at = draft?.at ?? drafts.current;
    if (!version) { at = ++drafts.current; const first: Result = { id: ids(), at: Date.now(), said, brief: after, changes, summary: summaryOf(deciding(after, there), said) }; stage(first); setTurns(all => [...all, { id: ids(), kind: "result", version: first.id }]); }
    // The capsule says what was done, step by step, and then answers.
    for (const step of steps.slice(-3)) { setDoing(step); await new Promise(done => setTimeout(done, 280)); if (run !== busy.current) return; }
    await new Promise(done => setTimeout(done, Math.max(0, 520 - (performance.now() - started))));
    if (run !== busy.current) return;
    if (version && changes.length) ({ made, at } = { made: undefined, ...advance(after, there, changes, said, { said }) });
    const same = Boolean(version && changes.length && !made && deciding(after, there).ranked.length);
    setTurns(all => [...all.map(turn => turn.kind === "reply" ? { ...turn, live: false } : turn), { id: ids(), kind: "reply", draft: at, reply: { text: reply ?? own.text, offers: own.offers }, steps, same, live: true }, ...(made ? [{ id: ids(), kind: "result" as const, version: made.id }] : [])]);
    setPhase("answering");
  }, [advance, brief, deciding, draft, draftPlace, homeId, lang, marketId, markets, model, bring, stage, t, turns, version]);
  const setMarket = useCallback((id: string) => { setMarketId(id); remember(id); }, []);

  const openHome = useCallback((id: string | null) => { const on = document.activeElement as HTMLElement | null; if (id && !on?.closest("[data-home]")) opener.current = on; setHomeId(id); pointer.set(id); address(version, id); }, [address, pointer, version]);
  const restart = useCallback(() => { busy.current++; origin.current = null; setVersions([]); setCurrent(null); setDraft(null); setTurns([]); setPhase("resting"); setArrived(""); setHomeId(null); setOpen(false); history.pushState({}, "", "/"); }, []);

  // The browser's back button moves between searches. An address from somewhere else opens as a new one.
  useEffect(() => {
    const follow = async (state: { version?: string; home?: string | null } | null) => {
      const home = location.pathname.startsWith("/home/") ? decodeURIComponent(location.pathname.slice(6)) : null, known = versions.find(v => v.id === state?.version);
      if (known) {
        // Closing a home leads back to the same search, and a result that waits there keeps waiting.
        if (known.id !== current) { busy.current++; drafts.current++; settle(); setDraft(null); setCurrent(known.id); setMarketId(known.brief.market); }
        setHomeId(home); return;
      }
      const query = new URLSearchParams(location.search), brief = decodeBrief(query.get("s") ?? ""), asked = markets.find(m => m.id === (brief?.market ?? query.get("m")));
      if (asked) setMarketId(asked.id);
      if (brief && asked) {
        const data = await load(asked.id), id = ids();
        setVersions([{ id, at: Date.now(), shown: Date.now(), brief, changes: [], summary: summaryOf(deciding(brief, data), t.talk.shared) }]); setTurns([{ id: ids(), kind: "result", version: id }]); setCurrent(id); setDraft(null); setHomeId(home);
        history.replaceState({ version: id, home }, "", location.href);
      } else { setCurrent(null); setDraft(null); setHomeId(home); }
    };
    const onPop = (event: PopStateEvent) => void follow(event.state);
    addEventListener("popstate", onPop);
    if (!versions.length && (location.search || location.pathname.startsWith("/home/"))) void follow(null);
    return () => removeEventListener("popstate", onPop);
  }, [current, deciding, load, markets, settle, t, versions]);

  // Three values instead of one: talking, opening the capsule and pointing at a home must not draw every home again.
  const market = place?.market ?? markets.find(m => m.id === marketId)!, home = homeId ? place?.byId.get(homeId) : undefined;
  const homes = useMemo(() => ({ markets, market, place, failed, moving, left, setMarket, version, decision, difference, change, restart, home, homeId, openHome, opener, pointer }), [markets, market, place, failed, moving, left, setMarket, version, decision, difference, change, restart, home, homeId, openHome, pointer]);
  const talk = { versions, latest, turns, phase, doing, arrived, say, show, settle, draft: draft?.at ?? drafts.current, brief, drafted, draftPlace, pending, adjust, origin };
  const panel = useMemo(() => ({ open, setOpen }), [open]);
  return { homes, talk, panel };
}

/** Which home the mouse is on, in the list or in the chart. Only what shows it listens. */
function makePointer() {
  let id: string | null = null; const listeners = new Set<() => void>();
  return { get: () => id, set: (next: string | null) => { if (next !== id) { id = next; listeners.forEach(tell => tell()); } }, listen: (tell: () => void) => { listeners.add(tell); return () => void listeners.delete(tell); } };
}

type State = ReturnType<typeof useSearchState>;
const Homes = createContext<State["homes"] | null>(null), Talk = createContext<State["talk"] | null>(null), Panel = createContext<State["panel"] | null>(null);
export function SearchProvider({ markets, model, start, words, children }: { markets: Market[]; model: boolean; start?: string; words?: string; children: ReactNode }) {
  const { homes, talk, panel } = useSearchState({ markets, model, start, words });
  return <Homes value={homes}><Panel value={panel}><Talk value={talk}>{children}</Talk></Panel></Homes>;
}
function need<T>(value: T | null) { if (!value) throw new Error("This part needs a SearchProvider"); return value; }
/** The homes on the stage and what changes them there. */
export const useSearch = () => need(use(Homes));
/** The conversation, the draft it shapes and the results it led to. */
export const useTalk = () => need(use(Talk));
export const usePanel = () => need(use(Panel));
export function usePointed() { const { pointer } = useSearch(); return useSyncExternalStore(pointer.listen, pointer.get, () => null); }
export function useIsPointed(id: string) { const { pointer } = useSearch(); return useSyncExternalStore(pointer.listen, () => pointer.get() === id, () => false); }
/** The drawings of the current market, loaded once they are first needed. */
export function usePlans(market: string) {
  const [plans, setPlans] = useState<Plans>();
  useEffect(() => { let here = true; loadPlans(market).then(data => { if (here) setPlans(data); }, () => {}); return () => { here = false; }; }, [market]);
  return plans;
}
