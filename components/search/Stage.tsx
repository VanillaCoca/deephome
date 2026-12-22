"use client";
import { useEffect, useMemo, useState, type Ref } from "react";
import { AnimatePresence, motion } from "motion/react";
import { RiAddLine, RiBuildingLine, RiHeart3Fill, RiHeart3Line, RiSubtractLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Plan } from "@/components/plan/Plan";
import { Sides } from "@/components/plan/Sides";
import { money } from "@/src/engine";
import { windows } from "@/src/engine/advise";
import type { Home, Pick, Plans, Ranked } from "@/src/engine/types";
import { cx } from "@/utils/cx";
import { usePlans, useSearch } from "./store";
import { Eligible } from "./Eligible";
import { TradeOff } from "./TradeOff";
import { againstOf, day, factsOf, plural } from "./words";

const spring = { type: "spring", stiffness: 420, damping: 38 } as const;
const names = { best: "Best fit", value: "Best value", stretch: "Worth stretching for" };
const PAGE = 20;
export interface Keeping { favorites: Set<string>; ready: boolean; toggle: (id: string) => void }

export function Stage({ keep }: { keep: Keeping }) {
  const { decision, place, difference, change, market, version } = useSearch(), plans = usePlans(market.id), [more, setMore] = useState(PAGE);
  // A new sentence is a new answer, so it is read from the top. A moved control leaves people where they are.
  const asked = version?.said ? version.id : undefined;
  useEffect(() => { if (asked && scrollY > 80) scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); setMore(PAGE); }, [asked]);
  const picked = useMemo(() => new Set(decision?.picks.map(p => p.id)), [decision]);
  if (!decision || !place) return <Waiting/>;
  const { picks, ranked, nearly, swaps, prices, funnel } = decision, rest = ranked.filter(r => !picked.has(r.id)), fresh = new Set(difference?.arrived);
  const best = picks[0] && place.byId.get(picks[0].id);
  return <main id="main" className="mx-auto max-w-[1180px] px-4 pt-6 pb-48 sm:px-6 sm:pt-10">
    <section aria-labelledby="decision">
      <p role="status" className="text-body-regular text-text-secondary">{difference?.line || `${ranked.length.toLocaleString("en")} of ${plural(funnel[0]?.left ?? place.homes.length, "home")} in ${place.market.region} work for you.`}</p>
      <h1 id="decision" className="mt-2 max-w-[24ch] text-[clamp(1.875rem,4.4vw,3rem)] leading-[1.08] font-medium tracking-[-.035em] text-balance text-text-primary">{best ? headline(picks, best, decision.brief.budget && money(decision.brief.budget.amount, place.market)) : "Nothing here meets all of this today."}</h1>
      <Eligible/>
      {!picks.length && <div className="mt-6 flex flex-wrap gap-2">{decision.closest?.map(c => <Button key={c.label} className="rounded-full" onClick={() => change(c.changes, c.label)}>{c.label}: {plural(c.homes, "home")}</Button>)}{[...decision.filters].filter(f => f.rulesOut > 0 && f.drop.length).sort((a, b) => b.rulesOut - a.rulesOut).slice(0, 3).map(f => <Button key={f.id} variant="secondary" className="rounded-full" onClick={() => change(f.drop, `Without ${f.label}`)}>Without {f.label}: {plural(f.rulesOut, "home")}</Button>)}</div>}
      {picks.length > 0 && <div className={cx("mt-6 grid gap-4 sm:mt-8", picks.length === 2 && "md:grid-cols-2", picks.length > 2 && "md:grid-cols-3")}>
        <AnimatePresence mode="popLayout" initial={false}>{picks.map(pick => <PickCard key={pick.id} pick={pick} ranked={(ranked.find(r => r.id === pick.id) ?? nearly.find(r => r.id === pick.id))} home={place.byId.get(pick.id)!} plans={plans} keep={keep} across={picks.length} drawn={picks.every(p => place.byId.get(p.id)?.plan)} fresh={fresh.has(pick.id)}/>)}</AnimatePresence>
      </div>}
    </section>

    <SunnySide plans={plans}/>
    {swaps.length > 0 && <section aria-label="A better way to get it" className={cx("mt-4 grid gap-4", swaps.length > 1 && "md:grid-cols-2")}>{swaps.map(swap => { const { homes, perMonth } = swap.effect; return <div key={swap.id} className="condense flex flex-col rounded-3xl bg-background-secondary-default p-5 sm:p-8">
      <p className="text-title-3-regular text-text-tertiary"><s>{swap.from}</s></p><h2 className="mt-1 text-title-1-medium tracking-tight text-balance text-text-primary">{swap.to}</h2><p className="mt-3 mb-6 max-w-[54ch] text-headline-regular text-pretty text-text-secondary">{swap.why}</p>
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2"><Button className="rounded-full" onClick={() => change(swap.accept, swap.to)}>Search by this</Button><span className="text-body-regular text-text-secondary tabular-nums">{[homes > 0 && plural(homes, "more home"), perMonth && `${money(Math.abs(perMonth), place.market)} ${perMonth < 0 ? "less" : "more"} a month`].filter(Boolean).join(", ")}</span></div>
    </div>; })}</section>}

    {ranked.length > 4 && <section aria-label="Cost and fit" className="mt-4"><TradeOff/></section>}

    {rest.length > 0 && <section aria-labelledby="rest" className="mt-14">
      <h2 id="rest" className="text-title-2-medium text-text-primary">The other {rest.length.toLocaleString("en")}, best first</h2>
      <ul className="mt-3 -mx-3"><AnimatePresence mode="popLayout" initial={false}>{rest.slice(0, more).map((r, i) => <Row key={r.id} ranked={r} home={place.byId.get(r.id)!} plans={plans} keep={keep} fresh={fresh.has(r.id)} delay={i}/>)}</AnimatePresence></ul>
      {rest.length > more && <Button variant="secondary" className="mt-4 rounded-full" onClick={() => setMore(n => n + PAGE)}>Show {Math.min(PAGE, rest.length - more)} more</Button>}
    </section>}

    {nearly.length > 0 && <section aria-labelledby="nearly" className="mt-14">
      <h2 id="nearly" className="text-title-2-medium text-text-primary">Nearly, and better</h2>
      <p className="mt-1 max-w-[60ch] text-body-regular text-text-secondary">These miss one condition by a little and would beat your best one.</p>
      <ul className="mt-3 -mx-3">{nearly.slice(0, 4).map(r => <Row key={r.id} ranked={r} home={place.byId.get(r.id)!} plans={plans} keep={keep} misses={r.misses}/>)}</ul>
    </section>}

    {prices.length > 0 && <section aria-labelledby="prices" className="mt-14">
      <h2 id="prices" className="text-title-2-medium text-text-primary">What things cost here</h2>
      <p className="mt-1 max-w-[64ch] text-body-regular text-text-secondary">Estimated from today’s rents in {place.market.region}, everything else being equal. The range is where the true figure most likely lies.</p>
      <dl className="mt-4 grid gap-px overflow-hidden rounded-3xl border border-border-button-default bg-separator-border sm:grid-cols-2 lg:grid-cols-3">{prices.map(price => <div key={price.what} className="bg-background-primary-default p-5"><dt className="text-body-regular text-text-secondary">{price.what}</dt><dd className="mt-1 text-title-1-medium tracking-tight text-text-primary">{price.perMonth > 0 ? "+" : "−"}{money(Math.abs(price.perMonth), place.market)}</dd><dd className="mt-0.5 text-caption-1-regular text-text-tertiary tabular-nums">{money(price.low, place.market)} to {money(price.high, place.market)} a month</dd></div>)}</dl>
    </section>}
    <Credits/>
  </main>;
}

