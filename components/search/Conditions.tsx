"use client";
import { useMemo, useState } from "react";
import { RiCloseLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Meter } from "@/components/beautiful/Meter";
import { Slider } from "@/components/base/slider/slider";
import { knowledge, money } from "@/src/engine";
import type { FilterCost } from "@/src/engine/types";
import { useSearch } from "./store";
import { plural } from "./words";

/** How much an aim counts, in three steps people can tell apart. */
const levels = [["A little", .35], ["Some", .6], ["A lot", .95]] as const;
const levelOf = (weight: number) => weight <= .45 ? 0 : weight <= .75 ? 1 : 2;
const groups = [["must", "Must have"], ["aim", "Matters to you"], ["assumed", "Counted a little, for everyone"], ["scope", "Left out"]] as const;

/** Every condition in force, what each one rules out and what it costs. All of it can be changed here or in words. */
export function Conditions() {
  const { decision, version, place, change } = useSearch(), [draft, setDraft] = useState<number | null>(null);
  const range = useMemo(() => { const prices = (place?.homes ?? []).filter(h => h.tenure === version?.brief.tenure && h.price).map(h => h.price!).sort((a, b) => a - b); return prices.length ? [prices[0], prices[Math.floor(prices.length * .98)]] : [0, 1]; }, [place, version]);
  if (!decision || !version || !place) return null;
  const { market } = place, { brief } = version, grain = 10 ** Math.max(0, Math.floor(Math.log10(range[1])) - 1), low = Math.floor(range[0] / grain) * grain, high = Math.ceil(range[1] / grain) * grain, amount = draft ?? brief.budget?.amount ?? high;
  const cost = (f: FilterCost) => [f.rulesOut > 0 && `Rules out ${plural(f.rulesOut, "home")}.`, f.saves && f.saves > 0 && `Without it you could save ${money(f.saves, market)}.`].filter(Boolean).join(" ");
  return <div className="grid gap-5">
    <section aria-labelledby="c-budget">
      <div className="flex items-baseline justify-between"><h3 id="c-budget" className="text-body-regular text-text-secondary">Budget, each month</h3></div>
      <p className="mt-0.5 text-title-1-medium tracking-tight text-text-primary tabular-nums">{brief.budget || draft != null ? money(amount, market) : "Not set"}</p>
      <Slider showTooltip={false} aria-label="Monthly budget" thumbLabel="Monthly budget" minValue={low} maxValue={high} step={grain / 10} value={amount} onChange={setDraft} onChangeEnd={value => { setDraft(null); change([{ do: "budget", amount: value, said: "" }], `Up to ${money(value, market)}`, "budget"); }} formatValue={value => money(value, market)} className="mt-1"/>
    </section>
    {groups.map(([kind, name]) => { const list = decision.filters.filter(f => (f.kind !== "scope" || f.rulesOut > 0) && (f.kind === "aim" && !brief.aims.some(a => "aim:" + a.id === f.id && a.said) ? "assumed" : f.kind) === kind); return list.length > 0 && <section key={kind} aria-label={name}>
      <h3 className="text-body-regular text-text-secondary">{name}</h3>
      <ul className="mt-1">{list.map(f => { const aim = f.kind === "aim" ? brief.aims.find(a => "aim:" + a.id === f.id) : undefined, level = aim ? levelOf(aim.weight) : 0, next = (level + 1) % 3; return <li key={f.id} className="flex items-center gap-3 border-b border-separator-border py-2.5 last:border-0">
        <span className="min-w-0 flex-1"><span className="block text-body-medium text-text-primary">{f.label}</span>{cost(f) && <span className="block text-caption-1-regular text-text-secondary tabular-nums">{cost(f)}</span>}</span>
        {aim && <button type="button" aria-label={`${f.label} matters: ${levels[level][0].toLowerCase()}. Change to ${levels[next][0].toLowerCase()}`} onClick={() => change([{ do: "aim", aim: { ...aim, weight: levels[next][1] } }], `${knowledge[aim.id].name.en} matters ${levels[next][0].toLowerCase()}`, "weight:" + aim.id)}
          className="flex h-8 w-[88px] cursor-pointer items-center justify-between rounded-full border border-border-button-default px-3 text-caption-1-medium text-text-secondary outline-none transition-colors duration-150 hover:bg-background-secondary-default hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring">{levels[level][0]}<Meter signal={level + 1}/></button>}
        {f.drop.length > 0 && <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} aria-label={kind === "scope" ? `Include ${f.label}` : `Remove ${f.label}`} className="rounded-full bg-transparent" onClick={() => change(f.drop, `Without ${f.label}`)}/>}
      </li>; })}</ul>
    </section>; })}
  </div>;
}
