"use client";
/**
 * One search and everything that happened to it. The stage shows a version, the conversation remembers all of them.
 * docs/product.md, "The interface", explains why results are never appended.
 */
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { apply, compare, decide, read, speak, startBrief } from "@/src/engine";
import { statesIncome } from "@/src/engine/fair";
import type { Brief, Change, ChatEvent, Decision, Home, Market, Plans, Reply, Travel, Version } from "@/src/engine/types";

export interface Loaded { market: Market; homes: Home[]; byId: Map<string, Home> }
export type Turn =
  | { id: string; kind: "said"; text: string }
  | { id: string; kind: "receipt"; version: string }
  | { id: string; kind: "reply"; version: string; reply: Reply; steps: string[]; live?: boolean };
export type Phase = "resting" | "reading" | "answering";
/** Small moves of one control in a row share a name and become one version. */
type Kept = Version & { together?: string };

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

function useSearchState({ markets, model, start }: { markets: Market[]; model: boolean; start?: string }) {
  const [loaded, setLoaded] = useState<Record<string, Loaded>>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [versions, setVersions] = useState<Kept[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [phase, setPhase] = useState<Phase>("resting");
  const [doing, setDoing] = useState("");
  const [marketId, setMarketId] = useState(start ?? markets[0].id);
  const [homeId, setHomeId] = useState<string | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const busy = useRef(0);

  const load = useCallback(async (id: string) => {
    // Travel times to named places are a separate file. Without it everything works except "30 minutes to KTH".
    const [data, travel] = await Promise.all([file<{ market: Market; homes: Home[] }>(`/markets/${id}.json`), file<Travel>(`/markets/${id}-addresses.json`).catch(() => undefined)]);
    if (travel) for (const home of data.homes) if (home.at) home.travel = travel.at[home.at.map(n => n.toFixed(5)).join()]?.minutes;
    const ready = { ...data, byId: new Map(data.homes.map(home => [home.id, home])) };
    setLoaded(all => all[id] ? all : { ...all, [id]: ready });
    return ready;
  }, []);
  useEffect(() => { load(marketId).then(() => setFailed(null), () => setFailed(marketId)); }, [load, marketId]);

  const version = versions.find(v => v.id === current);
  const place = loaded[version?.brief.market ?? marketId];
  const decision = useMemo(() => version && place ? decide(version.brief, place.homes, place.market) : undefined, [version, place]);
  /** What the last step changed, for the line above the list and the marks on new homes. */
  const before = useMemo(() => { const parent = version?.parent && versions.find(v => v.id === version.parent); return parent && place && parent.brief.market === version.brief.market ? decide(parent.brief, place.homes, place.market) : undefined; }, [version, versions, place]);
  const difference = useMemo(() => before && decision ? compare(before, decision) : undefined, [before, decision]);
  const latest = versions.at(-1);

  const address = useCallback((next: Version | undefined, home: string | null, replace = false) => {
    const url = (home ? `/home/${encodeURIComponent(home)}` : "/") + (next ? `?s=${encode(next.brief)}` : "");
    history[replace ? "replaceState" : "pushState"]({ version: next?.id, home }, "", url);
  }, []);

  /** Puts a changed brief on the stage and leaves a receipt. Small moves of one control in a row stay one version. */
  const commit = useCallback(async (changes: Change[], label: string, { said, from = version, together }: { said?: string; from?: Kept; together?: string } = {}) => {
    const target = changes.findLast(c => c.do === "market")?.market ?? from?.brief.market ?? marketId;
    const data = loaded[target] ?? await load(target); setMarketId(target);
    const brief = apply(from?.brief ?? startBrief(data.market), changes), result = decide(brief, data.homes, data.market);
    const summary = { homes: result.ranked.length, best: result.picks[0]?.id, from: result.ranked.length ? Math.min(...result.ranked.map(r => r.cost.total)) : undefined, label };
    const merging = together && from && from === latest && from.together === together && Date.now() - from.at < 4000;
    const next: Kept = merging ? { ...from, at: Date.now(), brief, changes, summary } : { id: ids(), parent: from?.id, at: Date.now(), said, brief, changes, summary, together };
    setVersions(all => merging ? all.map(v => v.id === next.id ? next : v) : [...all, next]);
    setCurrent(next.id); address(next, null, Boolean(merging)); setHomeId(null);
    if (!merging) setTurns(all => [...all, { id: ids(), kind: "receipt", version: next.id }]);
    return { version: next, decision: result, data };
  }, [address, latest, load, loaded, marketId, version]);

  const change = useCallback((changes: Change[], label: string, together?: string) => { void commit(changes, label, { together }); }, [commit]);

  /** A sentence. The engine answers at once; the model, when there is one, may refine what it did not understand. */
  const say = useCallback(async (text: string) => {
    const said = text.trim(); if (!said) return;
    const run = ++busy.current, data = place ?? await load(marketId), from = version;
    const about = homeId ? data.byId.get(homeId) : undefined;
    setTurns(all => [...all, { id: ids(), kind: "said", text: said }]);
    setPhase("reading"); setDoing("Reading what you wrote"); const started = performance.now();
    const base = from?.brief ?? startBrief(data.market), heard = read(said, { brief: base, market: data.market, markets, about, homes: data.homes });
    let { changes, steps } = heard, reply: Reply | undefined;
    // A sentence with an income in it stays in the browser.
    if (model && heard.leftover.length && !statesIncome(said)) {
      try {
        const answer = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: said, brief: { ...base, income: undefined }, about: about?.id, history: turns.flatMap(t => t.kind === "reply" ? [{ role: "assistant", text: t.reply.text }] : t.kind === "said" && !statesIncome(t.text) ? [{ role: "user", text: t.text }] : []).slice(-6) }) });
        let told = "", rest = "", sent = false; const reader = answer.ok && answer.body ? answer.body.pipeThrough(new TextDecoderStream()).getReader() : undefined;
        for (let part = await reader?.read(); part && !part.done; part = await reader!.read()) {
          rest += part.value; const lines = rest.split("\n"); rest = lines.pop()!;
          for (const event of lines.filter(Boolean).map(l => JSON.parse(l) as ChatEvent)) {
            if (run !== busy.current) return;
            if (event.type === "step") { setDoing(event.text); steps = [...steps, event.text]; } else if (event.type === "changes") { changes = sent ? [...changes, ...event.changes] : event.changes; sent = true; } // the engine first, then what the model adds
            else if (event.type === "text") told += event.delta;
          }
        }
        if (told) reply = { text: told, offers: [] };
      } catch { /* the engine's own answer stands */ }
    }
    if (run !== busy.current) return;
    const old = from && place ? decide(from.brief, place.homes, place.market) : undefined;
    const label = changes.length || !from ? said : "";
    const result = label ? await commit(changes, said, { said, from }) : { version: from!, decision: old!, data };
    const own = speak({ said, language: heard.language, changes, before: old, after: result.decision, market: result.data.market, homes: result.data.homes, leftover: heard.leftover });
    // The homes are already there. The capsule says what was done, step by step, and then answers.
    for (const step of steps.slice(-3)) { setDoing(step); await new Promise(done => setTimeout(done, 280)); if (run !== busy.current) return; }
    await new Promise(done => setTimeout(done, Math.max(0, 520 - (performance.now() - started))));
    if (run !== busy.current) return;
    setTurns(all => [...all.map(t => t.kind === "reply" ? { ...t, live: false } : t), { id: ids(), kind: "reply", version: result.version.id, reply: { text: reply?.text ?? own.text, offers: own.offers }, steps, live: true }]);
    setPhase("answering");
  }, [commit, homeId, load, marketId, markets, model, place, turns, version]);
  /** The place somebody picks is where the next visit starts. */
  const setMarket = useCallback((id: string) => { setMarketId(id); document.cookie = `place=${id}; path=/; max-age=31536000; samesite=lax`; }, []);
  const settle = useCallback(() => { setPhase("resting"); setTurns(all => all.map(t => t.kind === "reply" && t.live ? { ...t, live: false } : t)); }, []);

  const go = useCallback((id: string) => { const next = versions.find(v => v.id === id); if (!next || id === current) return; setMarketId(next.brief.market); setCurrent(id); setHomeId(null); address(next, null); settle(); }, [address, current, settle, versions]);
  const openHome = useCallback((id: string | null) => { setHomeId(id); setPointed(id); address(version, id); }, [address, version]);
  const restart = useCallback(() => { busy.current++; setVersions([]); setCurrent(null); setTurns([]); setPhase("resting"); setHomeId(null); setOpen(false); history.pushState({}, "", "/"); }, []);

  // The browser's back button moves between versions. An address from somewhere else opens as a new search.
  useEffect(() => {
    const follow = async (state: { version?: string; home?: string | null } | null) => {
      const home = location.pathname.startsWith("/home/") ? decodeURIComponent(location.pathname.slice(6)) : null, known = versions.find(v => v.id === state?.version);
      if (known) { setCurrent(known.id); setMarketId(known.brief.market); setHomeId(home); return; }
      const query = new URLSearchParams(location.search), brief = decodeBrief(query.get("s") ?? ""), asked = markets.find(m => m.id === (brief?.market ?? query.get("m")));
      if (asked) setMarketId(asked.id);
      if (brief && asked) {
        const data = await load(asked.id), result = decide(brief, data.homes, data.market), id = ids();
        setVersions([{ id, at: Date.now(), brief, changes: [], summary: { homes: result.ranked.length, best: result.picks[0]?.id, label: "Shared search" } }]); setCurrent(id); setHomeId(home);
        history.replaceState({ version: id, home }, "", location.href);
      } else { setCurrent(null); setHomeId(home); }
    };
    const onPop = (event: PopStateEvent) => void follow(event.state);
    addEventListener("popstate", onPop);
    if (!versions.length && (location.search || location.pathname.startsWith("/home/"))) void follow(null);
    return () => removeEventListener("popstate", onPop);
  }, [load, markets, versions]);

  return {
    markets, market: place?.market ?? markets.find(m => m.id === marketId)!, place, failed, setMarket,
    versions, version, latest, decision, difference, turns, phase, doing, say, change, go, settle, restart,
    home: homeId ? place?.byId.get(homeId) : undefined, homeId, openHome, pointed, point: setPointed, open, setOpen,
  };
}

const Search = createContext<ReturnType<typeof useSearchState> | null>(null);
export function SearchProvider({ markets, model, start, children }: { markets: Market[]; model: boolean; start?: string; children: ReactNode }) {
  return <Search value={useSearchState({ markets, model, start })}>{children}</Search>;
}
export function useSearch() {
  const search = use(Search);
  if (!search) throw new Error("useSearch needs a SearchProvider");
  return search;
}
/** The drawings of the current market, loaded once they are first needed. */
export function usePlans(market: string) {
  const [plans, setPlans] = useState<Plans>();
  useEffect(() => { let here = true; loadPlans(market).then(data => { if (here) setPlans(data); }, () => {}); return () => { here = false; }; }, [market]);
  return plans;
}
