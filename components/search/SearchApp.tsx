"use client";
import { useEffect, useMemo, useState } from "react";
import { MotionConfig } from "motion/react";
import { useText } from "@/components/preferences/Language";
import { useFavorites } from "@/lib/useFavorites";
import type { Market } from "@/src/engine/types";
import { marketsOf, type SampleList } from "@/src/web/sampleMarket";
import { Capsule } from "./Capsule";
import { Header } from "./Header";
import { HomeView } from "./HomeView";
import { Stage } from "./Stage";
import { Start } from "./Start";
import { SearchProvider, useSearch, useTalk } from "./store";

/** `joining` says that there are sample cities too. They come after the page, because the first list takes the server some seconds. */
export function SearchApp({ markets: first, model, start, words, openAt, joining }: { markets: Market[]; model: boolean; start?: string; words?: string; openAt?: string; joining?: boolean }) {
  const [samples, setSamples] = useState<Market[]>(), markets = useMemo(() => samples?.length ? [...first.filter(m => !samples.some(s => s.id === m.id)), ...samples] : first, [first, samples]);
  useEffect(() => { if (!joining) return; const stop = new AbortController(); fetch("/api/markets", { signal: stop.signal }).then(r => r.ok ? r.json() as Promise<SampleList> : undefined).then(list => setSamples(list ? marketsOf(list) : []), () => { if (!stop.signal.aborted) setSamples([]); }); return () => stop.abort(); }, [joining]);
  return <SearchProvider markets={markets} joining={joining && !samples} model={model} start={start} words={words}><MotionConfig reducedMotion="user"><Screens openAt={openAt}/></MotionConfig></SearchProvider>;
}
function Screens({ openAt }: { openAt?: string }) {
  const { version, homeId, home } = useSearch(), { favorites, ready, toggle, signedIn } = useFavorites(), t = useText();
  const keep = useMemo(() => ({ favorites, ready, toggle: (id: string) => void toggle(id) }), [favorites, ready, toggle]);
  return <>
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-3 focus:z-120 focus:rounded-full focus:bg-text-primary focus:px-4 focus:py-2 focus:text-background-primary-default">{t.skip}</a>
    <div inert={Boolean(home)}>
      <Header signedIn={signedIn}/>
      {version ? <Stage key="stage" keep={keep}/> : (homeId ?? openAt) ? null : <Start/>}
    </div>
    {home && <HomeView key={home.id} home={home} keep={keep}/>}
    <Capsule/><Arrival/>
  </>;
}
/** A sentence that came with the link is sent as soon as the page can. */
function Arrival() {
  const { say, arrived } = useTalk();
  useEffect(() => { if (arrived) void say(arrived); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
