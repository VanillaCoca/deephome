"use client";
import { useMemo, useState } from "react";
import { RiCloseLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Meter } from "@/components/beautiful/Meter";
import { Slider } from "@/components/base/slider/slider";
import { knowledge, money } from "@/src/engine";
import { topics, type FilterCost } from "@/src/engine/types";
import { kindsOf } from "@/components/pages/facts";
import { useText } from "@/components/preferences/Language";
import { RentOrBuy } from "./RentOrBuy";
import { useTalk } from "./store";

/** How much an aim counts, in three steps people can tell apart. */
const weights = [.35, .6, .95];
const levelOf = (weight: number) => weight <= .45 ? 0 : weight <= .75 ? 1 : 2;
const groups = ["must", "aim", "assumed", "scope"] as const;

/** What somebody told about their life, the way the adviser understood it. A line that is wrong can be taken out. */
function Needs() {
  const { profile, forget } = useTalk(), t = useText().rules, known = topics.filter(topic => profile[topic]);
  if (!known.length) return null;
  return <section aria-labelledby="c-needs">
    <h3 id="c-needs" className="text-body-regular text-text-secondary">{t.needs}</h3>
    <dl className="mt-1">{known.map(topic => <div key={topic} className="condense flex items-start gap-3 border-b border-separator-border py-2.5 last:border-0">
      <div className="min-w-0 flex-1"><dt className="text-caption-1-regular text-text-tertiary">{t.topics[topic]}</dt><dd className="mt-0.5 text-body-regular text-pretty text-text-primary">{profile[topic]}</dd></div>
      <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} aria-label={t.remove(t.topics[topic])} className="rounded-full bg-transparent" onClick={() => forget(topic)}/></div>)}</dl>
    <p className="mt-1 text-caption-1-regular text-text-tertiary">{t.needsNote}</p>
  </section>;
}

/** Every condition of the draft, what each one rules out and what it costs. All of it can be changed here or in words. */
export function Conditions() {
  const { drafted: decision, brief, draftPlace: place, adjust } = useTalk(), t = useText(), [draft, setDraft] = useState<number | null>(null);
  const range = useMemo(() => { const prices = (place?.homes ?? []).filter(h => h.tenure === brief?.tenure && h.price).map(h => h.price!).sort((a, b) => a - b); return prices.length ? [prices[0], prices[Math.floor(prices.length * .98)]] : [0, 1]; }, [place, brief?.tenure]);
  if (!decision || !brief || !place) return null;
  const { market } = place, grain = 10 ** Math.max(0, Math.floor(Math.log10(range[1])) - 1), low = Math.floor(range[0] / grain) * grain, high = Math.ceil(range[1] / grain) * grain, amount = draft ?? brief.budget?.amount ?? high;
  const cost = (f: FilterCost) => [f.rulesOut > 0 && t.rules.rulesOut(f.rulesOut), f.saves && f.saves > 0 && t.rules.saves(money(f.saves, market))].filter(Boolean).join(t.lang.startsWith("zh") ? "" : " ");
  return <div className="grid gap-5">
    <Needs/>
    {kindsOf(place.homes).length > 1 && <RentOrBuy value={brief.tenure} onChange={tenure => adjust([{ do: "tenure", tenure }], t.kind[tenure], "tenure")} className="w-fit"/>}
    <section aria-labelledby="c-budget">
      <div className="flex items-baseline justify-between"><h3 id="c-budget" className="text-body-regular text-text-secondary">{brief.tenure === "buy" ? t.kind.budget : t.rules.budget}</h3></div>
      <p className="mt-0.5 text-title-1-medium tracking-tight text-text-primary tabular-nums">{brief.budget || draft != null ? money(amount, market) : t.rules.unset}</p>
      <Slider showTooltip={false} aria-label={brief.tenure === "buy" ? t.kind.budget : t.rules.slider} thumbLabel={brief.tenure === "buy" ? t.kind.budget : t.rules.slider} minValue={low} maxValue={high} step={grain / 10} value={amount} onChange={setDraft} onChangeEnd={value => { setDraft(null); adjust([{ do: "budget", amount: value, said: "" }], t.rules.upTo(money(value, market)), "budget"); }} formatValue={value => money(value, market)} className="mt-1"/>
    </section>
    {groups.map(kind => { const list = decision.filters.filter(f => (f.kind !== "scope" || f.rulesOut > 0) && (f.kind === "aim" && !brief.aims.some(a => "aim:" + a.id === f.id && a.said) ? "assumed" : f.kind) === kind); return list.length > 0 && <section key={kind} aria-label={t.rules.groups[kind]}>
      <h3 className="text-body-regular text-text-secondary">{t.rules.groups[kind]}</h3>
      <ul className="mt-1">{list.map(f => { const aim = f.kind === "aim" ? brief.aims.find(a => "aim:" + a.id === f.id) : undefined, level = aim ? levelOf(aim.weight) : 0, next = (level + 1) % 3; return <li key={f.id} className="flex items-center gap-3 border-b border-separator-border py-2.5 last:border-0">
        <span className="min-w-0 flex-1"><span className="block text-body-medium text-text-primary">{f.label}</span>{cost(f) && <span className="block text-caption-1-regular text-text-secondary tabular-nums">{cost(f)}</span>}</span>
        {aim && <button type="button" aria-label={t.rules.level(f.label, t.rules.levels[level], t.rules.levels[next])} onClick={() => adjust([{ do: "aim", aim: { ...aim, weight: weights[next] } }], t.rules.weighs(knowledge[aim.id].name[t.lang], t.rules.levels[next]), "weight:" + aim.id)}
          className="flex h-8 min-w-[88px] gap-2 cursor-pointer items-center justify-between rounded-full border border-border-button-default px-3 text-caption-1-medium text-text-secondary outline-none transition-colors duration-150 hover:bg-background-secondary-default hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring">{t.rules.levels[level]}<Meter signal={level + 1}/></button>}
        {f.drop.length > 0 && <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} aria-label={kind === "scope" ? t.rules.include(f.label) : t.rules.remove(f.label)} className="rounded-full bg-transparent" onClick={() => adjust(f.drop, (kind === "scope" ? t.rules.include : t.rules.without)(f.label), f.id)}/>}
      </li>; })}</ul>
    </section>; })}
  </div>;
}
