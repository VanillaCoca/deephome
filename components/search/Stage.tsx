"use client";
import { memo, useEffect, useMemo, useState, type Ref } from "react";
import { AnimatePresence, motion } from "motion/react";
import { RiAddLine, RiArrowDownSLine, RiHeart3Fill, RiHeart3Line, RiSubtractLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Plan } from "@/components/plan/Plan";
import { Sides } from "@/components/plan/Sides";
import { useText } from "@/components/preferences/Language";
import { againstLabel, dayLabel, homeFacts, marketName, money, regionName } from "@/src/engine";
import { windows } from "@/src/engine/advise";
import type { FilterCost, Home, Market, Pick, Plans, Ranked } from "@/src/engine/types";
import { numbers } from "@/src/i18n";
import type { Messages } from "@/src/messages";
import { rich } from "@/src/messages/rich";
import { direction } from "@/src/sun";
import { checkedLabel, failedLabel, kindsOf, priceLine } from "@/components/pages/facts";
import { cx } from "@/utils/cx";
import { useIsPointed, usePlans, useSearch } from "./store";
import { Eligible } from "./Eligible";
import { hasPhoto, NoPicture, Photo } from "./Photo";
import { RentOrBuy } from "./RentOrBuy";
import { TradeOff } from "./TradeOff";

const spring = { type: "spring", stiffness: 420, damping: 38 } as const;
const PAGE = 24;
const grid = "mt-4 grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-8";
/** A button whose label may need two lines on a phone. */
export const long = "h-auto min-h-9 max-w-full rounded-[18px] whitespace-normal text-start [&>span]:shrink";
export interface Keeping { favorites: Set<string>; ready: boolean; toggle: (id: string) => void }

