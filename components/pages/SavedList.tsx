"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { RiArrowRightUpLine, RiHeart3Fill, RiHeart3Line } from "@remixicon/react";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Plan } from "@/components/plan/Plan";
import { factsOf, plural } from "@/components/search/words";
import { useFavorites } from "@/lib/useFavorites";
import type { Home, Market } from "@/src/engine/types";
import { cx } from "@/utils/cx";
import { Problem } from "./AuthCard";
import { Compare } from "./Compare";
import { costOf, givenOut, isClosed, placeName, sunOf } from "./facts";
import type { Found, Lookup } from "./homes";
import { PageLink, Title } from "./Page";

const MOST = 3;
export const SavedList = () => <SavedHomes {...useFavorites()}/>;

/** The kept homes. A home someone lets go stays in its place until they leave the page, so a slip is one click to undo. */
export function SavedHomes({ favorites, savedDates, ready, signedIn, toggle, error }: Omit<ReturnType<typeof useFavorites>, "toggle"> & { toggle: (id: string) => Promise<boolean> }) {
  const [known, setKnown] = useState<Lookup>({ homes: [], markets: {} }), [failed, setFailed] = useState(false), [attempt, setAttempt] = useState(0), [chosen, setChosen] = useState<string[]>([]);
  const comparing = useSearchParams().has("compare"), title = useRef<HTMLHeadingElement>(null), moved = useRef(comparing);
  const missing = useMemo(() => JSON.stringify([...favorites].filter(id => !known.homes.some(found => found.id === id)).sort()), [favorites, known]);
  useEffect(() => { if (ready && !signedIn) setKnown({ homes: [], markets: {} }); }, [ready, signedIn]);
  useEffect(() => {
    if (!ready || !signedIn || missing === "[]") return;
    const abort = new AbortController(); setFailed(false);
    fetch("/saved/homes", { method: "POST", headers: { "Content-Type": "application/json" }, body: `{"ids":${missing}}`, signal: abort.signal })
      .then(answer => answer.ok ? answer.json() as Promise<Lookup> : Promise.reject(new Error(String(answer.status))))
      .then(more => setKnown(all => ({ homes: [...all.homes, ...more.homes], markets: { ...all.markets, ...more.markets } })))
      .catch(() => { if (!abort.signal.aborted) setFailed(true); });
    return () => abort.abort();
  }, [ready, signedIn, missing, attempt]);
  useEffect(() => { if (moved.current !== comparing) { moved.current = comparing; scrollTo({ top: 0, behavior: "instant" }); title.current?.focus(); } }, [comparing]);

  const { groups, gone, listed } = useMemo(() => {
    const newest = [...known.homes].sort((a, b) => (savedDates[b.id] ?? "").localeCompare(savedDates[a.id] ?? "")), groups = new Map<string, Found[]>();
    for (const found of newest) if (found.home) groups.set(found.home.market, [...groups.get(found.home.market) ?? [], found]);
    return { groups: [...groups], listed: newest.filter(found => found.home && favorites.has(found.id)), gone: newest.filter(found => !found.home && favorites.has(found.id)) };
  }, [known, savedDates, favorites]);
  const few = listed.length <= MOST, side = few ? listed : listed.filter(found => chosen.includes(found.id)), able = side.length > 1;
  const show = (on: boolean) => history[on ? "pushState" : "replaceState"](null, "", on ? "/saved?compare=1" : "/saved");
  const count = favorites.size, remove = (id: string) => void toggle(id);

  if (error && !known.homes.length) return <Say line={<Problem>{error}</Problem>}><Button className="mt-6 rounded-full px-4" onClick={() => location.reload()}>Try again</Button></Say>;
  if (failed) return <Say line={<Problem>Your saved homes could not be loaded. Check your connection.</Problem>}><Button className="mt-6 rounded-full px-4" onClick={() => setAttempt(n => n + 1)}>Try again</Button></Say>;
  if (!ready || signedIn && missing !== "[]") return <div aria-busy="true"><Title>Saved homes</Title><p role="status" className="sr-only">Loading your saved homes</p><div className="mt-8 grid gap-6">{[0, 1, 2].map(i => <div key={i} className="flex items-center gap-4"><Skeleton className="size-18 shrink-0"/><div className="grid flex-1 gap-2"><Skeleton shape="text" className="h-4 w-48 max-w-full"/><Skeleton shape="text" className="h-4 w-32"/></div></div>)}</div></div>;
  if (!signedIn) return <Say line="Sign in to keep homes here and open them on any device."><PageLink href="/login?next=%2Fsaved" className="mt-6">Sign in</PageLink></Say>;
  if (!known.homes.length) return <Say line="Homes you save appear here."><PageLink href="/" className="mt-6">Find a home</PageLink></Say>;
  if (comparing && able) return <><Title ref={title} tabIndex={-1}>{side.length === 2 ? "Two" : "Three"} homes side by side</Title><Compare homes={side} markets={known.markets} onClose={() => show(false)}/></>;

  const named = groups.length > 1 || gone.length > 0 && groups.length > 0;
  return <>
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><Title ref={title} tabIndex={-1}>Saved homes</Title><p role="status" className="mt-2 text-body-regular text-text-secondary">{count ? plural(count, "home") : "Nothing saved any more."}{listed.length > MOST && ". Choose two or three to compare them."}</p></div>
      {few && able && <Button variant="secondary" className="rounded-full px-4" onClick={() => show(true)}>Compare {side.length === 2 ? "both" : "all three"}</Button>}
    </div>
    {error && <div className="mt-4"><Problem>{error}</Problem></div>}
    {groups.map(([id, homes]) => <section key={id} aria-label={placeName(known.markets[id])} className="mt-8">
      {named && <h2 className="mb-2 text-title-2-medium text-text-primary">{placeName(known.markets[id])}</h2>}
      <ul className="-mx-3">{homes.map(({ home, plan }) => <Row key={home!.id} home={home!} plan={plan} market={known.markets[id]} kept={favorites.has(home!.id)} onKeep={() => remove(home!.id)}
        choice={few ? undefined : { on: chosen.includes(home!.id), full: side.length >= MOST, set: on => setChosen(all => on ? [...all, home!.id] : all.filter(x => x !== home!.id)) }}/>)}</ul>
    </section>)}
    {gone.length > 0 && <section aria-labelledby="gone" className="mt-12">
      <h2 id="gone" className="text-title-2-medium text-text-primary">No longer listed</h2>
      <p className="mt-1 max-w-[60ch] text-body-regular text-pretty text-text-secondary">These are not among the homes DeepHome can check today, so they are probably taken.</p>
      <ul className="mt-3">{gone.map(({ id, earlier }) => <li key={id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-separator-border py-4">
        <div className="min-w-0 flex-1 basis-56"><h3 className="text-body-medium text-text-primary">{earlier?.title ?? "A home that was taken down"}</h3><p className="text-body-regular text-text-secondary">{[earlier && `${earlier.city}, from our earlier Canadian list`, savedDates[id] && `saved ${saved(savedDates[id])}`].filter(Boolean).join(", ").replace(/^s/, "S")}</p></div>
        {earlier && <ButtonLink variant="secondary" size="small" className="rounded-full px-3" href={earlier.url} target="_blank" rel="noreferrer" trailingIcon={RiArrowRightUpLine}>Ask {short(earlier.publisher)}</ButtonLink>}
        <Button variant="secondary" size="small" className="rounded-full px-3" onClick={() => remove(id)}>Remove<span className="sr-only"> {earlier?.title ?? `the home saved ${savedDates[id] ? saved(savedDates[id]) : "earlier"}`}</span></Button>
      </li>)}</ul>
    </section>}
    {!few && side.length > 0 && <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4"><div role="group" aria-label="Compare" className="condense pointer-events-auto flex items-center gap-2 rounded-full border border-border-button-default bg-background-primary-default py-2 ps-5 pe-2 shadow-dropdown">
      <p role="status" className="me-2 text-body-regular whitespace-nowrap text-text-secondary">{side.length === 1 ? "Choose one more" : `${side.length} homes`}</p>
      <Button variant="ghost" size="small" className="rounded-full bg-transparent px-3" onClick={() => setChosen([])}>Clear</Button><Button size="small" className="rounded-full px-3" disabled={!able} onClick={() => show(true)}>Compare</Button>
    </div></div>}
  </>;
}
const Say = ({ line, children }: { line: React.ReactNode; children: React.ReactNode }) => <><Title>Saved homes</Title><div className="mt-4 text-headline-regular text-text-secondary">{line}</div>{children}</>;
const saved = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const short = (name: string) => name.length > 24 ? "the publisher" : name;

function Row({ home, plan, market, kept, onKeep, choice }: { home: Home; plan?: Found["plan"]; market: Market; kept: boolean; onKeep: () => void; choice?: { on: boolean; full: boolean; set: (on: boolean) => void } }) {
  const cost = costOf(home, market), sun = sunOf(home), way = home.place.transit, closed = isClosed(home), fade = cx("transition-opacity duration-150", !kept && "opacity-50");
  return <li className="group relative grid grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-2xl p-3 transition-colors duration-150 hover:bg-background-secondary-default sm:grid-cols-[72px_minmax(0,1fr)_minmax(0,1.1fr)_120px_auto]">
    <div className="size-18 self-start overflow-hidden rounded-xl border border-separator-border bg-background-secondary-default sm:self-center">{plan && <Plan plan={plan} view={110}/>}</div>
    <div className={cx("min-w-0", fade)}>
      <h3 className="text-body-medium text-text-primary"><Link href={`/home/${encodeURIComponent(home.id)}`} className="block truncate outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-border-focus-ring">{home.title}</Link></h3>
      <p className="truncate text-body-regular text-text-secondary">{home.area}</p>
      <p className="truncate text-caption-1-regular text-text-secondary">{factsOf(home, market).join(", ")}</p>
    </div>
    <div className={cx("order-last col-span-2 col-start-2 min-w-0 text-body-regular text-text-secondary sm:order-none sm:col-span-1 sm:col-start-auto", fade)}>
      {closed ? <p className="text-text-primary">{givenOut(home, market).at(-1)}. Probably taken.</p> : <>{sun && <p className="truncate">{sun} of sun in March</p>}{way && <p className="truncate">{way.toCentre} min to {market.centre.name}</p>}{!sun && !way && <p className="truncate">{givenOut(home, market)[0]}</p>}</>}
    </div>
    <div className={cx("col-start-2 row-start-2 flex items-baseline gap-1.5 tabular-nums sm:col-start-auto sm:row-start-auto sm:block sm:text-end", fade)}><span className="block text-body-medium text-text-primary">{cost.main}</span><span className="text-caption-1-regular text-text-secondary">{cost.unit}</span></div>
    <div className="z-10 col-start-3 row-start-1 flex items-center gap-3 self-start sm:col-start-auto sm:row-start-auto sm:self-center">
      {choice && <Checkbox isSelected={choice.on && kept} isDisabled={!kept || !choice.on && choice.full} onChange={choice.set}><span className="sr-only sm:not-sr-only">Compare</span><span className="sr-only"> {home.title}</span></Checkbox>}
      <Button variant="ghost" size="small" iconOnly leadingIcon={kept ? RiHeart3Fill : RiHeart3Line} aria-pressed={kept} aria-label={kept ? `Remove ${home.title} from saved` : `Save ${home.title} again`} className="rounded-full bg-transparent text-text-primary" onClick={onKeep}/>
    </div>
  </li>;
}
