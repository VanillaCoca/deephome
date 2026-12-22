"use client";
import { useEffect, useRef } from "react";
import { RiCheckLine, RiHistoryLine } from "@remixicon/react";
import { AgentThinking } from "@/components/application/agent-thinking/agent-thinking";
import { LogRow, useLogMotion } from "@/components/application/agent-log/agent-log";
import { StreamText } from "@/components/beautiful/StreamText";
import { Button } from "@/components/base/buttons/button";
import { money } from "@/src/engine";
import { cx } from "@/utils/cx";
import { useSearch, type Turn } from "./store";
import { plural } from "./words";

/** The offers under a reply. Each is a ready change, so pressing one never has to be understood again. */
export function Offers({ turn }: { turn: Extract<Turn, { kind: "reply" }> }) {
  const { change, version } = useSearch();
  if (!turn.reply.offers.length || turn.version !== version?.id) return null;
  return <div className="mt-3 flex flex-wrap gap-2">{turn.reply.offers.map(offer => <Button key={offer.label} variant="secondary" size="small" className="condense rounded-full" onClick={() => change(offer.changes, offer.label)}>{offer.label}</Button>)}</div>;
}
/** What the engine did for this answer, folded away. */
function Steps({ steps }: { steps: string[] }) {
  const reduce = useLogMotion();
  if (!steps.length) return null;
  return <details className="group mb-1.5"><summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-md text-caption-1-medium text-text-tertiary outline-none transition-colors duration-150 hover:text-text-secondary focus-visible:ring-2 focus-visible:ring-border-focus-ring"><RiCheckLine aria-hidden className="size-3.5"/>{plural(steps.length, "step")}</summary>
    <ul className="mt-1.5 mb-2">{steps.map((step, i) => <LogRow key={i} first={!i} last={i === steps.length - 1} reduce={reduce}><p className="py-1 text-caption-1-regular text-text-secondary">{step}</p></LogRow>)}</ul></details>;
}
export function Conversation() {
  const { turns, versions, current, go, phase, doing, settle, place } = { ...useSearch(), current: useSearch().version?.id }, end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (matchMedia("(min-width: 768px)").matches) end.current?.scrollIntoView({ block: "nearest" }); }, [turns.length, phase]);
  if (!turns.length) return <p className="max-w-[36ch] text-body-regular text-text-secondary">Say what to change, in any language. Every search you make stays here, so you can go back to it.</p>;
  return <ol className="grid gap-4">
    {turns.map(turn => {
      if (turn.kind === "said") return <li key={turn.id} className="ms-auto max-w-[85%] rounded-[20px] rounded-ee-md bg-background-secondary-default px-4 py-2.5 text-body-regular whitespace-pre-wrap text-text-primary">{turn.text}</li>;
      if (turn.kind === "reply") return <li key={turn.id} className="max-w-[92%]"><Steps steps={turn.steps}/><p className="text-body-regular text-pretty whitespace-pre-wrap text-text-primary">{turn.live && phase === "answering" ? <StreamText text={turn.reply.text} caret={false} onDone={settle}/> : turn.reply.text}</p><Offers turn={turn}/></li>;
      const v = versions.find(v => v.id === turn.version); if (!v) return null;
      const here = v.id === current;
      return <li key={turn.id}><button type="button" onClick={() => go(v.id)} aria-current={here || undefined} aria-label={`${v.summary.label}, ${plural(v.summary.homes, "home")}. ${here ? "Shown now" : "Show this search again"}`}
        className={cx("flex max-w-full items-center gap-2 rounded-full border py-1.5 ps-2.5 pe-3.5 text-caption-1-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-border-focus-ring", here ? "border-text-primary text-text-primary" : "cursor-pointer border-border-button-default text-text-secondary hover:border-border-button-active hover:text-text-primary")}>
        <RiHistoryLine aria-hidden className="size-3.5 shrink-0"/><span className="truncate">{v.summary.label}</span><span className="shrink-0 text-text-tertiary tabular-nums">{plural(v.summary.homes, "home")}{v.summary.from != null && place ? `, from ${money(v.summary.from, place.market)}` : ""}</span></button></li>;
    })}
    {phase === "reading" && <li><AgentThinking label={doing} showTimer={false}/></li>}
    <div ref={end}/>
  </ol>;
}
