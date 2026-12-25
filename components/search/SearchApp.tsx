"use client";
import { useEffect, useMemo } from "react";
import { MotionConfig } from "motion/react";
import { useText } from "@/components/preferences/Language";
import { useFavorites } from "@/lib/useFavorites";
import type { Market } from "@/src/engine/types";
import { Capsule } from "./Capsule";
import { Header } from "./Header";
import { HomeView } from "./HomeView";
import { Stage } from "./Stage";
import { Start } from "./Start";
import { SearchProvider, useSearch, useTalk } from "./store";

export function SearchApp({ markets, model, start, words, openAt }: { markets: Market[]; model: boolean; start?: string; words?: string; openAt?: string }) {
  return <SearchProvider markets={markets} model={model} start={start} words={words}><MotionConfig reducedMotion="user"><Screens openAt={openAt}/></MotionConfig></SearchProvider>;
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
