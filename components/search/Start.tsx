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
import { isClosed, openIn } from "@/components/pages/facts";
import { PlacePicker } from "./PlacePicker";
import { usePlans, useSearch, useTalk } from "./store";

export function Start() {
  const { market, markets, setMarket, place, failed } = useSearch(), { say, phase, doing, origin, arrived } = useTalk(), t = useText(), box = useRef<HTMLDivElement>(null), name = marketName(market, t.lang), plans = usePlans(market.id);
  const [text, setText] = useState(arrived);
  const forAll = useMemo(() => { const common = commonTo(place?.homes ?? []); return (place?.homes ?? []).filter(h => h.tenure === "rent" && h.access.only.every(group => common.includes(group))); }, [place]);
  const middle = useMemo(() => { const prices = forAll.filter(h => h.price).map(h => h.price!).sort((a, b) => a - b); return prices[prices.length >> 1]; }, [forAll]);
  const wishes = useMemo(() => examples(t, t.lang, market, place?.homes, middle, place && limited(place.homes)), [t, market, place, middle]);
  // A few real streets from today's homes, one for each neighbourhood.
  const streets = useMemo(() => { const seen = new Set<string>(); return plans ? forAll.filter(h => h.plan && plans[h.plan] && h.price && !seen.has(h.area) && plans[h.plan].buildings.length > 14 && seen.add(h.area)).slice(0, 6) : []; }, [plans, forAll]);
  // The capsule grows out of the place where the field stood.
  const send = (words: string) => { origin.current = box.current?.getBoundingClientRect() ?? null; void say(words); };
  return <main id="main" className="flex min-h-[calc(100dvh-64px)] flex-col">
    <section className="mx-auto flex w-full max-w-[720px] flex-1 flex-col justify-center px-4 py-10 sm:px-6" aria-labelledby="title">
      <h1 id="title" className="text-center text-[clamp(2.25rem,6.4vw,3.5rem)] leading-[1.06] font-medium tracking-[-.04em] text-balance text-text-primary">{t.start.title}</h1>
      <p className="mx-auto mt-4 max-w-[46ch] text-center text-headline-regular text-balance text-text-secondary">{t.start.lead}</p>
      <div ref={box} className="mt-8 rounded-[28px] border border-border-button-default bg-background-primary-default shadow-dropdown focus-within:border-border-button-active">
        <Field large autoFocus label={t.start.field} placeholder={t.start.placeholder} value={text} onChange={setText} onSubmit={() => send(text)} market={market} markets={markets} busy={phase === "reading"}
          start={<PlacePicker market={market} markets={markets} onPick={setMarket}/>}/>
      </div>
      {phase === "reading" ? <div className="mt-4 flex h-9 items-center justify-center"><AgentThinking label={doing || t.capsule.reading} showTimer={false}/></div>
      : <ul aria-label={t.start.examples} inert={!place} className={cx("mt-4 flex flex-wrap justify-center gap-x-1 gap-y-0 transition-opacity duration-150", !place && "opacity-0")}>{wishes.map(example => <li key={example}><button type="button" onClick={() => { setText(example); send(example); }} className="cursor-pointer rounded-full px-3 py-2 text-body-regular text-text-secondary outline-none transition-colors duration-150 hover:bg-background-secondary-default hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring">{example}</button></li>)}</ul>}
      {failed && <p role="alert" className="mt-4 text-center text-body-regular text-text-error-primary">{t.start.failed(name)}</p>}
    </section>
    <section aria-label={t.start.homesIn(name)} className="mx-auto w-full max-w-[1180px] px-4 pb-6 sm:px-6">
      {(streets.length > 2 || !plans) && <div className="grid grid-cols-3 gap-2 overflow-hidden max-sm:[&>*:nth-child(n+4)]:hidden sm:h-44 sm:grid-cols-6" style={{ WebkitMaskImage: "linear-gradient(#000 55%, transparent)", maskImage: "linear-gradient(#000 55%, transparent)" }}>
        {streets.map((home, i) => <div key={home.id} className="condense aspect-square overflow-hidden rounded-2xl border border-separator-border" style={{ animationDelay: `${i * 40}ms` }}><Plan plan={plans![home.plan!]}/></div>)}
      </div>}
      <p className="mt-3 text-center text-caption-1-regular text-text-tertiary">{t.start.source(place ? place.homes.filter(home => !isClosed(home, market)).length : openIn(market), t.within(name, countryOf(market, t.lang)), market.source.name)}</p>
    </section>
  </main>;
}
