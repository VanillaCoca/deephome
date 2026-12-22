"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useFavorites } from "@/lib/useFavorites";
import { PropertyRow } from "./PropertyCard";
import { longDate, plural } from "./presentation";
import { currencyOf } from "@/src/catalog/offer";
import type { PropertyRecord } from "@/src/catalog/types";

export function SavedList() {
  const { favorites, savedDates, ready, signedIn, toggle, error } = useFavorites();
  const idsKey = JSON.stringify([...favorites].sort());
  const [items, setItems] = useState<{ id: string; property: PropertyRecord | null }[]>([]);
  const [loadedKey, setLoadedKey] = useState("");
  const [phase, setPhase] = useState<"loading" | "done" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const ids: string[] = JSON.parse(idsKey);
    const abort = new AbortController();
    if (!ready || !signedIn || !ids.length) { setItems([]); setPhase("done"); return; }
    setPhase("loading");
    Promise.all(ids.map(async id => {
      const response = await fetch("/api/listing/" + encodeURIComponent(id), { signal: abort.signal });
      if (response.status === 404 || response.status === 410) return { id, property: null };
      if (!response.ok) throw Error("lookup");
      return { id, property: await response.json() as PropertyRecord };
    })).then(records => {
      if (!abort.signal.aborted) { setItems(records); setLoadedKey(idsKey); setPhase("done"); }
    }).catch(() => { if (!abort.signal.aborted) setPhase("error"); });
    return () => abort.abort();
  }, [idsKey, ready, signedIn, attempt]);

  if (!ready || (signedIn && favorites.size > 0 && phase !== "error" && (phase === "loading" || loadedKey !== idsKey))) return <p className="dh-explain" role="status">Loading your saved homes…</p>;
  if (error || phase === "error") return <div role="alert"><p className="dh-explain">{error || "Your saved homes could not be loaded."}</p><button type="button" className="dh-primary" onClick={() => error ? window.location.reload() : setAttempt(a => a + 1)}>Try again</button></div>;
  if (!signedIn) return <><p className="dh-explain">Sign in to keep a list of homes and open it on any device.</p><Link className="dh-primary" href="/login?next=%2Fsaved">Sign in</Link></>;
  if (!favorites.size) return <><p className="dh-explain">Nothing saved yet. Select the heart beside a home and it appears here.</p><Link className="dh-primary" href="/">Find a home</Link></>;
  const mixed = new Set(items.flatMap(({ property }) => property?.price == null ? [] : [currencyOf(property)])).size > 1;
  return <>
    <p className="dh-explain" role="status">{plural(items.length, "home", "homes")}</p>
    <ul className="dh-rows">{items.map(({ id, property }) => property
      ? <PropertyRow key={id} home={property} saved={favorites.has(id)} from="/saved" named={mixed} toggle={() => void toggle(id)}/>
      : <li className="dh-row dh-row-gone" key={id}>
        <div className="dh-row-what"><h2>No longer listed</h2><p>{savedDates[id] ? `Saved ${longDate(savedDates[id])}. ` : ""}Its publisher has taken this home down.</p></div>
        <button type="button" className="dh-button" onClick={() => void toggle(id)}>Remove<span className="sr-only"> this home from your list</span></button>
      </li>)}</ul>
  </>;
}
