"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { commonTo, money } from "@/src/engine";
import type { Market } from "@/src/engine/types";
import { Plan } from "@/components/plan/Plan";
import { Field } from "./Field";
import { limited } from "./Eligible";
import { countryOf, PlacePicker } from "./PlacePicker";
import { plural } from "./words";
import { usePlans, useSearch } from "./store";

/** Things people really ask for, each with a better answer than its literal words. Amounts fit the place. */
function examples(market: Market, middle?: number, limits?: boolean) {
  const round = middle ? 10 ** Math.max(0, String(Math.round(middle)).length - 2) * 5 : 1, budget = middle ? money(Math.ceil(middle / round) * round, market) : "";
  const place = market.places.find(p => p.kind === "campus") ?? market.places.find(p => p.kind === "work");
  return [
    `${market.measures.includes("sun") ? "Big windows" : "Quiet"}${budget && `, under ${budget}`}`,
    limits ? `Two of us, earning ${money(market.country === "US" ? 80_000 : 4_500, market)} a ${market.country === "US" ? "year" : "month"}` : place ? `Quiet, and 30 minutes to ${place.name}` : "Quiet, close to the centre",
    "两个人和一只狗，想要阳台",
  ];
}
export function Start() {
  const { market, markets, setMarket, say, place, failed, phase } = useSearch(), plans = usePlans(market.id);
  const [text, setText] = useState("");
  const forAll = useMemo(() => { const common = commonTo(place?.homes ?? []); return (place?.homes ?? []).filter(h => h.tenure === "rent" && h.access.only.every(group => common.includes(group))); }, [place]);
  const middle = useMemo(() => { const prices = forAll.filter(h => h.price).map(h => h.price!).sort((a, b) => a - b); return prices[prices.length >> 1]; }, [forAll]);
  // A few real streets from today's homes, one for each neighbourhood.
  const streets = useMemo(() => { const seen = new Set<string>(); return plans ? forAll.filter(h => h.plan && plans[h.plan] && h.price && !seen.has(h.area) && plans[h.plan].buildings.length > 14 && seen.add(h.area)).slice(0, 6) : []; }, [plans, forAll]);
  return <main id="main" className="flex min-h-[calc(100dvh-64px)] flex-col">
    <section className="mx-auto flex w-full max-w-[720px] flex-1 flex-col justify-center px-4 py-10 sm:px-6" aria-labelledby="title">
      <h1 id="title" className="text-center text-[clamp(2.25rem,6.4vw,3.5rem)] leading-[1.06] font-medium tracking-[-.04em] text-balance text-text-primary">What should home give you?</h1>
      <p className="mx-auto mt-4 max-w-[46ch] text-center text-headline-regular text-pretty text-text-secondary">Say it your way. DeepHome works out what would really give you that, what it costs, and which homes have it today.</p>
      <motion.div layoutId="capsule" transition={{ type: "spring", stiffness: 420, damping: 38 }} style={{ borderRadius: 28 }} className="mt-8 border border-border-button-default bg-background-primary-default shadow-dropdown focus-within:border-border-button-active">
        <motion.div layout="position"><Field large autoFocus label="Describe the home you want" placeholder="Bright and calm, two of us, up to…" value={text} onChange={setText} onSubmit={() => void say(text)} market={market} markets={markets} busy={phase === "reading"}
          start={<PlacePicker market={market} markets={markets} onPick={setMarket}/>}/></motion.div>
      </motion.div>
      <ul aria-label="Examples" className="mt-4 flex flex-wrap justify-center gap-x-1 gap-y-0">{examples(market, middle, place && limited(place.homes)).map(example => <li key={example}><button type="button" onClick={() => { setText(example); void say(example); }} className="cursor-pointer rounded-full px-3 py-2 text-body-regular text-text-secondary outline-none transition-colors duration-150 hover:bg-background-secondary-default hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring">{example}</button></li>)}</ul>
      {failed && <p role="alert" className="mt-4 text-center text-body-regular text-text-error-primary">The homes in {market.name} could not be loaded. Check your connection and try again.</p>}
    </section>
    <section aria-label={`Homes in ${market.name}`} className="mx-auto w-full max-w-[1180px] px-4 pb-6 sm:px-6">
      {(streets.length > 2 || !plans) && <div className="grid h-44 grid-cols-3 gap-2 overflow-hidden sm:grid-cols-6" style={{ WebkitMaskImage: "linear-gradient(#000 55%, transparent)", maskImage: "linear-gradient(#000 55%, transparent)" }}>
        {streets.map((home, i) => <div key={home.id} className="condense aspect-square overflow-hidden rounded-2xl border border-separator-border" style={{ animationDelay: `${i * 40}ms` }}><Plan plan={plans![home.plan!]}/></div>)}
      </div>}
      <p className="mt-3 text-center text-caption-1-regular text-text-tertiary">{plural(market.homes, "home")} available in {market.name}, {countryOf(market)}, from {market.source.name}</p>
    </section>
  </main>;
}
