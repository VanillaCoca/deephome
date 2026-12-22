"use client";
import { useMemo, useState } from "react";
import { RiArrowDownSLine, RiCheckLine, RiMapPin2Line } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Popover, PopoverTrigger } from "@/components/base/popover/popover";
import { SearchField } from "@/components/base/search-field/search-field";
import type { Market } from "@/src/engine/types";
import { cx } from "@/utils/cx";

const countries = new Intl.DisplayNames(["en"], { type: "region" });
export const countryOf = (market: Market) => countries.of(market.country) ?? market.country;

/** Country and region. It says how many homes each place has, so nobody picks an empty one by accident. */
export function PlacePicker({ market, markets, onPick, quiet }: { market: Market; markets: Market[]; onPick: (id: string) => void; quiet?: boolean }) {
  const [open, setOpen] = useState(false), [find, setFind] = useState("");
  const groups = useMemo(() => {
    const words = find.trim().toLowerCase(), shown = markets.filter(m => !words || [m.name, m.region, countryOf(m)].some(t => t.toLowerCase().includes(words))), all = new Map<string, Market[]>();
    for (const m of shown) all.set(countryOf(m), [...all.get(countryOf(m)) ?? [], m]);
    return [...all].map(([country, list]) => ({ country, list: list.sort((a, b) => b.homes - a.homes), homes: list.reduce((n, m) => n + m.homes, 0) })).sort((a, b) => b.homes - a.homes);
  }, [markets, find]);
  return <PopoverTrigger isOpen={open} onOpenChange={next => { setOpen(next); setFind(""); }}>
    <Button variant={quiet ? "ghost" : "secondary"} size="small" leadingIcon={RiMapPin2Line} trailingIcon={RiArrowDownSLine} aria-label={`Place: ${market.name}, ${countryOf(market)}. Change`} className={cx("rounded-full", quiet && "bg-transparent text-text-secondary hover:bg-background-secondary-default")}>{market.name}<span className="hidden text-text-secondary sm:inline">, {countryOf(market)}</span></Button>
    <Popover aria-label="Choose a place" placement="bottom start" className="w-88" dialogClassName="p-0">
      {markets.length > 6 && <div className="p-1 pb-2"><SearchField aria-label="Find a place" placeholder="Country or city" value={find} onChange={setFind} autoFocus/></div>}
      <div className="max-h-[min(420px,60vh)] overflow-y-auto overscroll-contain">
        {groups.map(({ country, list }) => <section key={country} aria-label={country} className="pb-1">
          <h3 className="px-3 pt-2 pb-1 text-caption-1-medium text-text-tertiary">{country}</h3>
          <ul>{list.map(m => <li key={m.id}><button type="button" aria-current={m.id === market.id || undefined} onClick={() => { onPick(m.id); setOpen(false); }}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-start outline-none transition-colors duration-150 hover:bg-background-secondary-default focus-visible:ring-2 focus-visible:ring-border-focus-ring">
            <span className="min-w-0 flex-1"><span className="block text-body-medium text-text-primary">{m.name}</span><span className="block text-caption-1-regular text-text-secondary">{m.homes.toLocaleString("en")} homes from {m.source.name}</span></span>
            {m.id === market.id && <RiCheckLine aria-hidden className="size-[18px] shrink-0 text-foreground-icon-primary"/>}
          </button></li>)}</ul>
        </section>)}
        {!groups.length && <p className="px-3 py-6 text-center text-body-regular text-text-secondary">Not there yet. We add places where homes are published openly.</p>}
      </div>
    </Popover>
  </PopoverTrigger>;
}
