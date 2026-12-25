"use client";
import { useMemo, useRef, useState } from "react";
import { RiArrowDownSLine, RiCheckLine, RiMapPin2Line } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Popover, PopoverTrigger } from "@/components/base/popover/popover";
import { SearchField } from "@/components/base/search-field/search-field";
import { useText } from "@/components/preferences/Language";
import { cityName, openIn, placeName } from "@/components/pages/facts";
import { marketName, regionName } from "@/src/engine";
import type { Market } from "@/src/engine/types";
import { countryOf } from "@/src/i18n";
import { cx } from "@/utils/cx";
import { SampleCities } from "./SampleCities";
import { useSearch } from "./store";

/** The room below the button, in pixels, that is enough to open there. */
const TALL = 420;
/** Country and region. It says how many homes each place has, so nobody picks an empty one by accident. */
export function PlacePicker({ market, markets, onPick, quiet }: { market: Market; markets: Market[]; onPick: (id: string) => void; quiet?: boolean }) {
  const [open, setOpen] = useState(false), [find, setFind] = useState(""), t = useText(), { lang } = t;
  const groups = useMemo(() => {
    const words = find.trim().toLowerCase(), shown = markets.filter(m => !m.sample && (!words || [m.name, marketName(m, lang), regionName(m, lang), countryOf(m, lang)].some(t => t.toLowerCase().includes(words)))), all = new Map<string, Market[]>();
    for (const m of shown) all.set(countryOf(m, lang), [...all.get(countryOf(m, lang)) ?? [], m]);
    return [...all].map(([country, list]) => ({ country, list: list.sort((a, b) => openIn(b) - openIn(a)), homes: list.reduce((n, m) => n + openIn(m), 0) })).sort((a, b) => b.homes - a.homes);
  }, [markets, find, lang]), samples = useMemo(() => markets.filter(m => m.sample), [markets]), pick = (id: string) => { onPick(id); setOpen(false); };
  /** With hundreds of cities the list changes its length with every letter. Then the panel keeps the height and the side it opened with. */
  const { joining } = useSearch(), long = samples.length > 0 || Boolean(joining), [side, setSide] = useState<"top" | "bottom">("bottom"), box = useRef<HTMLSpanElement>(null);
  const toggle = (next: boolean) => {
    const at = box.current?.querySelector("button")?.getBoundingClientRect(); if (next && long && at) { const below = innerHeight - at.bottom; setSide(below >= TALL || below >= at.top ? "bottom" : "top"); }
    setOpen(next); setFind("");
  };
  return <span ref={box} className="contents"><PopoverTrigger isOpen={open} onOpenChange={toggle}>
    <Button variant={quiet ? "ghost" : "secondary"} size="small" leadingIcon={RiMapPin2Line} trailingIcon={RiArrowDownSLine} aria-label={t.place.button(placeName(market, lang))} className={cx("rounded-full", quiet && "bg-transparent text-text-secondary hover:bg-background-secondary-default")}><span className="block max-w-[44vw] truncate sm:hidden">{cityName(market, lang)}</span><span className="hidden sm:inline">{placeName(market, lang)}</span></Button>
    <Popover aria-label={t.place.choose} placement={long ? `${side} start` : "bottom start"} shouldFlip={!long} className={cx("flex w-88 flex-col overflow-hidden", long && "h-[500px]")} dialogClassName="min-h-0 flex-1 p-0">
      {markets.length > 6 && <div className="shrink-0 p-1 pb-2"><SearchField aria-label={t.place.find} placeholder={t.place.hint} value={find} onChange={setFind} autoFocus/></div>}
      <div className={cx("overflow-y-auto overscroll-contain", long ? "min-h-0 flex-1" : "max-h-[min(420px,60vh)]")}>
        {groups.map(({ country, list }) => <section key={country} aria-label={country} className="pb-1">
          <h3 className="px-3 pt-2 pb-1 text-caption-1-medium text-text-tertiary">{country}</h3>
          <ul>{list.map(m => <li key={m.id}><button type="button" aria-current={m.id === market.id || undefined} onClick={() => pick(m.id)}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-start outline-none transition-colors duration-150 hover:bg-background-secondary-default focus-visible:ring-2 focus-visible:ring-border-focus-ring">
            <span className="min-w-0 flex-1"><span className="block text-body-medium text-text-primary">{marketName(m, lang)}</span><span className="block text-caption-1-regular text-text-secondary">{t.place.from(openIn(m), m.source.name)}</span></span>
            {m.id === market.id && <RiCheckLine aria-hidden className="size-[18px] shrink-0 text-foreground-icon-primary"/>}
          </button></li>)}</ul>
        </section>)}
        <SampleCities markets={samples} market={market} find={find} onPick={pick} alone={!groups.length}/>
        {!groups.length && !samples.length && <p className="px-3 py-6 text-center text-body-regular text-text-secondary">{t.place.none}</p>}
      </div>
    </Popover>
  </PopoverTrigger></span>;
}
