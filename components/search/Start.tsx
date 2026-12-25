"use client";
import { useMemo, useRef, useState } from "react";
import { useText } from "@/components/preferences/Language";
import { commonTo, marketName } from "@/src/engine";
import { examples } from "@/src/engine/examples";
import { Plan } from "@/components/plan/Plan";
import { AgentThinking } from "@/components/application/agent-thinking/agent-thinking";
import { cx } from "@/utils/cx";
import { Field } from "./Field";
import { limited } from "./Eligible";
import { countryOf } from "@/src/i18n";
import { failedLabel, firstKind, isClosed, kindsOf, openIn } from "@/components/pages/facts";
import { hasPhoto, NoPicture, Photo } from "./Photo";
import { RentOrBuy } from "./RentOrBuy";
import { PlacePicker } from "./PlacePicker";
import { usePlans, useSearch, useTalk } from "./store";

export function Start() {
  const { market, markets, setMarket, place, failed, wish, setWish } = useSearch(), { say, phase, doing, origin, arrived } = useTalk(), t = useText(), box = useRef<HTMLDivElement>(null), name = marketName(market, t.lang), plans = usePlans(market.id);
  const [text, setText] = useState(arrived);
  const kinds = useMemo(() => kindsOf(place?.homes ?? []), [place]), kind = firstKind(place?.homes ?? [], wish);
  const forAll = useMemo(() => { const common = commonTo(place?.homes ?? [], kind); return (place?.homes ?? []).filter(h => h.tenure === kind && h.access.only.every(group => common.includes(group))); }, [place, kind]);
  const middle = useMemo(() => { const prices = forAll.filter(h => h.price).map(h => h.price!).sort((a, b) => a - b); return prices[prices.length >> 1]; }, [forAll]);
  const wishes = useMemo(() => examples(t, t.lang, market, place?.homes, middle, place && limited(place.homes), undefined, kind), [t, market, place, middle, kind]);
  // A few real streets from today's homes, one for each neighbourhood.
  const streets = useMemo(() => { const seen = new Set<string>(); return plans ? forAll.filter(h => h.plan && plans[h.plan] && h.price && !seen.has(h.area) && plans[h.plan].buildings.length > 14 && seen.add(h.area)).slice(0, 6) : []; }, [plans, forAll]);
  // Sample homes have photographs instead, also one for each neighbourhood.
  const photos = useMemo(() => { const seen = new Set<string>(); return market.sample ? forAll.filter(h => hasPhoto(h) && !seen.has(h.area) && seen.add(h.area)).slice(0, 6) : []; }, [market, forAll]);
  // The capsule grows out of the place where the field stood.
  const send = (words: string) => { origin.current = box.current?.getBoundingClientRect() ?? null; void say(words); };
  return <main id="main" className="flex min-h-[calc(100dvh-64px)] flex-col">
    <section className="mx-auto flex w-full max-w-[720px] flex-1 flex-col justify-center px-4 py-10 sm:px-6" aria-labelledby="title">
      <h1 id="title" className="text-center text-[clamp(2.25rem,6.4vw,3.5rem)] leading-[1.06] font-medium tracking-[-.04em] text-balance text-text-primary">{t.start.title}</h1>
      <p className="mx-auto mt-4 max-w-[46ch] text-center text-headline-regular text-balance text-text-secondary">{t.start.lead}</p>
      <div ref={box} className="mt-8 rounded-[28px] border border-border-button-default bg-background-primary-default shadow-dropdown focus-within:border-border-button-active">
        <Field large autoFocus label={t.start.field} placeholder={(market.sample ? t.sample : t.start).placeholder} value={text} onChange={setText} onSubmit={() => send(text)} market={market} markets={markets} busy={phase === "reading"}
          start={<div className="flex min-w-0 flex-wrap items-center gap-2"><PlacePicker market={market} markets={markets} onPick={setMarket}/>{kinds.length > 1 && <RentOrBuy value={kind} onChange={setWish}/>}</div>}/>
      </div>
      {phase === "reading" ? <div className="mt-4 flex h-9 items-center justify-center"><AgentThinking label={doing || t.capsule.reading} showTimer={false}/></div>
      : <ul aria-label={t.start.examples} inert={!place} className={cx("mt-4 flex flex-wrap justify-center gap-x-1 gap-y-0 transition-opacity duration-150", !place && "opacity-0")}>{wishes.map(example => <li key={example}><button type="button" onClick={() => { setText(example); send(example); }} className="cursor-pointer rounded-full px-3 py-2 text-body-regular text-text-secondary outline-none transition-colors duration-150 hover:bg-background-secondary-default hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring">{example}</button></li>)}</ul>}
      {failed && <p role="alert" className="mt-4 text-center text-body-regular text-text-error-primary">{failedLabel(market, t.lang)}</p>}
    </section>
    <section aria-label={t.start.homesIn(name)} className="mx-auto w-full max-w-[1180px] px-4 pb-6 sm:px-6">
      {(streets.length > 2 || !plans || market.sample && (photos.length > 2 || !place && !failed)) && <div className="grid grid-cols-3 gap-2 overflow-hidden max-sm:[&>*:nth-child(n+4)]:hidden sm:h-44 sm:grid-cols-6" style={{ WebkitMaskImage: "linear-gradient(#000 55%, transparent)", maskImage: "linear-gradient(#000 55%, transparent)" }}>
        {streets.map((home, i) => <div key={home.id} className="condense aspect-square overflow-hidden rounded-2xl border border-separator-border" style={{ animationDelay: `${i * 40}ms` }}><Plan plan={plans![home.plan!]}/></div>)}
        {market.sample && (place ? photos : Array.from({ length: 6 }, () => undefined)).map((home, i) => <div key={home?.id ?? i} className="relative aspect-square overflow-hidden rounded-2xl border border-separator-border bg-background-secondary-default">{home && <Photo home={home}><NoPicture/></Photo>}</div>)}
      </div>}
      <p className={cx("mt-3 text-center", market.sample ? "text-body-medium text-text-primary" : "text-caption-1-regular text-text-tertiary")}>{market.sample ? t.sample.note : t.start.source(place ? place.homes.filter(home => !isClosed(home, market)).length : openIn(market), t.within(name, countryOf(market, t.lang)), market.source.name)}</p>
    </section>
  </main>;
}
