"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { RiArrowDownSLine, RiArrowLeftLine, RiArrowRightUpLine, RiArrowUpLine, RiHeart3Fill, RiHeart3Line, RiQuestionLine } from "@remixicon/react";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { Slider } from "@/components/base/slider/slider";
import { Plan } from "@/components/plan/Plan";
import { useText } from "@/components/preferences/Language";
import { accessLabel, againstLabel, dayLabel, decide, givenOut, homeFacts, knowledge, marketName, money, sideName, startBrief } from "@/src/engine";
import type { AimId, Brief, Home, Must, Near, Ranked } from "@/src/engine/types";
import { numbers } from "@/src/i18n";
import { direction, litSides, sunAt } from "@/src/sun";
import { isClosed } from "@/components/pages/facts";
import { streetViewEmbedUrl } from "@/lib/streetview";
import { cx } from "@/utils/cx";
import { Limits } from "./Eligible";
import type { Keeping } from "./Stage";
import { Credits } from "./Stage";
import { usePlans, useSearch } from "./store";

const seasons = [["winter", 11, 21], ["spring", 2, 21], ["summer", 5, 21]] as const;
/** The moment when a clock in that place shows these minutes after midnight. */
function clock(month: number, date: number, minutes: number, timeZone: string) {
  const guess = Date.UTC(2026, month, date, 0, minutes), parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(guess).map(p => [p.type, Number(p.value)]));
  return new Date(guess - (Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) - guess));
}
const Section = ({ title, children, className }: { title: string; children: ReactNode; className?: string }) => <section className={className}><h2 className="text-title-3-medium text-text-primary">{title}</h2><div className="mt-3">{children}</div></section>;
const around = ["transit", "grocery", "park", "water", "school", "gym"] as const;
/** What each wish is about on the page of one home. */
const about: Partial<Record<AimId, readonly (typeof around)[number][]>> = { commute: ["transit"], daily: ["grocery", "gym"], outdoors: ["park", "water"], family: ["school", "park"], pets: ["park"] };
const of: Partial<Record<Must["key"], AimId>> = { commute: "commute", rooms: "space", size: "space", floor: "view" };
/** What somebody asked for, the most important first. The page of a home is built around it. */
function caresOf(brief?: Brief): AimId[] {
  if (!brief) return [];
  return [...new Set([...brief.aims.filter(a => a.said && a.weight > 0).sort((a, b) => b.weight - a.weight).map(a => a.id), ...brief.musts.flatMap(m => of[m.key] ?? (m.key === "feature" && m.feature === "balcony" ? ["outdoors" as const] : []))])];
}

/**
 * One home over the stage, arranged around what somebody asked for. Sunlight has its controls and its table only for people
 * who care about light. For everybody else it waits with the rest under "more information".
 */
