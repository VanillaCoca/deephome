"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { RiArrowLeftLine, RiArrowRightUpLine, RiHeart3Fill, RiHeart3Line, RiQuestionLine } from "@remixicon/react";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { Slider } from "@/components/base/slider/slider";
import { Plan } from "@/components/plan/Plan";
import { decide, knowledge, money, startBrief } from "@/src/engine";
import type { Home, Near, Ranked } from "@/src/engine/types";
import { direction, litSides, sunAt } from "@/src/sun";
import { cx } from "@/utils/cx";
import { Limits } from "./Eligible";
import type { Keeping } from "./Stage";
import { Credits } from "./Stage";
import { usePlans, useSearch } from "./store";
import { againstOf, day, factsOf, plural } from "./words";

const seasons = [["winter", "21 Dec", 11, 21], ["spring", "21 Mar", 2, 21], ["summer", "21 Jun", 5, 21]] as const;
/** The moment when a clock in that place shows these minutes after midnight. */
function clock(month: number, date: number, minutes: number, timeZone: string) {
  const guess = Date.UTC(2026, month, date, 0, minutes), parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(guess).map(p => [p.type, Number(p.value)]));
  return new Date(guess - (Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) - guess));
}
const Section = ({ title, children, className }: { title: string; children: ReactNode; className?: string }) => <section className={className}><h2 className="text-title-3-medium text-text-primary">{title}</h2><div className="mt-3">{children}</div></section>;
const around: [key: "transit" | "grocery" | "park" | "water" | "school" | "gym", label: string][] = [["transit", "Transit"], ["grocery", "Groceries"], ["park", "Park"], ["water", "Water"], ["school", "School"], ["gym", "Gym"]];

