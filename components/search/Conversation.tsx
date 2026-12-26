"use client";
import { Fragment, useEffect, useRef } from "react";
import { RiCheckLine, RiHistoryLine } from "@remixicon/react";
import { AgentThinking } from "@/components/application/agent-thinking/agent-thinking";
import { LogRow, useLogMotion } from "@/components/application/agent-log/agent-log";
import { StreamText } from "@/components/beautiful/StreamText";
import { Button } from "@/components/base/buttons/button";
import { monthOf, priceLine } from "@/components/pages/facts";
import { useText } from "@/components/preferences/Language";
import { costOf, givenOut, homeFacts, money } from "@/src/engine";
import type { Home, Plans } from "@/src/engine/types";
import { cx } from "@/utils/cx";
import { hasPhoto, NoPicture, Photo } from "./Photo";
import { PlanOf, long } from "./Stage";
import { usePanel, usePlans, useSearch, useTalk, type Result, type Turn } from "./store";

/** The offers under a reply. Each is a ready change, so pressing one never has to be understood again. */
export function Offers({ turn }: { turn: Extract<Turn, { kind: "reply" }> }) {
  const { say, draft, phase } = useTalk();
  if (!turn.reply.offers.length || turn.draft !== draft || phase === "reading") return null;
  return <div className="mt-3 flex flex-wrap gap-2">{turn.reply.offers.map(offer => <Button key={offer.label} variant="secondary" size="small" className={cx("condense min-h-8", long)} onClick={() => void say(offer.label, offer.changes)}>{offer.label}</Button>)}</div>;
}
const pictured = (home: Home) => Boolean(home.plan) || hasPhoto(home);
const Thumb = ({ home, plans }: { home: Home; plans?: Plans }) => <Photo home={home} size="small">{home.plan ? <PlanOf home={home} plans={plans} view={110}/> : <NoPicture/>}</Photo>;
/** The homes the adviser stands behind, each with its reason in terms of what somebody said. */
export function Suggestions({ turn }: { turn: Extract<Turn, { kind: "reply" }> }) {
  const { place, openHome } = useSearch(), { draftPlace, drafted } = useTalk(), { setOpen } = usePanel(), t = useText(), here = [draftPlace, place].find(p => p?.market.id === turn.market), plans = usePlans(here?.market.id ?? turn.market!), between = t.list(["", ""]);
  const homes = turn.advice?.homes.flatMap(({ id, why }) => { const home = here?.byId.get(id); return home ? [{ home, why }] : []; }) ?? []; if (!homes.length) return null;
  return <ul className="mt-3 grid grid-cols-1 gap-2">{homes.map(({ home, why }) => { const cost = home.price == null ? undefined : costOf(home, here!.market, drafted?.brief.goTo, t.lang), month = cost ? monthOf(home, cost, here!.market, t.lang) : []; return <li key={home.id}><button type="button" onClick={() => { setOpen(false); openHome(home.id); }}
    className="condense flex w-full cursor-pointer items-start gap-3 rounded-[20px] border border-border-button-default bg-background-primary-default p-2 pe-3.5 text-start outline-none transition-colors duration-150 hover:border-border-button-active focus-visible:ring-2 focus-visible:ring-border-focus-ring">
    {pictured(home) && <span className="relative size-16 shrink-0 overflow-hidden rounded-xl border border-separator-border bg-background-secondary-default"><Thumb home={home} plans={plans}/></span>}
    <span className={cx("min-w-0 flex-1 py-0.5", !pictured(home) && "ps-2")}><span className="flex items-baseline justify-between gap-3 text-body-medium text-text-primary"><span className="truncate">{home.title}</span>{cost && <span className="shrink-0 tabular-nums">{priceLine(home, cost.total, here!.market, t.lang).main}</span>}</span>
      {month.length > 0 && <span className="block text-caption-1-regular text-pretty text-text-tertiary tabular-nums">{month.map((part, i) => <Fragment key={part}><span className="inline-block">{i < month.length - 1 ? part + between.trimEnd() : part}</span>{i < month.length - 1 && between.endsWith(" ") && " "}</Fragment>)}</span>}
      <span className="block truncate text-caption-1-regular text-text-tertiary">{t.list([home.area, ...homeFacts(home, here!.market, t.lang)])}</span>{!here!.market.sample && <span className="block text-caption-1-regular text-text-tertiary">{t.list(givenOut(home, here!.market, t.lang))}</span>}{why && <span className="mt-1 block text-body-regular text-pretty text-text-secondary">{why}</span>}</span></button></li>; })}</ul>;
}
/** Answers to the adviser's question that can be tapped. Writing something else is always possible. */
export function Answers({ turn }: { turn: Extract<Turn, { kind: "reply" }> }) {
  const { say, phase, turns } = useTalk();
  if (!turn.advice?.answers.length || phase === "reading" || phase === "telling" || turns.findLast(other => other.kind !== "result")?.id !== turn.id) return null;
  return <div className="mt-3 flex flex-wrap gap-2">{turn.advice.answers.map(answer => <Button key={answer} variant="secondary" size="small" className={cx("condense min-h-8", long)} onClick={() => void say(answer)}>{answer}</Button>)}</div>;
}
/** What the engine did for this answer, folded away. */
function Steps({ steps }: { steps: string[] }) {
  const reduce = useLogMotion(), t = useText();
  if (!steps.length) return null;
  return <details className="group mb-1.5"><summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-md text-caption-1-medium text-text-tertiary outline-none transition-colors duration-150 hover:text-text-secondary focus-visible:ring-2 focus-visible:ring-border-focus-ring"><RiCheckLine aria-hidden className="size-3.5"/>{t.talk.steps(steps.length)}</summary>
    <ul className="mt-1.5 mb-2">{steps.map((step, i) => <LogRow key={i} first={!i} last={i === steps.length - 1} reduce={reduce}><p className="py-1 text-caption-1-regular text-text-secondary">{step}</p></LogRow>)}</ul></details>;
}
/** The answer. When only the conditions changed, it says that the homes did not. */
function Said({ turn }: { turn: Extract<Turn, { kind: "reply" }> }) {
  const { phase, settle } = useTalk(), { open } = usePanel(), t = useText(), text = turn.reply.text || (turn.same ? t.talk.same : "");
  return <><p className="text-body-regular text-pretty whitespace-pre-wrap text-text-primary">{open && turn.live && (phase === "answering" || phase === "telling") ? <StreamText text={text} caret={false} more={phase === "telling"} onDone={settle}/> : text}</p>{turn.same && turn.reply.text && <p className="mt-1 text-caption-1-regular text-text-tertiary">{t.talk.same}</p>}</>;
}
/** A new list that nobody has seen yet: how many homes, which one leads, and the button that puts it on the stage. */
function Fresh({ result }: { result: Result }) {
  const { drafted, draftPlace, show } = useTalk(), t = useText(), plans = usePlans(result.brief.market), best = drafted?.ranked[0], home = best && draftPlace?.byId.get(best.id);
  if (!best || !home || !draftPlace) return null;
  return <button type="button" onClick={() => show(result.id)} className="condense group flex w-full max-w-[440px] cursor-pointer items-center gap-3 rounded-[20px] border border-border-button-default bg-background-primary-default p-2 pe-3 text-start shadow-xs outline-none transition-colors duration-150 hover:border-border-button-active focus-visible:ring-2 focus-visible:ring-border-focus-ring">
    {pictured(home) && <span className="relative size-14 shrink-0 overflow-hidden rounded-xl border border-separator-border bg-background-secondary-default"><Thumb home={home} plans={plans}/></span>}
    <span className={cx("min-w-0 flex-1", !pictured(home) && "ps-2")}><span className="block text-body-medium text-text-primary tabular-nums">{t.homes(result.summary.homes)}</span><span className="line-clamp-2 text-caption-1-regular text-text-secondary tabular-nums">{home.tenure === "buy" ? t.list([home.title, priceLine(home, best.cost.total, draftPlace.market, t.lang).main]) : t.talk.first(home.title, money(best.cost.total, draftPlace.market))}</span></span>
    <span className="grid h-8 shrink-0 place-items-center rounded-full bg-text-primary px-3.5 text-body-medium text-background-primary-default">{t.talk.show}</span>
  </button>;
}
export function Conversation() {
  const { version, place } = useSearch(), { turns, versions, pending, show, phase, doing } = useTalk(), { open } = usePanel(), t = useText(), end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) end.current?.scrollIntoView({ block: "nearest" }); }, [turns.length, phase, open]);
  return <ol className="flex min-h-full flex-col justify-end gap-4">
    {turns.length < 2 && <li className="max-w-[44ch] text-body-regular text-pretty text-text-secondary">{t.talk.empty}</li>}
    {turns.map(turn => {
      if (turn.kind === "said") return <li key={turn.id} className="ms-auto max-w-[85%] rounded-[20px] rounded-ee-md bg-background-secondary-default px-4 py-2.5 text-body-regular whitespace-pre-wrap text-text-primary">{turn.text}</li>;
      if (turn.kind === "reply") return <li key={turn.id} className="max-w-[92%]"><Steps steps={turn.steps}/><Said turn={turn}/><Suggestions turn={turn}/><Offers turn={turn}/><Answers turn={turn}/></li>;
      const v = versions.find(v => v.id === turn.version); if (!v) return null;
      if (v === pending && !v.hand) return <li key={turn.id}><Fresh result={v}/></li>;
      const here = v.id === version?.id;
      return <li key={turn.id}><button type="button" onClick={() => show(v.id)} aria-current={here || undefined} aria-label={(here ? t.talk.now : t.talk.again)(v.summary.label, v.summary.homes)}
        className={cx("flex max-w-full items-center gap-2 rounded-full border py-1.5 ps-2.5 pe-3.5 text-caption-1-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-border-focus-ring", here ? "border-text-primary text-text-primary" : "cursor-pointer border-border-button-default text-text-secondary hover:border-border-button-active hover:text-text-primary")}>
        <RiHistoryLine aria-hidden className="size-3.5 shrink-0"/><span className="truncate">{v.summary.label}</span><span className="shrink-0 text-text-tertiary tabular-nums">{t.list([t.homes(v.summary.homes), ...(v.summary.from != null && place && v.brief.market === place.market.id ? [t.talk.from(money(v.summary.from, place.market))] : [])])}</span></button></li>;
    })}
    {phase === "reading" && <li><AgentThinking label={doing} showTimer={false}/></li>}
    <div ref={end}/>
  </ol>;
}
