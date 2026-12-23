"use client";
import { useState } from "react";
import { RiCheckLine, RiGlobalLine, RiMoonLine, RiSunLine } from "@remixicon/react";
import { Popover, PopoverTrigger } from "@/components/base/popover/popover";
import { langNames, langs, type Lang } from "@/src/i18n";
import { toggleTheme } from "./theme";

const round = "grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-text-secondary outline-none transition-colors duration-150 hover:bg-background-secondary-default hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring";

/** Which icon and name show is decided by the stylesheet, so the button is right before any script has run. */
export function ThemeButton({ toDark, toLight }: { toDark: string; toLight: string }) {
  return <button type="button" className={round} onClick={event => { const box = event.currentTarget.getBoundingClientRect(); void toggleTheme(event.detail ? { x: event.clientX, y: event.clientY } : { x: box.x + box.width / 2, y: box.y + box.height / 2 }); }}>
    <RiMoonLine aria-hidden className="size-[18px] dark:hidden"/><RiSunLine aria-hidden className="hidden size-[18px] dark:block"/>
    <span className="sr-only dark:hidden">{toDark}</span><span className="sr-only hidden dark:block">{toLight}</span>
  </button>;
}
/** Every language by its own name. `hrefs` makes them links, for pages that have an address in each language. */
export function LanguageMenu({ lang, label, onPick, hrefs }: { lang: Lang; label: string; onPick?: (lang: Lang) => void; hrefs?: Record<Lang, string> }) {
  const [open, setOpen] = useState(false), row = "flex w-full cursor-pointer items-center justify-between gap-6 rounded-xl px-3 py-2 text-start text-body-regular text-text-primary outline-none transition-colors duration-150 hover:bg-background-secondary-default focus-visible:ring-2 focus-visible:ring-border-focus-ring aria-[current=true]:text-body-medium";
  return <PopoverTrigger isOpen={open} onOpenChange={setOpen}>
    <button type="button" className={round} aria-label={`${label}: ${langNames[lang]}`}><RiGlobalLine aria-hidden className="size-[18px]"/></button>
    <Popover aria-label={label} placement="bottom end" className="w-52" dialogClassName="p-0">
      <ul>{langs.map(id => { const inside = <>{langNames[id]}{id === lang && <RiCheckLine aria-hidden className="size-[18px] text-foreground-icon-primary"/>}</>;
        return <li key={id} lang={id}>{hrefs ? <a href={hrefs[id]} hrefLang={id} aria-current={id === lang || undefined} className={row}>{inside}</a> : <button type="button" aria-current={id === lang || undefined} className={row} onClick={() => { setOpen(false); onPick?.(id); }}>{inside}</button>}</li>; })}</ul>
    </Popover>
  </PopoverTrigger>;
}