/** One home over the stage. The large plan is alive: the hour and the season move real shadows between real buildings. */
export function HomeView({ home, keep }: { home: Home; keep: Keeping }) {
  const { decision, version, place, openHome } = useSearch(), market = place!.market, plans = usePlans(market.id), plan = home.plan ? plans?.[home.plan] : undefined;
  const [season, setSeason] = useState<typeof seasons[number][0]>("spring"), [minutes, setMinutes] = useState(10 * 60), shell = useRef<HTMLDivElement>(null);
  const ranked: Ranked | undefined = useMemo(() => decision?.ranked.find(r => r.id === home.id) ?? decision?.nearly.find(r => r.id === home.id) ?? decide({ ...startBrief(market), tenure: home.tenure, belongsTo: home.access.only }, [home], market).ranked[0], [decision, home, market]);
  const best = decision?.picks[0] && decision.picks[0].id !== home.id ? { home: place!.byId.get(decision.picks[0].id)!, ranked: decision.ranked.find(r => r.id === decision.picks[0].id)! } : undefined;
  const [, , month, date] = seasons.find(s => s[0] === season)!, when = useMemo(() => clock(month, date, minutes, market.timeZone), [month, date, minutes, market]);
  const sun = useMemo(() => plan ? sunAt(plan.at, when) : undefined, [plan, when]), lit = useMemo(() => plan && sun ? litSides(plan, home.floor ?? 1, sun).map(s => direction(s.azimuth)) : [], [plan, sun, home]);
  const on = keep.favorites.has(home.id), total = ranked?.cost.total ?? home.price, note = total ? againstOf(ranked?.against, total, market) : undefined;
  useEffect(() => { const back = document.activeElement as HTMLElement | null, page = document.documentElement; shell.current?.focus(); page.style.overflow = "hidden"; const close = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented && !(e.target as HTMLElement).closest("textarea")) openHome(null); }; addEventListener("keydown", close); return () => { page.style.overflow = ""; removeEventListener("keydown", close); back?.focus(); }; }, [openHome]);
  const time = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`, sides = home.place.sun?.sides ?? [], most = Math.max(1, ...sides.map(s => s.june));
  const unknown = ranked?.reasons.filter(r => r.ask) ?? [];

  return <motion.div ref={shell} tabIndex={-1} role="dialog" aria-modal="true" aria-label={home.title} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .24, ease: [.22, 1, .36, 1] }} className="fixed inset-0 z-60 overflow-y-auto overscroll-contain bg-background-full outline-none">
    <div className="sticky top-0 z-10 bg-background-full/95 backdrop-blur-xl"><div className="mx-auto flex h-16 max-w-[1180px] items-center gap-2 px-4 sm:px-6">
      <Button variant="ghost" leadingIcon={RiArrowLeftLine} className="rounded-full bg-transparent text-text-primary" onClick={() => openHome(null)}>{version ? `Back to ${plural(decision!.ranked.length, "home")}` : "All homes"}</Button>
      <Button variant="secondary" leadingIcon={on ? RiHeart3Fill : RiHeart3Line} aria-pressed={on} disabled={!keep.ready} className="ms-auto rounded-full" onClick={() => keep.toggle(home.id)}>{on ? "Saved" : "Save"}</Button>
      <ButtonLink href={home.url} target="_blank" rel="noreferrer" trailingIcon={RiArrowRightUpLine} className="hidden rounded-full sm:inline-flex">See it at the publisher</ButtonLink>
    </div></div>

    <div className="mx-auto max-w-[1180px] px-4 pt-4 pb-48 sm:px-6">
      <div className={cx("grid gap-8", home.plan && "lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]")}>
        {home.plan && <div>
          <div className="relative aspect-square overflow-hidden rounded-3xl border border-border-button-default sm:aspect-[5/4]">{plan && <Plan plan={plan} sun={sun} floor={home.floor ?? 1} view={190} label={`${home.title} and the buildings around it at ${time}`}/>}
            <span aria-hidden className="absolute end-4 top-4 grid justify-items-center text-caption-2-medium text-text-secondary"><span className="mb-0.5 h-3 w-px bg-text-secondary"/>N</span></div>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            <SegmentedControl aria-label="Season" selectedKeys={[season]} onSelectionChange={keys => { const next = [...keys][0]; if (next) setSeason(next as typeof season); }}>{seasons.map(([id, label]) => <SegmentedControlItem key={id} id={id}>{label}</SegmentedControlItem>)}</SegmentedControl>
            <Slider aria-label="Time of day" thumbLabel="Time of day" minValue={4 * 60} maxValue={22 * 60} step={10} value={minutes} onChange={setMinutes} formatValue={v => `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`} className="min-w-48 flex-1"/>
          </div>
          <p role="status" className="mt-2 text-body-regular text-text-secondary"><span className="text-text-primary tabular-nums">{time}</span> {sun && sun.altitude > 0 ? lit.length ? `Sun on the ${lit.join(" and ")} side${home.floor != null ? `, seen from floor ${Math.max(0, home.floor)}` : ""}.` : "The buildings around it take the sun now." : "The sun is down."}</p>
        </div>}

        <div className="flex flex-col gap-8">
          <header>
            <p className="text-body-regular text-text-secondary">{[home.area, home.city !== home.area && home.city].filter(Boolean).join(", ")}</p>
            <h1 className="mt-1 text-[clamp(1.75rem,3.4vw,2.5rem)] leading-[1.1] font-medium tracking-[-.03em] text-balance text-text-primary">{home.title}</h1>
            <p className="mt-2 text-body-regular text-text-secondary">{factsOf(home, market).join(", ")}</p>
            <p className="mt-5 text-title-1-medium tracking-tight text-text-primary">{total != null ? money(total, market) : "Price not stated"}{total != null && <span className="text-body-regular tracking-normal text-text-secondary"> a month</span>}</p>
            {note && <p className="mt-0.5 text-body-regular text-text-secondary">{note}</p>}
          </header>
          {ranked && ranked.cost.parts.length > 1 && <Section title="What it costs each month"><dl className="grid gap-2">{ranked.cost.parts.map(part => <div key={part.label} className="flex justify-between gap-4 text-body-regular"><dt className="text-text-secondary">{part.label}{part.estimate && <span className="text-text-tertiary"> (estimate)</span>}</dt><dd className="text-text-primary tabular-nums">{money(part.amount, market)}</dd></div>)}</dl></Section>}
          <Section title="How you get it"><p className="text-body-regular text-pretty text-text-secondary">{accessOf(home)}{home.access.applyBy ? ` Apply by ${day(home.access.applyBy, market)}.` : ""}</p><Limits home={home}/><ButtonLink href={home.url} target="_blank" rel="noreferrer" trailingIcon={RiArrowRightUpLine} className="mt-4 rounded-full sm:hidden">See it at the publisher</ButtonLink></Section>
          {unknown.length > 0 && <Section title="Ask before you decide"><ul className="grid gap-3">{unknown.map(r => <li key={r.aim} className="flex gap-3 text-body-regular text-pretty text-text-primary"><RiQuestionLine aria-hidden className="mt-0.5 size-4 shrink-0 text-foreground-icon-tertiary"/>{r.ask}</li>)}</ul></Section>}
        </div>
      </div>

      <div className="mt-14 grid gap-x-16 gap-y-12 lg:grid-cols-2">
        {ranked && ranked.reasons.length > 0 && <Section title={`How it serves you: ${ranked.fit} of 100`}><ul className="grid gap-4">{ranked.reasons.map(r => <li key={r.aim}><div className="flex items-baseline justify-between gap-4 text-body-medium text-text-primary"><span>{knowledge[r.aim].name.en}</span><span className="text-caption-1-regular text-text-tertiary">{r.basis === "published" ? "Stated by the publisher" : r.basis === "computed" ? "Calculated from maps" : "Not known"}</span></div>
          <div aria-hidden className="mt-1.5 h-1 overflow-hidden rounded-full bg-background-tertiary-default"><div className="h-full rounded-full bg-text-primary" style={{ width: `${r.basis === "unknown" ? 0 : Math.round(r.score * 100)}%` }}/></div><p className="mt-1.5 text-body-regular text-text-secondary">{r.fact}</p></li>)}</ul></Section>}

        {sides.length > 0 && <Section title="Hours of sun, side by side"><table className="w-full text-body-regular"><thead><tr className="text-caption-1-regular text-text-tertiary"><th scope="col" className="pb-2 text-start font-normal">Facing</th>{["21 Dec", "21 Mar", "21 Jun"].map(t => <th key={t} scope="col" className="pb-2 text-end font-normal">{t}</th>)}</tr></thead>
          <tbody>{sides.map(s => <tr key={s.azimuth} className="border-t border-separator-border"><th scope="row" className="py-2 text-start font-normal text-text-primary first-letter:uppercase">{direction(s.azimuth)}</th>{[s.december, s.march, s.june].map((h, i) => <td key={i} className="py-2 text-end text-text-primary tabular-nums"><span aria-hidden className="me-2 inline-block h-1 rounded-full bg-text-primary align-middle" style={{ width: `${Math.max(1, h / most * 36)}px`, opacity: h ? 1 : .2 }}/>{h.toFixed(1)}</td>)}</tr>)}</tbody></table>
          <p className="mt-3 text-caption-1-regular text-pretty text-text-tertiary">On a clear day, at {home.floor == null ? "a middle floor" : home.floor <= 0 ? "street level" : `floor ${home.floor}`}. {home.place.sun!.assumed ? "Some heights around it are assumed. " : ""}The publisher does not say which side the home faces.</p></Section>}

        {around.some(([key]) => home.place[key]) && <Section title="Around it"><dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">{around.map(([key, label]) => { const near = home.place[key] as Near | undefined; return near && <div key={key}><dt className="text-caption-1-regular text-text-tertiary">{label}</dt><dd className="text-body-regular text-text-primary">{near.name}</dd><dd className="text-caption-1-regular text-text-secondary tabular-nums">{near.metres.toLocaleString("en")} m{key === "transit" && home.place.transit!.toCentre ? `, about ${home.place.transit!.toCentre} min to ${market.centre.name}` : ""}</dd></div>; })}</dl></Section>}

        {best && ranked && <Section title="Against your best one"><table className="w-full text-body-regular"><thead><tr className="text-caption-1-regular text-text-tertiary"><th/><th scope="col" className="max-w-32 pb-2 text-end font-normal">This one</th><th scope="col" className="max-w-40 truncate pb-2 ps-4 text-end font-normal"><button type="button" className="cursor-pointer underline underline-offset-2 hover:text-text-primary" onClick={() => openHome(best.home.id)}>{best.home.title}</button></th></tr></thead>
          <tbody>{[["Each month", money(ranked.cost.total, market), money(best.ranked.cost.total, market)], ["Fit", ranked.fit, best.ranked.fit], ["Size", factsOf(home, market)[0], factsOf(best.home, market)[0]], ...(home.place.transit && best.home.place.transit ? [[`To ${market.centre.name}`, `${home.place.transit.toCentre} min`, `${best.home.place.transit.toCentre} min`]] : [])].map(([label, a, b]) => <tr key={label as string} className="border-t border-separator-border"><th scope="row" className="py-2 text-start font-normal text-text-secondary">{label}</th><td className="py-2 text-end text-text-primary tabular-nums">{a}</td><td className="py-2 ps-4 text-end text-text-secondary tabular-nums">{b}</td></tr>)}</tbody></table></Section>}

      </div>
      <Credits/>
    </div>
  </motion.div>;
}
function accessOf({ access }: Home) {
  const who = access.only.map(g => ({ students: "students", youth: "young adults", seniors: "seniors", income: "people under an income limit", shortTerm: "short stays" })[g]).join(" and "), years = access.queueYears;
  return [who && `Only for ${who}.`, { open: "First come, first served.", lottery: "Given out by lottery.", application: "By application to the publisher.", queue: access.quick ? "Through the public queue, and this one asks for little or no waiting time." : "Through the public queue." }[access.kind],
    years && access.kind === "queue" && `Similar homes went to people who had waited ${years[0] === years[1] ? years[0] : `${years[0]} to ${years[1]}`} years.`].filter(Boolean).join(" ");
}
