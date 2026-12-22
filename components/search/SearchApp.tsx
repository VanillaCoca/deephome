"use client";
import { useEffect } from "react";
import { LayoutGroup, MotionConfig } from "motion/react";
import { useFavorites } from "@/lib/useFavorites";
import type { Market } from "@/src/engine/types";
import { Capsule } from "./Capsule";
import { Header } from "./Header";
import { HomeView } from "./HomeView";
import { Stage } from "./Stage";
import { Start } from "./Start";
import { SearchProvider, useSearch } from "./store";

export function SearchApp({ markets, model, start, openAt }: { markets: Market[]; model: boolean; start?: string; openAt?: string }) {
  return <SearchProvider markets={markets} model={model} start={start}><MotionConfig reducedMotion="user"><LayoutGroup><Screens openAt={openAt}/></LayoutGroup></MotionConfig></SearchProvider>;
}
function Screens({ openAt }: { openAt?: string }) {
  const { version, homeId, home, say } = useSearch(), { favorites, ready, toggle, signedIn } = useFavorites();
  const keep = { favorites, ready, toggle: (id: string) => void toggle(id) };
  // Links from the website and old bookmarks carry a sentence.
  useEffect(() => { const words = new URLSearchParams(location.search).get("q"); if (words && !new URLSearchParams(location.search).has("s")) void say(words); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-3 focus:z-120 focus:rounded-full focus:bg-text-primary focus:px-4 focus:py-2 focus:text-background-primary-default">Skip to content</a>
    <Header signedIn={signedIn}/>
    {version ? <Stage key="stage" keep={keep}/> : (homeId ?? openAt) ? null : <Start/>}
    {home && <HomeView key={home.id} home={home} keep={keep}/>}
    <Capsule/>
  </>;
}
