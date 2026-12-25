"use client";
import { useMemo, useState } from "react";
import { RiArrowRightSLine, RiCheckLine } from "@remixicon/react";
import { useText } from "@/components/preferences/Language";
import { marketName } from "@/src/engine";
import { stateName, stateNames } from "@/src/engine/states";
import type { Market } from "@/src/engine/types";
import { countryOf } from "@/src/i18n";
import { nameKey } from "@/src/web/sampleMarket";
import { cx } from "@/utils/cx";
import { useSearch } from "./store";

const MOST = 40;
const row = "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-start outline-none transition-colors duration-150 hover:bg-background-secondary-default focus-visible:ring-2 focus-visible:ring-border-focus-ring";

/** The hundreds of cities with sample homes, below the real places: state by state, and with words in the search field the cities that match. */
export function SampleCities({ markets, market, find, onPick, alone }: { markets: Market[]; market: Market; find: string; onPick: (id: string) => void; alone: boolean }) {
  const { joining } = useSearch(), t = useText(), { lang } = t, [open, setOpen] = useState(market.sample?.state);
  const countries = useMemo(() => {
    const all = new Map<string, Map<string, Market[]>>();
    for (const m of markets) { const country = countryOf(m, lang), states = all.get(country) ?? new Map<string, Market[]>(); states.set(m.sample!.state, [...states.get(m.sample!.state) ?? [], m]); all.set(country, states); }
    return [...all].map(([country, states]) => ({ country, states: [...states].map(([state, list]) => ({ state, list: list.sort((a, b) => b.homes - a.homes), homes: list.reduce((n, m) => n + m.homes, 0) })).sort((a, b) => b.homes - a.homes) }));
  }, [markets, lang]);
  const words = find.trim().toLowerCase(), key = nameKey(words);
  const found = useMemo(() => {
    if (!words) return [];
    const fits = (name: string) => name.toLowerCase().includes(words) || key.length > 1 && nameKey(name).includes(key), rank = (m: Market) => [m.name, marketName(m, lang)].some(name => name.toLowerCase().startsWith(words)) ? 0 : 1;
    return markets.filter(m => fits(m.name) || fits(marketName(m, lang)) || m.sample!.state.toLowerCase() === words || stateNames(m.sample!.state).some(name => name.toLowerCase().startsWith(words))).sort((a, b) => rank(a) - rank(b) || b.homes - a.homes).slice(0, MOST);
  }, [markets, words, key, lang]);
  const city = (m: Market, withState?: boolean) => <li key={m.id}><button type="button" aria-current={m.id === market.id || undefined} onClick={() => onPick(m.id)} className={cx(row, !withState && "ps-10")}>
    <span className="min-w-0 flex-1"><span className="block truncate text-body-medium text-text-primary">{marketName(m, lang)}</span><span className="block text-caption-1-regular text-text-secondary tabular-nums">{t.list([withState && stateName(m.sample!.state, lang), t.homes(m.homes)].filter(Boolean) as string[])}</span></span>
    {m.id === market.id && <RiCheckLine aria-hidden className="size-[18px] shrink-0 text-foreground-icon-primary"/>}
  </button></li>;
  const heading = "px-3 pt-2 pb-1 text-caption-1-medium text-text-tertiary";

  if (joining && markets.length < 2) return <p role="status" className="px-3 py-3 text-caption-1-regular text-text-secondary">{t.sample.loading}</p>;
  if (!markets.length) return null;
  if (words) return found.length ? <section aria-label={t.sample.name(countries.map(c => c.country).join(", "))} className="pb-1"><h3 className={heading}>{t.sample.name(countries.map(c => c.country).join(", "))}</h3><ul>{found.map(m => city(m, true))}</ul></section>
    : alone ? <p className="px-3 py-6 text-center text-body-regular text-text-secondary">{t.place.none}</p> : null;
  return <>{countries.map(({ country, states }) => <section key={country} aria-label={t.sample.name(country)} className="pb-1">
    <h3 className={heading}>{t.sample.name(country)}</h3>
    <ul>{states.map(({ state, list, homes }) => { const shown = open === state; return <li key={state}>
      <button type="button" aria-expanded={shown} onClick={() => setOpen(shown ? undefined : state)} className={row}>
        <RiArrowRightSLine aria-hidden className={cx("size-4 shrink-0 text-foreground-icon-tertiary transition-transform duration-150 motion-reduce:transition-none", shown && "rotate-90")}/>
        <span className="min-w-0 flex-1"><span className="block text-body-medium text-text-primary">{stateName(state, lang)}</span><span className="block text-caption-1-regular text-text-secondary tabular-nums">{t.sample.state(list.length, homes)}</span></span>
      </button>
      {shown && <ul aria-label={stateName(state, lang)}>{list.map(m => city(m))}</ul>}
    </li>; })}</ul>
  </section>)}</>;
}