export const Stage = memo(function Stage({ keep }: { keep: Keeping }) {
  const { decision, place, difference, change, market, markets, moving, left, failed, version } = useSearch(), plans = usePlans(market.id), t = useText(), [more, setMore] = useState(PAGE), [opened, setOpened] = useState<Set<string>>(new Set());
  useEffect(() => { setMore(PAGE); setOpened(new Set()); }, [version?.id]);
  // A new building lists many homes that differ only in their floor. They take one card until somebody wants to see them all.
  const [rest, alike] = useMemo(() => {
    const picked = new Set(decision?.picks.map(p => p.id)), rest = (decision?.ranked ?? []).filter(r => !picked.has(r.id)), groups = new Map<string, Ranked[]>();
    for (const r of rest) { const h = place?.byId.get(r.id), key = h ? [h.at?.join() ?? h.title, h.rooms, Math.round(h.size ?? 0), h.access.only].join("|") : r.id; groups.set(key, [...groups.get(key) ?? [], r]); }
    return [rest, [...groups.values()]];
  }, [decision, place]);
  if (!decision || !place) return <Waiting label={t.stage.loading}/>;
  const { picks, ranked, nearly, swaps, prices, funnel } = decision, fresh = new Set(difference?.arrived);
  /** Of a large sample city only a part is loaded, and the page says how much. */
  const here = funnel[0]?.left ?? 0, all = place.market.sample?.all?.[decision.brief.tenure] ?? 0;
  const cityOf = (id: string) => marketName(markets.find(m => m.id === id)!, t.lang);
  const without = (f: FilterCost) => (f.kind === "scope" ? t.rules.include : t.rules.without)(f.label);
  const best = picks[0] && place.byId.get(picks[0].id), region = regionName(place.market, t.lang);
  return <main id="main" aria-busy={Boolean(moving)} className={cx("mx-auto max-w-[1180px] px-4 pt-6 pb-48 transition-opacity duration-150 sm:px-6 sm:pt-10", moving && "opacity-50")}>
    {failed && <p role="alert" className="mb-4 text-body-regular text-text-error-primary">{failedLabel(markets.find(m => m.id === failed)!, t.lang)}</p>}
    {place.market.sample && <p role="note" className="mb-4 max-w-[76ch] text-body-medium text-pretty text-text-primary">{t.sample.note}</p>}
    {kindsOf(place.homes).length > 1 && <RentOrBuy value={decision.brief.tenure} onChange={tenure => void change([{ do: "tenure", tenure }], t.kind[tenure])} className="mb-4 w-fit"/>}
    <section aria-labelledby="decision">
      <p role="status" className="text-body-regular text-text-secondary">{difference?.line || (all > here ? t.sample.count(decision.brief.tenure, ranked.length, here, all, region) : t.stage.count(ranked.length, funnel[0]?.left ?? place.homes.length, region))}{difference?.line && all > here && <span className="mt-1 block">{t.sample.part(decision.brief.tenure, here, all)}</span>}{left && <span className="mt-1 block">{t.stage.moved(cityOf(left))}</span>}</p>
      <h1 id="decision" className="mt-2 max-w-[24ch] text-[clamp(1.875rem,4.4vw,3rem)] leading-[1.08] font-medium tracking-[-.035em] text-balance text-text-primary">{best ? headline(t, picks, best, decision.brief.budget && money(decision.brief.budget.amount, place.market)) : t.stage.none}</h1>
      <Eligible/>
      {!picks.length && <div className="mt-6 flex flex-wrap gap-2">{decision.closest?.map(c => <Button key={c.label} className={long} onClick={() => change(c.changes, c.label)}>{t.stage.offer(c.label, c.homes)}</Button>)}{[...decision.filters].filter(f => f.rulesOut > 0 && f.drop.length).sort((a, b) => b.rulesOut - a.rulesOut).slice(0, 3).map(f => <Button key={f.id} variant="secondary" className={long} onClick={() => change(f.drop, without(f))}>{t.stage.offer(without(f), f.rulesOut)}</Button>)}</div>}
      {picks.length > 0 && <div className={cx("mt-6 grid gap-4 sm:mt-8", picks.length === 2 && "md:grid-cols-2", picks.length > 2 && "md:grid-cols-3")}>
        <AnimatePresence mode="popLayout" initial={false}>{picks.map(pick => <PickCard key={pick.id} pick={pick} ranked={(ranked.find(r => r.id === pick.id) ?? nearly.find(r => r.id === pick.id))} home={place.byId.get(pick.id)!} plans={plans} keep={keep} across={picks.length} drawn={picks.every(p => { const home = place.byId.get(p.id); return home?.plan || home && hasPhoto(home); })} fresh={fresh.has(pick.id)}/>)}</AnimatePresence>
      </div>}
    </section>

    <SunnySide plans={plans}/>
    {swaps.length > 0 && <section aria-label={t.stage.swap} className={cx("mt-4 grid gap-4", swaps.length > 1 && "md:grid-cols-2")}>{swaps.map(swap => { const { homes, perMonth } = swap.effect; return <div key={swap.id} className="condense flex flex-col rounded-3xl bg-background-secondary-default p-5 sm:p-8">
      <p className="text-title-3-regular text-text-tertiary"><s>{swap.from}</s></p><h2 className="mt-1 text-title-1-medium tracking-tight text-balance text-text-primary">{swap.to}</h2><p className="mt-3 mb-6 max-w-[54ch] text-headline-regular text-pretty text-text-secondary">{swap.why}</p>
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2"><Button className="rounded-full" onClick={() => change(swap.accept, swap.to)}>{t.stage.swapDo}</Button><span className="text-body-regular text-text-secondary tabular-nums">{t.list([homes > 0 && t.stage.moreHomes(homes), perMonth && (perMonth < 0 ? t.stage.less : t.stage.extra)(money(Math.abs(perMonth), place.market))].filter(Boolean) as string[])}</span></div>
    </div>; })}</section>}

    {ranked.length > 4 && decision.brief.tenure === "rent" && <section aria-label={t.chart.label} className="mt-4"><TradeOff/></section>}

    {rest.length > 0 && <section aria-labelledby="rest" className="mt-14">
      <h2 id="rest" className="text-title-2-medium text-text-primary">{t.stage.rest(rest.length)}</h2>
      <ul className={grid}><AnimatePresence mode="popLayout" initial={false}>{alike.slice(0, more).flatMap((group, i) => { const open = opened.has(group[0].id); return (open ? group : group.slice(0, 1)).map((r, j) => <Card key={r.id} ranked={r} home={place.byId.get(r.id)!} plans={plans} keep={keep} fresh={fresh.has(r.id)} delay={j || i}
        alike={j === 0 && group.length > 1 ? { count: group.length - 1, from: Math.min(...group.slice(1).map(r => r.cost.total)), open, toggle: () => setOpened(all => { const next = new Set(all); if (!next.delete(r.id)) next.add(r.id); return next; }) } : undefined}/>); })}</AnimatePresence></ul>
      {alike.length > more && <Button variant="secondary" className="mt-6 rounded-full" onClick={() => setMore(n => n + PAGE)}>{t.stage.showMore(alike.slice(more, more + PAGE).reduce((n, group) => n + group.length, 0))}</Button>}
    </section>}

    {nearly.length > 0 && <section aria-labelledby="nearly" className="mt-14">
      <h2 id="nearly" className="text-title-2-medium text-text-primary">{t.stage.nearly}</h2>
      <p className="mt-1 max-w-[60ch] text-body-regular text-text-secondary">{t.stage.nearlyWhy}</p>
      <ul className={grid}>{nearly.slice(0, 4).map(r => <Card key={r.id} ranked={r} home={place.byId.get(r.id)!} plans={plans} keep={keep} misses={r.misses}/>)}</ul>
    </section>}

    {prices.length > 0 && decision.brief.tenure === "rent" && <section aria-labelledby="prices" className="mt-14">
      <h2 id="prices" className="text-title-2-medium text-text-primary">{t.stage.prices}</h2>
      <p className="mt-1 max-w-[64ch] text-body-regular text-pretty text-text-secondary">{t.stage.pricesWhy(region)}</p>
      <dl className={cx("mt-4 grid overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default sm:grid-cols-2", prices.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3")}>{prices.map(price => <div key={price.what} className="-me-px -mb-px border-e border-b border-separator-border p-5"><dt className="text-body-regular text-text-secondary">{price.what}</dt><dd className="mt-1 text-title-1-medium tracking-tight text-text-primary">{price.perMonth > 0 ? "+" : "−"}{money(Math.abs(price.perMonth), place.market)}</dd><dd className="mt-0.5 text-caption-1-regular text-text-tertiary tabular-nums">{t.stage.range(money(price.low, place.market), money(price.high, place.market))}</dd></div>)}</dl>
    </section>}
    <Credits market={market}/>
  </main>;
});

/** Somebody asked for windows and got sun. This shows why, on the first home where it makes the most difference. */
function SunnySide({ plans }: { plans?: Plans }) {
  const { decision, place } = useSearch(), t = useText(), aim = decision?.brief.aims.find(a => a.id === "light" && a.mode !== "literal" && windows.test(a.said.toLowerCase()));
  if (!aim || !decision || !place || !plans) return null;
  const hours = (h: Home) => h.place.sun?.sides.map(s => s.march) ?? [], split = (h: Home) => Math.max(...hours(h)) >= 4 && Math.min(...hours(h)) < 1;
  const home = decision.ranked.map(r => place.byId.get(r.id)!).find(h => h.plan && plans[h.plan] && split(h)), known = place.homes.filter(h => hours(h).length);
  if (!home) return null;
  return <section aria-label={t.stage.windowsLabel} className="condense mt-4 grid gap-x-12 gap-y-6 rounded-3xl bg-background-secondary-default p-5 sm:p-8 md:grid-cols-[minmax(0,1fr)_280px] md:items-center">
    <div><p className="text-title-3-regular text-text-tertiary"><s>{t.stage.windowsFrom}</s></p><h2 className="mt-1 text-title-1-medium tracking-tight text-text-primary">{t.stage.windowsTo}</h2>
      <p className="mt-3 max-w-[54ch] text-headline-regular text-pretty text-text-secondary">{t.stage.windowsWhy(known.filter(split).length, known.length)}</p></div>
    <Sides home={home} plan={plans[home.plan!]} caption={t.home.sides(home.title)} write={h => h.toLocaleString(numbers[t.lang], { minimumFractionDigits: 1, maximumFractionDigits: 1 })} read={(azimuth, hours) => t.home.hours(direction(azimuth, t.lang), hours)}/>
  </section>;
}
const headline = ({ stage }: Messages, picks: Pick[], best: Home, budget?: string) => picks.length > 1 && budget ? stage.ways(picks.length, budget) : stage.most(best.title, budget);
export function Credits({ market }: { market: Market }) {
  const t = useText(), link = "underline underline-offset-2 hover:text-text-secondary";
  return <p className="mt-16 max-w-[76ch] text-caption-1-regular text-text-tertiary">{rich(market.sample ? t.sample.credits(market.source.name, checkedLabel(market, t.lang), market.living.mortgageRate?.toLocaleString(numbers[t.lang], { style: "percent", maximumFractionDigits: 2 })) : t.stage.credits(market.source.name, checkedLabel(market, t.lang)), { a: inside => <a className={link} href={market.source.url} rel="noreferrer" target="_blank">{inside}</a>, b: inside => <a className={link} href="/sources">{inside}</a> })}</p>;
}

function Fresh({ className }: { className?: string }) { return <span className={cx("shrink-0 rounded-full bg-text-primary px-2 py-0.5 text-caption-2-medium text-background-primary-default", className)}>{useText().stage.isNew}</span>; }
/** A sample home is not kept: the list of saved homes is stored, and nothing of Repliers may be. */
function Keep({ home, keep, className }: { home: Home; keep: Keeping; className?: string }) {
  const on = keep.favorites.has(home.id), t = useText().stage, { place } = useSearch();
  if (place?.market.sample) return null;
  return <Button variant="secondary" size="small" iconOnly leadingIcon={on ? RiHeart3Fill : RiHeart3Line} aria-label={on ? t.unsave(home.title) : t.save(home.title)} aria-pressed={on} disabled={!keep.ready} onClick={() => keep.toggle(home.id)} className={cx("rounded-full", className)}/>;
}
export function PlanOf({ home, plans, view, className }: { home: Home; plans?: Plans; view?: number; className?: string }) {
  const plan = home.plan ? plans?.[home.plan] : undefined;
  if (plan) return <Plan plan={plan} view={view} className={className}/>;
  return home.plan && !plans ? <Skeleton className="size-full rounded-none"/> : null;
}

/** `drawn` is false when one of the cards has no drawing. Then none shows it, so that they stay comparable. */
function PickCard({ ref, pick, ranked, home, plans, keep, across, drawn, fresh }: { ref?: Ref<HTMLElement>; pick: Pick; ranked?: Ranked; home: Home; plans?: Plans; keep: Keeping; across: number; drawn: boolean; fresh?: boolean }) {
  const wide = across === 1, t = useText();
  const { openHome, place, pointer } = useSearch(), market = place!.market, facts = homeFacts(home, market, t.lang), gives = pick.gives.filter(text => !facts.includes(text)).slice(0, 3), total = ranked?.cost.total ?? home.price ?? 0, note = againstLabel(ranked?.against, total, market, t.lang), price = priceLine(home, total, market, t.lang);
  return <motion.article ref={ref} layout transition={spring} initial={{ opacity: 0, scale: .97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: .97, transition: { duration: .15 } }} style={{ borderRadius: 24 }} onPointerEnter={() => pointer.set(home.id)} onPointerLeave={() => pointer.set(null)}
    className={cx("group relative flex flex-col overflow-hidden border border-border-button-default bg-background-primary-default transition-colors duration-150 hover:border-border-button-active", wide && "md:flex-row")}>
    {drawn && <div className={cx("relative overflow-hidden", hasPhoto(home) && "bg-background-secondary-default", across === 2 ? "aspect-[4/3] md:aspect-[2/1]" : "aspect-[4/3]", " border-b border-separator-border", wide && "md:aspect-auto md:min-h-80 md:w-1/2 md:border-e md:border-b-0")}><Photo home={home}>{home.plan ? <PlanOf home={home} plans={plans}/> : <NoPicture/>}</Photo></div>}
    <div className="absolute start-4 top-4 flex gap-1.5"><span className="rounded-full bg-background-primary-default px-3 py-1 text-caption-1-medium text-text-primary shadow-sm">{t.stage.picks[pick.kind]}</span>{fresh && <Fresh/>}</div>
    <Keep home={home} keep={keep} className="absolute end-4 top-4 z-10"/>
    <div className={cx("flex flex-1 flex-col p-5 sm:p-6", !drawn && "pt-16 sm:pt-16", wide && drawn && "md:justify-center md:px-10")}>
      <p className="text-title-1-medium tracking-tight text-text-primary">{price.main}<span className="text-body-regular tracking-normal text-text-secondary">{price.unit}</span></p>
      {price.month && <p className="text-body-regular text-text-secondary tabular-nums">{price.month}</p>}
      <h2 className="mt-2 text-headline-medium text-text-primary"><button type="button" onClick={() => openHome(home.id)} className="cursor-pointer text-start outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:ring-2 focus-visible:after:ring-border-focus-ring">{home.title}</button></h2>
      <p className="text-body-regular text-text-secondary">{t.list([home.area, ...facts])}</p>
      <p className="mt-3 text-body-regular text-pretty text-text-primary">{pick.why}</p>
      <ul className="mt-4 grid gap-1.5 text-body-regular text-text-secondary">
        {gives.map(text => <li key={text} className="flex gap-2"><RiAddLine aria-label={t.stage.gives} className="mt-0.5 size-4 shrink-0 text-foreground-icon-primary"/>{text}</li>)}
        {pick.costs.slice(0, 2).map(text => <li key={text} className="flex gap-2"><RiSubtractLine aria-label={t.stage.costs} className="mt-0.5 size-4 shrink-0 text-foreground-icon-tertiary"/>{text}</li>)}
      </ul>
      <p className={cx("flex flex-wrap justify-between gap-x-4 pt-5 text-caption-1-regular text-text-tertiary tabular-nums", !wide && "mt-auto")}>{home.access.applyBy && <span>{t.stage.applyBy(dayLabel(home.access.applyBy, market, t.lang))}</span>}{note && !gives.includes(note) && !pick.costs.includes(note) && <span>{note}</span>}</p>
    </div>
  </motion.article>;
}

function Card({ ref, ranked, home, plans, keep, fresh, misses, delay = 0, alike }: { ref?: Ref<HTMLLIElement>; ranked: Ranked; home: Home; plans?: Plans; keep: Keeping; fresh?: boolean; misses?: string; delay?: number; alike?: { count: number; from: number; open: boolean; toggle: () => void } }) {
  const { openHome, place, pointer } = useSearch(), pointed = useIsPointed(home.id), market = place!.market, t = useText();
  const facts = homeFacts(home, market, t.lang), told = ranked.reasons.find(r => r.basis !== "unknown" && !facts.includes(r.fact)), note = misses ?? told?.fact, price = priceLine(home, ranked.cost.total, market, t.lang);
  return <motion.li ref={ref} layout="position" transition={spring} initial={{ opacity: 0, scale: .98 }} animate={{ opacity: 1, scale: 1, transition: { ...spring, delay: Math.min(delay, 6) * .04 } }} exit={{ opacity: 0, transition: { duration: .12 } }} onPointerEnter={() => pointer.set(home.id)} onPointerLeave={() => pointer.set(null)}
    className={cx("group relative isolate flex min-w-0 flex-col before:pointer-events-none before:absolute before:-inset-2 before:-z-10 before:rounded-3xl before:transition-colors before:duration-150 hover:before:bg-background-secondary-default", pointed && "before:bg-background-secondary-default")}>
    <div className={cx("relative aspect-square overflow-hidden rounded-2xl border border-separator-border bg-background-secondary-default transition-colors duration-150 group-hover:border-border-button-active", pointed && "border-border-button-active")}>
      <Photo home={home}>{home.plan && (!plans || plans[home.plan]) ? <PlanOf home={home} plans={plans} view={130}/> : <NoPicture/>}</Photo>
      {fresh && <Fresh className="pointer-events-none absolute start-2.5 top-2.5"/>}
      <Keep home={home} keep={keep} className="absolute end-2.5 top-2.5 z-10"/>
    </div>
    <p className="mt-3 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 tabular-nums max-[359px]:flex-col"><span className="text-headline-medium whitespace-nowrap text-text-primary">{price.main}</span><span className="text-caption-1-regular whitespace-nowrap text-text-tertiary">{t.stage.fit(ranked.fit)}</span></p>
    {price.month && <p className="text-caption-1-regular text-text-secondary tabular-nums">{price.month}</p>}
    <h3 className="mt-0.5 text-body-medium text-text-primary"><button type="button" onClick={() => openHome(home.id)} className="block w-full cursor-pointer truncate text-start outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-border-focus-ring focus-visible:after:ring-offset-4 focus-visible:after:ring-offset-background-full">{home.title}</button></h3>
    {home.area && <p className="truncate text-body-regular text-text-secondary">{home.area}</p>}
    {facts.length > 0 && <p className="mt-1 line-clamp-2 break-words text-caption-1-regular text-text-tertiary tabular-nums">{t.list(facts)}</p>}
    {note && <p className={cx("mt-1.5 line-clamp-2 break-words text-caption-1-regular tabular-nums", misses ? "text-text-primary" : "text-text-secondary")}>{note}</p>}
    {alike && <button type="button" aria-expanded={alike.open} onClick={alike.toggle} className="relative z-10 mt-2 inline-flex max-w-full cursor-pointer items-start gap-1 self-start rounded-md text-start text-caption-1-medium text-text-primary tabular-nums outline-none transition-colors duration-150 hover:text-text-secondary focus-visible:ring-2 focus-visible:ring-border-focus-ring"><span className="min-w-0 break-words">{alike.open ? t.stage.fewer : t.stage.alike(alike.count, money(alike.from, market))}</span><RiArrowDownSLine aria-hidden className={cx("size-4 shrink-0 text-foreground-icon-tertiary transition-transform duration-150 motion-reduce:transition-none", alike.open && "rotate-180")}/></button>}
  </motion.li>;
}

function Waiting({ label }: { label: string }) {
  return <main id="main" className="mx-auto max-w-[1180px] px-4 pt-10 sm:px-6" aria-busy="true"><p role="status" className="sr-only">{label}</p><Skeleton className="h-5 w-64"/><Skeleton className="mt-3 h-12 w-[min(560px,90%)]"/><div className="mt-8 grid gap-4 md:grid-cols-3">{[0, 1, 2].map(i => <Skeleton key={i} className="h-96 rounded-3xl"/>)}</div></main>;
}
