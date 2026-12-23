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

export function SearchApp({ markets, model, start, openAt }: { markets: Market[]; model: boolean; start?: string; openAt?: string }) {
  return <SearchProvider markets={markets} model={model} start={start}><MotionConfig reducedMotion="user"><Screens openAt={openAt}/></MotionConfig></SearchProvider>;
}
function Screens({ openAt }: { openAt?: string }) {
  const { version, homeId, home } = useSearch(), { favorites, ready, toggle, signedIn } = useFavorites(), t = useText();
  const keep = useMemo(() => ({ favorites, ready, toggle: (id: string) => void toggle(id) }), [favorites, ready, toggle]);
  return <>
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-3 focus:z-120 focus:rounded-full focus:bg-text-primary focus:px-4 focus:py-2 focus:text-background-primary-default">{t.skip}</a>
    <Header signedIn={signedIn}/>
    {version ? <Stage key="stage" keep={keep}/> : (homeId ?? openAt) ? null : <Start/>}
    {home && <HomeView key={home.id} home={home} keep={keep}/>}
    <Capsule/><Arrival/>
  </>;
}
/** Links from the website and old bookmarks carry a sentence. */
function Arrival() {
  const { say } = useTalk();
  useEffect(() => { const words = new URLSearchParams(location.search).get("q"); if (words && !new URLSearchParams(location.search).has("s")) void say(words); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