export function HomeView({ home, keep }: { home: Home; keep: Keeping }) {
  const { decision, version, place, homePlace, openHome, opener } = useSearch(), here = homePlace ?? place!, sameMarket = here.market.id === place?.market.id, text = useText(), t = text.home, { lang } = text, market = here.market, plans = usePlans(market.id), plan = home.plan ? plans?.[home.plan] : undefined;
  const [season, setSeason] = useState<typeof seasons[number][0]>("spring"), [minutes, setMinutes] = useState(10 * 60), shell = useRef<HTMLDivElement>(null);
  const ranked: Ranked | undefined = useMemo(() => (sameMarket ? decision?.ranked.find(r => r.id === home.id) ?? decision?.nearly.find(r => r.id === home.id) : undefined) ?? decide({ ...startBrief(market), tenure: home.tenure, belongsTo: home.access.only }, [home], market, undefined, lang).ranked[0], [sameMarket, decision, home, market, lang]);
  const best = sameMarket && decision?.picks[0] && decision.picks[0].id !== home.id ? { home: place!.byId.get(decision.picks[0].id)!, ranked: decision.ranked.find(r => r.id === decision.picks[0].id)! } : undefined;
  const [, month, date] = seasons.find(s => s[0] === season)!, when = useMemo(() => clock(month, date, minutes, market.timeZone), [month, date, minutes, market]);
  const sun = useMemo(() => plan ? sunAt(plan.at, when) : undefined, [plan, when]), lit = useMemo(() => plan && sun ? litSides(plan, home.floor ?? 1, sun).map(s => s.azimuth) : [], [plan, sun, home]);
  const on = keep.favorites.has(home.id), total = ranked?.cost.total ?? home.price, note = total ? againstLabel(ranked?.against, total, market, lang) : undefined;
  useEffect(() => { const page = document.documentElement; shell.current?.focus(); page.style.overflow = "hidden"; const close = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented && !(e.target as HTMLElement).closest("textarea")) openHome(null); }; addEventListener("keydown", close); return () => { page.style.overflow = ""; removeEventListener("keydown", close); opener.current?.focus(); }; }, [openHome, opener]);
  const time = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`, sides = home.place.sun?.sides ?? [], most = Math.max(1, ...sides.map(s => s.june));
  /** "Closed 24 December", once nobody can apply any more. */
  const closed = isClosed(home, market) ? givenOut(home, market, lang).at(-1) : undefined;
  const unknown = ranked?.reasons.filter(r => r.ask) ?? [];
  const cares = useMemo(() => caresOf(version?.brief), [version]), sunny = cares.includes("light"), wanted = new Set(cares.flatMap(id => about[id] ?? []));
  const streetUrl = streetViewEmbedUrl(home);
  const mediaModes = ([home.photo?.url && "photo", streetUrl && "street", home.plan && "plan"].filter(Boolean)) as ("photo" | "street" | "plan")[];
  const [media, setMedia] = useState<"photo" | "street" | "plan">(() => sunny && home.plan ? "plan" : home.photo?.url ? "photo" : streetUrl ? "street" : "plan");
  const activeMedia = mediaModes.includes(media) ? media : mediaModes[0];
  /** The facts that answer what they asked, in their order. Light has the plan and its controls for that. */
  const answers = cares.filter(id => !(id === "light" && plan)).flatMap(id => ranked?.reasons.filter(r => r.aim === id && r.basis !== "unknown") ?? []).slice(0, 3);
  const places = around.filter(key => home.place[key]).sort((a, b) => Number(wanted.has(b)) - Number(wanted.has(a))), nearby = places.length > 0 && <Section title={t.around}><dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">{places.map(key => { const near = home.place[key] as Near; return <div key={key}><dt className="text-caption-1-regular text-text-tertiary">{t.near[key]}</dt><dd className="text-body-regular text-text-primary">{near.name}</dd><dd className="text-caption-1-regular text-text-secondary tabular-nums">{text.list([`${near.metres.toLocaleString(numbers[lang])} m`, ...(key === "transit" && home.place.transit!.toCentre ? [t.toCentre(home.place.transit!.toCentre, market.centre.name)] : [])])}</dd></div>; })}</dl></Section>;
  const hoursOfSun = sides.length > 0 && <Section title={t.sun}><table className="w-full text-body-regular"><thead><tr className="text-caption-1-regular text-text-tertiary"><th scope="col" className="pb-2 text-start font-normal">{t.facing}</th>{t.days.map(day => <th key={day} scope="col" className="pb-2 text-end font-normal">{day}</th>)}</tr></thead>
    <tbody>{sides.map(s => <tr key={s.azimuth} className="border-t border-separator-border"><th scope="row" className="py-2 text-start font-normal text-text-primary first-letter:uppercase">{direction(s.azimuth, lang)}</th>{[s.december, s.march, s.june].map((h, i) => <td key={i} className="py-2 text-end text-text-primary tabular-nums"><span aria-hidden className="me-2 inline-block h-1 rounded-full bg-text-primary align-middle" style={{ width: `${Math.max(1, h / most * 36)}px`, opacity: h ? 1 : .2 }}/>{h.toLocaleString(numbers[lang], { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</td>)}</tr>)}</tbody></table>
    <p className="mt-3 text-caption-1-regular text-pretty text-text-tertiary">{t.sunNote(home.floor ?? undefined, home.place.sun!.assumed)}</p></Section>;
  const rest = [!sunny && hoursOfSun, !wanted.size && nearby].filter(Boolean);

  return <motion.div ref={shell} tabIndex={-1} role="dialog" data-home="" aria-label={home.title} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .24, ease: [.22, 1, .36, 1] }} className="fixed inset-0 z-60 overflow-y-auto overscroll-contain bg-background-full outline-none">
    <div className="sticky top-0 z-10 bg-background-full"><div className="mx-auto flex h-16 max-w-[1180px] items-center gap-2 px-4 sm:px-6">
      <Button variant="ghost" leadingIcon={RiArrowLeftLine} className="rounded-full bg-transparent text-text-primary" onClick={() => openHome(null)}>{version ? t.back(decision!.ranked.length) : t.all}</Button>
      <Button variant="secondary" leadingIcon={on ? RiHeart3Fill : RiHeart3Line} aria-pressed={on} disabled={!keep.ready} className="ms-auto rounded-full" onClick={() => keep.toggle(home.id)}>{on ? t.saved : t.save}</Button>
      <ButtonLink href={home.url} target="_blank" rel="noreferrer" trailingIcon={RiArrowRightUpLine} className="hidden rounded-full sm:inline-flex">{t.publisher}</ButtonLink>
    </div></div>

    <div className="mx-auto max-w-[1180px] px-4 pt-4 pb-48 sm:px-6">
      <div className={cx("grid gap-8", mediaModes.length > 0 && "lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]")}>
        {mediaModes.length > 0 && <div>
          {mediaModes.length > 1 && <div className="mb-3"><SegmentedControl aria-label={t.viewMode} selectedKeys={[activeMedia]} onSelectionChange={keys => { const next = [...keys][0]; if (next) setMedia(next as typeof media); }}>{mediaModes.map(mode => <SegmentedControlItem key={mode} id={mode}>{mode === "photo" ? t.viewPhoto : mode === "street" ? t.viewStreet : t.viewPlan}</SegmentedControlItem>)}</SegmentedControl></div>}
          <div className="relative aspect-square overflow-hidden rounded-3xl border border-border-button-default bg-background-secondary-default sm:aspect-[5/4]">
            {activeMedia === "street" && streetUrl ? <iframe src={streetUrl} title={t.viewStreet} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen className="block size-full min-h-[240px] border-0"/>
              : activeMedia === "photo" && home.photo ? <img src={home.photo.url} alt={home.title} className="block size-full object-cover"/>
              : <>{plan && (sunny ? <Plan plan={plan} sun={sun} floor={home.floor ?? 1} view={190} label={t.plan(home.title, time)}/> : <Plan plan={plan} view={190} label={t.map(home.title)}/>)}
                <span aria-hidden className="absolute end-4 top-4 flex h-7 items-center gap-1 rounded-full bg-background-primary-default ps-2 pe-2.5 text-caption-1-medium text-text-primary shadow-sm"><RiArrowUpLine className="size-3.5"/>N</span></>}
          </div>
          {activeMedia === "street" && <p className="mt-2 text-caption-1-regular text-text-tertiary">{t.streetNotice(home.streetView?.date)}</p>}
          {activeMedia === "photo" && home.photo && <p className="mt-2 text-caption-1-regular text-text-tertiary">
            {home.photo.kind === "street" && <>{t.streetPhotoNotice}{home.photo.date ? ` (${home.photo.date}) ` : " "}</>}
            {home.photo.credit && (home.photo.creditUrl ? <a href={home.photo.creditUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-text-secondary">{t.photoSource(home.photo.credit)}</a> : t.photoSource(home.photo.credit))}
            {home.photo.license && <> · {home.photo.licenseUrl ? <a href={home.photo.licenseUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-text-secondary">{home.photo.license}</a> : home.photo.license}</>}
          </p>}
          {activeMedia === "plan" && sunny && <><div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            <SegmentedControl aria-label={t.season} selectedKeys={[season]} onSelectionChange={keys => { const next = [...keys][0]; if (next) setSeason(next as typeof season); }}>{seasons.map(([id], i) => <SegmentedControlItem key={id} id={id}>{t.days[i]}</SegmentedControlItem>)}</SegmentedControl>
            <Slider aria-label={t.time} thumbLabel={t.time} minValue={4 * 60} maxValue={22 * 60} step={10} value={minutes} onChange={setMinutes} formatValue={v => `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`} className="min-w-48 flex-1"/>
          </div>
          <p role="status" className="mt-2 text-body-regular text-text-secondary"><span className="text-text-primary tabular-nums">{time}</span> {sun && sun.altitude > 0 ? lit.length ? t.lit(sideName(lit, lang), home.floor == null ? undefined : Math.max(0, home.floor)) : t.blocked : t.down}</p></>}
          {answers.length > 0 && <dl className="mt-5 grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(160px,1fr))]">{answers.map(r => <div key={r.aim}><dt className="text-caption-1-regular text-text-tertiary">{knowledge[r.aim].name[lang]}</dt><dd className="mt-0.5 text-headline-medium text-pretty text-text-primary first-letter:uppercase">{r.fact}</dd></div>)}</dl>}
        </div>}

        <div className="flex flex-col gap-8">
          <header>
            <p className="text-body-regular text-text-secondary">{text.list([home.area, home.city !== home.area && home.city].filter(Boolean) as string[])}</p>
            <h1 className="mt-1 text-[clamp(1.75rem,3.4vw,2.5rem)] leading-[1.1] font-medium tracking-[-.03em] text-balance text-text-primary">{home.title}</h1>
            <p className="mt-2 text-body-regular text-text-secondary">{text.list(homeFacts(home, market, lang))}</p>
            <p className="mt-5 text-title-1-medium tracking-tight text-text-primary">{total != null ? money(total, market) : t.unpriced}{total != null && <span className="text-body-regular tracking-normal text-text-secondary">{text.stage.perMonth}</span>}</p>
            {closed && <p className="mt-4 rounded-2xl bg-background-secondary-default px-4 py-3 text-body-medium text-text-primary">{closed}</p>}
            {note && <p className="mt-0.5 text-body-regular text-text-secondary">{note}</p>}
          </header>
          {ranked && ranked.cost.parts.length > 1 && <Section title={t.cost}><dl className="grid gap-2">{ranked.cost.parts.map(part => <div key={part.label} className="flex justify-between gap-4 text-body-regular"><dt className="text-text-secondary">{part.label}{part.estimate && <span className="text-text-tertiary">{lang.startsWith("zh") ? "" : " "}{t.estimate}</span>}</dt><dd className="text-text-primary tabular-nums">{money(part.amount, market)}</dd></div>)}</dl></Section>}
          <Section title={t.access}><p className="text-body-regular text-pretty text-text-secondary">{accessLabel(home, lang)}{closed ? <span className="block text-text-primary">{closed}</span> : home.access.applyBy && <span className="block text-text-primary">{text.stage.applyBy(dayLabel(home.access.applyBy, market, lang))}</span>}</p><Limits home={home}/><ButtonLink href={home.url} target="_blank" rel="noreferrer" trailingIcon={RiArrowRightUpLine} className="mt-4 rounded-full sm:hidden">{t.publisher}</ButtonLink></Section>
          {unknown.length > 0 && <Section title={t.ask}><ul className="grid gap-3">{unknown.map(r => <li key={r.aim} className="flex gap-3 text-body-regular text-pretty text-text-primary"><RiQuestionLine aria-hidden className="mt-0.5 size-4 shrink-0 text-foreground-icon-tertiary"/>{r.ask}</li>)}</ul></Section>}
        </div>
      </div>

      <div className="mt-14 grid gap-x-16 gap-y-12 lg:grid-cols-2">
        {ranked && ranked.reasons.length > 0 && <Section title={t.serves(ranked.fit)}><ul className="grid gap-4">{ranked.reasons.map(r => <li key={r.aim}><div className="flex items-baseline justify-between gap-4 text-body-medium text-text-primary"><span>{knowledge[r.aim].name[lang]}</span><span className="text-caption-1-regular text-text-tertiary">{t.basis[r.basis]}</span></div>
          <div aria-hidden className="mt-1.5 h-1 overflow-hidden rounded-full bg-background-tertiary-default"><div className="h-full rounded-full bg-text-primary" style={{ width: `${r.basis === "unknown" ? 0 : Math.round(r.score * 100)}%` }}/></div><p className="mt-1.5 text-body-regular text-text-secondary">{r.fact}</p></li>)}</ul></Section>}

        {sunny && hoursOfSun}
        {wanted.size > 0 && nearby}

        {best && ranked && <Section title={t.against}><table className="w-full text-body-regular"><thead><tr className="text-caption-1-regular text-text-tertiary"><th/><th scope="col" className="max-w-32 pb-2 text-end font-normal">{t.thisOne}</th><th scope="col" className="max-w-40 truncate pb-2 ps-4 text-end font-normal"><button type="button" className="cursor-pointer underline underline-offset-2 hover:text-text-primary" onClick={() => openHome(best.home.id)}>{best.home.title}</button></th></tr></thead>
          <tbody>{[[t.monthly, money(ranked.cost.total, market), money(best.ranked.cost.total, market)], [t.fit, ranked.fit, best.ranked.fit], [t.size, homeFacts(home, market, lang)[0], homeFacts(best.home, market, lang)[0]], ...(home.place.transit && best.home.place.transit ? [[t.to(market.centre.name), t.minutes(home.place.transit.toCentre), t.minutes(best.home.place.transit.toCentre)]] : [])].map(([label, a, b]) => <tr key={label as string} className="border-t border-separator-border"><th scope="row" className="py-2 text-start font-normal text-text-secondary">{label}</th><td className="py-2 text-end text-text-primary tabular-nums">{a}</td><td className="py-2 ps-4 text-end text-text-secondary tabular-nums">{b}</td></tr>)}</tbody></table></Section>}

      </div>
      {rest.length > 0 && <details className="group mt-14 border-t border-separator-border pt-6">
        <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-md text-title-3-medium text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring [&::-webkit-details-marker]:hidden">{t.more}<RiArrowDownSLine aria-hidden className="size-5 text-foreground-icon-tertiary transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"/></summary>
        <div className="mt-6 grid gap-x-16 gap-y-12 lg:grid-cols-2">{!sunny && hoursOfSun}{!wanted.size && nearby}</div>
      </details>}
      <Credits/>
    </div>
  </motion.div>;
}