/** Somebody asked for windows and got sun. This shows why, on the first home where it makes the most difference. */
function SunnySide({ plans }: { plans?: Plans }) {
  const { decision, place } = useSearch(), aim = decision?.brief.aims.find(a => a.id === "light" && a.mode !== "literal" && windows.test(a.said.toLowerCase()));
  if (!aim || !decision || !place || !plans) return null;
  const hours = (h: Home) => h.place.sun?.sides.map(s => s.march) ?? [], split = (h: Home) => Math.max(...hours(h)) >= 4 && Math.min(...hours(h)) < 1;
  const home = decision.ranked.map(r => place.byId.get(r.id)!).find(h => h.plan && plans[h.plan] && split(h)), known = place.homes.filter(h => hours(h).length);
  if (!home) return null;
  return <section aria-label="Why sun, not window size" className="condense mt-4 grid gap-x-12 gap-y-6 rounded-3xl bg-background-secondary-default p-5 sm:p-8 md:grid-cols-[minmax(0,1fr)_280px] md:items-center">
    <div><p className="text-title-3-regular text-text-tertiary"><s>Big windows</s></p><h2 className="mt-1 text-title-1-medium tracking-tight text-text-primary">The sunny side</h2>
      <p className="mt-3 max-w-[54ch] text-headline-regular text-pretty text-text-secondary">In {known.filter(split).length} of {known.length} homes here, one side gets over 4 hours of sun in March and another less than one, whatever the glass. So these are ranked by sun, and each home says which side to ask for.</p></div>
    <Sides home={home} plan={plans[home.plan!]}/>
  </section>;
}
function headline(picks: Pick[], best: Home, budget?: string) {
  if (picks.length > 1 && budget) return `${picks.length === 2 ? "Two" : "Three"} ways to spend ${budget} well`;
  return `${best.title} gives you the most${budget ? ` for ${budget}` : ""}`;
}
export function Credits() {
  const { market } = useSearch();
  return <p className="mt-16 max-w-[76ch] text-caption-1-regular text-text-tertiary">Homes from <a className="underline underline-offset-2 hover:text-text-secondary" href={market.source.url} rel="noreferrer" target="_blank">{market.source.name}</a>, checked {new Date(market.checkedAt).toLocaleString("en-GB", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: market.timeZone })}. Buildings, streets and places © OpenStreetMap contributors and Overture Maps Foundation. Sun, noise and travel times are our calculations. <a className="underline underline-offset-2 hover:text-text-secondary" href="/sources">How we calculate</a></p>;
}

