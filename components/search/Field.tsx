"use client";
import { useImperativeHandle, useMemo, useRef, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { RiArrowUpLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { useText } from "@/components/preferences/Language";
import { read, startBrief } from "@/src/engine";
import type { Change, Market } from "@/src/engine/types";
import { cx } from "@/utils/cx";

const LIMIT = 600;
const wordsOf = (change: Change) => change.do === "must" ? change.must.said : change.do === "aim" ? change.aim.said : change.do === "budget" ? change.said : change.do === "goTo" ? change.place?.name : undefined;
/** The person's own words that turned into something, in the order they appear. */
function understood(text: string, changes: Change[]) {
  const found: [number, number][] = [], lower = text.toLowerCase();
  for (const said of new Set(changes.map(wordsOf).filter(Boolean) as string[])) { const at = lower.indexOf(said.toLowerCase()); if (at >= 0 && !found.some(([a, b]) => at < b && at + said.length > a)) found.push([at, at + said.length]); }
  return found.sort((a, b) => a[0] - b[0]);
}
export interface FieldHandle { focus: () => void }

/** Where people write. A copy under the text sizes the field and marks what DeepHome already understands. */
export function Field({ value, onChange, onSubmit, market, markets, placeholder, label, start, busy, large, ref, autoFocus }: {
  value: string; onChange: (value: string) => void; onSubmit: () => void; market: Market; markets: Market[]; placeholder: string; label: string; start?: ReactNode; busy?: boolean; large?: boolean; ref?: Ref<FieldHandle>; autoFocus?: boolean;
}) {
  const field = useRef<HTMLTextAreaElement>(null), t = useText();
  useImperativeHandle(ref, () => ({ focus: () => { const f = field.current; f?.focus(); f?.setSelectionRange(f.value.length, f.value.length); } }));
  const marks = useMemo(() => value.trim() ? understood(value, read(value, { brief: startBrief(market), market, markets }).changes) : [], [value, market, markets]);
  const copy = useMemo(() => { let at = 0; const parts: ReactNode[] = []; for (const [a, b] of marks) { parts.push(value.slice(at, a), <mark key={a} className="understood">{value.slice(a, b)}</mark>); at = b; } return [...parts, value.slice(at)]; }, [marks, value]);
  function key(event: KeyboardEvent) {
    // Enter also confirms a word in a Chinese or Japanese input method. That Enter does not send.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault(); if (value.trim() && !busy) onSubmit();
  }
  // The field takes its size from the box around it. A phone rule for form fields would otherwise shrink the text but not its copy.
  const type = large ? "text-title-2-regular sm:text-title-1-regular" : "text-headline-regular";
  return <form onSubmit={event => { event.preventDefault(); if (value.trim() && !busy) onSubmit(); }} onClick={event => { if (!(event.target as Element).closest("button")) field.current?.focus(); }}
    className={cx("flex cursor-text gap-2", large ? "flex-col gap-3 p-3 ps-5 pt-5" : "items-end p-2 ps-5")}>
    <div className={cx("relative min-w-0 flex-1 text-text-primary", type, large ? "min-h-16" : "my-1.5")}>
      <div aria-hidden className="break-words whitespace-pre-wrap text-transparent">{value ? copy : placeholder}{"\u200b"}</div>
      <textarea ref={field} aria-label={label} name="q" rows={1} maxLength={LIMIT} autoFocus={autoFocus} autoComplete="off" enterKeyHint="send" placeholder={placeholder} value={value} onChange={event => onChange(event.target.value)} onKeyDown={key}
        className={cx("absolute inset-0 size-full resize-none overflow-hidden bg-transparent p-0 break-words whitespace-pre-wrap outline-none placeholder:text-text-placeholder", type, "text-[length:inherit]!")}/>
    </div>
    <div className={cx("flex items-center gap-2", large && "justify-between ps-0")}>
      {start}
      <Button type="submit" iconOnly leadingIcon={RiArrowUpLine} aria-label={t.capsule.send} disabled={!value.trim() || busy} className="rounded-full"/>
    </div>
  </form>;
}
