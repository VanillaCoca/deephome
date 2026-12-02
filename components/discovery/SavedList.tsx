"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart, House } from "lucide-react";
import { useFavorites } from "@/lib/useFavorites";
import { PropertyCard } from "./PropertyCard";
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
  if (!ready || (signedIn && favorites.size > 0 && phase !== "error" && (phase === "loading" || loadedKey !== idsKey))) return <p role="status">Loading saved properties…</p>;
  if (error || phase === "error") return <div className="dh-empty" role="alert"><h2>We couldn’t load your saved places</h2><p>{error || "Please try again."}</p><button className="dh-primary" onClick={() => error ? window.location.reload() : setAttempt(a=>a+1)}>Try again</button></div>;
  if (!signedIn || !favorites.size) return <div className="dh-empty"><Heart size={34}/><h2>{signedIn ? "Start your shortlist" : "Keep your favourite places together"}</h2><p>{signedIn ? "Select the heart on a property to save it here." : "Sign in to save properties and revisit them on any device."}</p>
    <Link className="dh-primary" href={signedIn ? "/" : "/login?next=%2Fsaved"}>{signedIn ? "Explore properties" : "Sign in"}</Link></div>;
  return <><p className="dh-muted">{items.length} saved {items.length === 1 ? "property" : "properties"}</p>
  <div className="dh-grid">{items.map(({ id, property }, index) => property
    ? <PropertyCard key={id} property={property} saved={favorites.has(id)} from="/saved" toggle={() => void toggle(id)}/>
    : <article className="dh-unavailable" key={id}><House size={24} aria-hidden="true"/>
      <h2>Property no longer listed</h2>
      {savedDates[id] && <p>Saved {new Date(savedDates[id]).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" })}</p>}
      <p>This saved property is no longer in the public catalogue.</p>
      <button className="dh-link-button" aria-label={`Remove unavailable saved property ${index + 1}`} onClick={() => void toggle(id)}>Remove from saved</button>
    </article>)}</div></>;
}