const mark = (fresh?: boolean) => fresh ? <span className="rounded-full bg-text-primary px-2 py-0.5 text-caption-2-medium text-background-primary-default">New</span> : null;
function Keep({ home, keep, className }: { home: Home; keep: Keeping; className?: string }) {
  const on = keep.favorites.has(home.id);
  return <Button variant="secondary" size="small" iconOnly leadingIcon={on ? RiHeart3Fill : RiHeart3Line} aria-label={on ? `Remove ${home.title} from saved` : `Save ${home.title}`} aria-pressed={on} disabled={!keep.ready} onClick={() => keep.toggle(home.id)} className={cx("rounded-full", className)}/>;
}
export function PlanOf({ home, plans, view, className }: { home: Home; plans?: Plans; view?: number; className?: string }) {
  const plan = home.plan ? plans?.[home.plan] : undefined;
  if (plan) return <Plan plan={plan} view={view} className={className}/>;
  return home.plan && !plans ? <Skeleton className="size-full rounded-none"/> : null;
}

/** `drawn` is false when one of the cards has no drawing. Then none shows it, so that they stay comparable. */
function PickCard({ ref, pick, ranked, home, plans, keep, across, drawn, fresh }: { ref?: Ref<HTMLElement>; pick: Pick; ranked?: Ranked; home: Home; plans?: Plans; keep: Keeping; across: number; drawn: boolean; fresh?: boolean }) {
  const wide = across === 1;
  const { openHome, place, point } = useSearch(), market = place!.market, facts = factsOf(home, market), gives = pick.gives.filter(text => !facts.includes(text)).slice(0, 3), total = ranked?.cost.total ?? home.price ?? 0, note = againstOf(ranked?.against, total, market);
  return <motion.article ref={ref} layout transition={spring} initial={{ opacity: 0, scale: .97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .97, transition: { duration: .15 } }} style={{ borderRadius: 24 }} onPointerEnter={() => point(home.id)} onPointerLeave={() => point(null)}
    className={cx("group relative flex flex-col overflow-hidden border border-border-button-default bg-background-primary-default transition-colors duration-150 hover:border-border-button-active", wide && "md:flex-row")}>
    {drawn && <div className={cx("relative overflow-hidden", across === 2 ? "aspect-[4/3] md:aspect-[2/1]" : "aspect-[4/3]", " border-b border-separator-border", wide && "md:aspect-auto md:min-h-80 md:w-1/2 md:border-e md:border-b-0")}><PlanOf home={home} plans={plans}/></div>}
    <div className="absolute start-4 top-4 flex gap-1.5"><span className="rounded-full bg-background-primary-default px-3 py-1 text-caption-1-medium text-text-primary shadow-sm">{names[pick.kind]}</span>{mark(fresh)}</div>
    <Keep home={home} keep={keep} className="absolute end-4 top-4 z-10"/>
    <div className={cx("flex flex-1 flex-col p-5 sm:p-6", !drawn && "pt-16 sm:pt-16", wide && drawn && "md:justify-center md:px-10")}>
      <p className="text-title-1-medium tracking-tight text-text-primary">{money(total, market)}<span className="text-body-regular tracking-normal text-text-secondary"> a month</span></p>
      <h2 className="mt-2 text-headline-medium text-text-primary"><button type="button" onClick={() => openHome(home.id)} className="cursor-pointer text-start outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:ring-2 focus-visible:after:ring-border-focus-ring">{home.title}</button></h2>
      <p className="text-body-regular text-text-secondary">{[home.area, ...facts].join(", ")}</p>
      <p className="mt-3 text-body-regular text-pretty text-text-primary">{pick.why}</p>
      <ul className="mt-4 grid gap-1.5 text-body-regular text-text-secondary">
        {gives.map(text => <li key={text} className="flex gap-2"><RiAddLine aria-label="Gives" className="mt-0.5 size-4 shrink-0 text-foreground-icon-primary"/>{text}</li>)}
        {pick.costs.slice(0, 2).map(text => <li key={text} className="flex gap-2"><RiSubtractLine aria-label="Costs you" className="mt-0.5 size-4 shrink-0 text-foreground-icon-tertiary"/>{text}</li>)}
      </ul>
      <p className={cx("flex flex-wrap justify-between gap-x-4 pt-5 text-caption-1-regular text-text-tertiary tabular-nums", !wide && "mt-auto")}>{home.access.applyBy && <span>Apply by {day(home.access.applyBy, market)}</span>}{note && !gives.some(text => text.includes("similar homes")) && <span>{note}</span>}</p>
    </div>
  </motion.article>;
}

function Row({ ref, ranked, home, plans, keep, fresh, misses, delay = 0 }: { ref?: Ref<HTMLLIElement>; ranked: Ranked; home: Home; plans?: Plans; keep: Keeping; fresh?: boolean; misses?: string; delay?: number }) {
  const { openHome, place, pointed, point } = useSearch(), market = place!.market;
  const facts = factsOf(home, market), told = ranked.reasons.filter(r => r.basis !== "unknown" && !facts.includes(r.fact)).slice(0, 2);
  return <motion.li ref={ref} layout="position" transition={spring} initial={{ opacity: 0, scale: .98 }} animate={{ opacity: 1, scale: 1, transition: { ...spring, delay: Math.min(delay, 6) * .04 } }} exit={{ opacity: 0, transition: { duration: .12 } }} onPointerEnter={() => point(home.id)} onPointerLeave={() => point(null)}
    className={cx("group relative grid grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 rounded-2xl p-3 transition-colors duration-150 hover:bg-background-secondary-default sm:grid-cols-[72px_minmax(0,15rem)_minmax(0,1fr)_auto_36px] sm:gap-x-6", pointed === home.id && "bg-background-secondary-default")}>
    <div className="row-span-2 size-18 overflow-hidden rounded-xl border border-separator-border bg-background-secondary-default sm:row-span-1">{home.plan ? <PlanOf home={home} plans={plans} view={110}/> : <span className="grid size-full place-items-center"><RiBuildingLine aria-hidden className="size-5 text-foreground-icon-quaternary"/></span>}</div>
    <div className="min-w-0">
      <h3 className="flex items-center gap-2 text-body-medium text-text-primary"><button type="button" onClick={() => openHome(home.id)} className="min-w-0 cursor-pointer truncate text-start outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-border-focus-ring">{home.title}</button>{mark(fresh)}</h3>
      <p className="truncate text-body-regular text-text-secondary">{home.area}</p>
      <p className="truncate text-caption-1-regular text-text-tertiary">{facts.join(", ")}</p>
    </div>
    <div className="order-last col-span-2 col-start-2 min-w-0 text-body-regular text-text-secondary sm:order-none sm:col-span-1 sm:col-start-auto">{misses ? <p className="text-pretty text-text-primary">{misses}</p> : told.map(r => <p key={r.aim} className="truncate">{r.fact}</p>)}</div>
    <p className="text-end tabular-nums"><span className="block text-body-medium text-text-primary">{money(ranked.cost.total, market)}</span><span className="text-caption-1-regular text-text-tertiary">Fit {ranked.fit}</span></p>
    <Keep home={home} keep={keep} className="hidden border-transparent bg-transparent shadow-none sm:relative sm:z-10 sm:inline-flex"/>
  </motion.li>;
}

function Waiting() {
  return <main id="main" className="mx-auto max-w-[1180px] px-4 pt-10 sm:px-6" aria-busy="true"><Skeleton className="h-5 w-64"/><Skeleton className="mt-3 h-12 w-[min(560px,90%)]"/><div className="mt-8 grid gap-4 md:grid-cols-3">{[0, 1, 2].map(i => <Skeleton key={i} className="h-96 rounded-3xl"/>)}</div></main>;
}
