"use client";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { RiArrowDownSLine, RiCloseLine, RiSkipForwardLine, RiSparkling2Line } from "@remixicon/react";
import { AgentThinking } from "@/components/application/agent-thinking/agent-thinking";
import { ComposerLoader } from "@/components/application/composer-loader/composer-loader";
import { StreamText } from "@/components/beautiful/StreamText";
import { Button } from "@/components/base/buttons/button";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { ScrollFade, useScrollFade } from "@/components/foundations/scroll-fade/scroll-fade";
import { useText } from "@/components/preferences/Language";
import { chips } from "@/src/engine";
import { cx } from "@/utils/cx";
import { Conditions } from "./Conditions";
import { Answers, Conversation, Offers, Suggestions } from "./Conversation";
import { Field, type FieldHandle } from "./Field";
import { usePanel, useSearch, useTalk, type Turn } from "./store";

const HEIGHT = 54, EDGE = 20;
const lifted = "shadow-[0_2px_6px_#0000000a,0_16px_48px_-8px_#00000029]";
const light: [string, string, string, string] = ["#111111", "#8c8c8c", "#9deacb", "#111111"];
/** One surface that grows and shrinks. It opens with a trace of spring and closes faster, without one. */
const opening = { type: "spring", visualDuration: .42, bounce: .12 } as const, closing = { type: "spring", visualDuration: .32, bounce: 0 } as const;

/** The panel's size for this window. It is known before it opens, so nothing inside is laid out again while it grows. */
function useRoom() {
  const [room, setRoom] = useState({ width: 920, height: 640 });
  useLayoutEffect(() => {
    // The page's own width. innerWidth can still be the old one while a phone turns.
    const page = document.documentElement, fit = () => { const wide = page.clientWidth, high = innerHeight; setRoom({ width: Math.min(920, wide - 24), height: Math.min(wide < 768 ? 720 : 660, high - (wide < 768 ? 84 : 120)) }); };
    const seen = new ResizeObserver(fit); seen.observe(page); addEventListener("resize", fit); fit();
    return () => { seen.disconnect(); removeEventListener("resize", fit); };
  }, []);
  return room;
}

/**
 * Always there, always short. It rests as the conditions that matter most, works, answers, and opens into everything.
 * Capsule and panel are one element whose width and height move on a spring. What they hold lies on top at its final size
 * and only fades, so opening costs a repaint of one rounded box.
 */
export function Capsule() {
  const { version, market, markets, home } = useSearch(), { latest, pending, brief, drafted, draftPlace, phase, doing, turns, say, show, settle, origin } = useTalk(), { open, setOpen } = usePanel(), t = useText(), still = useReducedMotion();
  const [text, setText] = useState(""), [hidden, setHidden] = useState<string | null>(null), [tab, setTab] = useState<"talk" | "rules">("talk"), field = useRef<FieldHandle>(null), box = useRef<HTMLElement>(null), opener = useRef<HTMLButtonElement>(null);
  const talk = useScrollFade(), rules = useScrollFade(), room = useRoom(), [width, setWidth] = useState(0), place = draftPlace?.market ?? market;
  // What everybody wants a little of is counted, but it is not theirs, so the capsule leaves it out.
  const shown = useMemo(() => brief ? chips({ ...brief, aims: brief.aims.filter(aim => aim.said) }, place, t.lang) : [], [brief, place, t]);
  const last = turns.findLast(turn => turn.kind !== "result"), answer = last?.kind === "reply" ? last as Extract<Turn, { kind: "reply" }> : undefined, earlier = version && latest && version.id !== latest.id, count = drafted?.ranked.length ?? 0;
  const close = useCallback(() => { setOpen(false); opener.current?.focus({ preventScroll: true }); }, [setOpen]);
  const send = () => { const words = text; setText(""); setTab("talk"); void say(words); };
  const row = useCallback((node: HTMLDivElement | null) => { if (!node) return; const seen = new ResizeObserver(() => setWidth(node.offsetWidth)); seen.observe(node); setWidth(node.offsetWidth); return () => seen.disconnect(); }, []);

  // An answer that was read to its end in the open panel does not come up again when it closes.
  useEffect(() => { if (open && answer && phase === "resting") setHidden(answer.id); }, [open, answer, phase]);
  // An answer that nobody sees being written out is done at once, or the phase would never end.
  useEffect(() => { if (phase === "answering" && (!answer?.live || !open && (hidden === answer.id || earlier))) settle(); }, [open, phase, hidden, answer, earlier, settle]);
  // Opening a home folds a whole answer away. One that is still being written stays, and so does one that comes while a home is open.
  useEffect(() => { if (home && answer && phase !== "telling") { settle(); setHidden(answer.id); } }, [home?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // On a phone the keyboard would cover half of the panel, so there it waits for a tap on the field.
  useEffect(() => { if (open && matchMedia("(pointer: fine)").matches) field.current?.focus(); }, [open]);
  // Start typing anywhere and the words land here.
  useEffect(() => {
    if (!version) return;
    const typed = (event: KeyboardEvent) => {
      const on = event.target as HTMLElement;
      if (event.key === "Escape" && open) { event.preventDefault(); close(); return; }
      if (open || event.metaKey || event.ctrlKey || event.altKey || event.key.length !== 1 || event.key === " " || on.closest("input, textarea, select, [role=slider], [role=dialog]:not([data-home])")) return;
      event.preventDefault(); setText(words => words + event.key); setTab("talk"); setOpen(true); field.current?.focus();
    };
    const pressed = (event: PointerEvent) => { if (open && !box.current?.contains(event.target as Node)) setOpen(false); };
    addEventListener("keydown", typed); addEventListener("pointerdown", pressed);
    return () => { removeEventListener("keydown", typed); removeEventListener("pointerdown", pressed); };
  }, [version, open, setOpen, close]);
  // Moving on to the homes folds the answer away. It stays in the conversation.
  useEffect(() => {
    if (open || !answer || hidden === answer.id) return;
    const from = scrollY, moved = () => { if (Math.abs(scrollY - from) > 200) { settle(); setHidden(answer.id); } };
    addEventListener("scroll", moved, { passive: true });
    return () => removeEventListener("scroll", moved);
  }, [answer, hidden, open, settle]);
  if (!version) return null;

  // On a phone two conditions fit when they are short, on the narrowest only one. The rest is a number.
  const letters = [...shown.slice(0, 2).map(c => c.label).join("")].reduce((n, letter) => n + (letter > "\u2e80" ? 1.8 : 1), 0), fits = room.width < 330 || letters > 16 ? 1 : 2;
  const first = shown.slice(0, 4), more = shown.length - first.length, reading = phase === "reading", grown = origin.current;
  const size = open ? { width: room.width, height: room.height, borderRadius: 28 } : { width: width || 320, height: HEIGHT, borderRadius: HEIGHT / 2 };
  return <>
    <div className="pointer-events-none fixed inset-x-0 z-90 flex justify-center px-3" style={{ bottom: `calc(max(${EDGE}px, env(safe-area-inset-bottom)) + ${HEIGHT + 8}px)` }}>
      <AnimatePresence>{!open && answer && !reading && hidden !== answer.id && !earlier && <motion.div key={answer.id} role="status" initial={{ opacity: 0, y: 12, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: .98, transition: { duration: .14 } }} transition={{ type: "spring", visualDuration: .3, bounce: .1 }}
        className="pointer-events-auto relative w-full max-w-[560px] origin-bottom rounded-3xl border border-border-button-default bg-background-primary-default shadow-dropdown"><div className="max-h-[min(56dvh,520px)] overflow-y-auto overscroll-contain p-4">
        <p className="pe-8 text-body-regular text-pretty text-text-primary">{phase === "answering" || phase === "telling" ? <StreamText text={answer.reply.text} caret={false} more={phase === "telling"} onDone={settle}/> : answer.reply.text}</p>
        {phase === "resting" && <><Suggestions turn={answer}/><Offers turn={answer}/><Answers turn={answer}/></>}</div>
        <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} aria-label={t.capsule.hide} className="absolute end-2 top-2 rounded-full bg-transparent text-text-secondary" onClick={() => { settle(); setHidden(answer.id); }}/>
      </motion.div>}</AnimatePresence>
    </div>

    <div className="pointer-events-none fixed inset-x-0 bottom-[max(20px,env(safe-area-inset-bottom))] z-90 flex justify-center">
      <motion.section ref={box} aria-label={t.capsule.label} initial={grown && !still ? { width: grown.width, height: grown.height, borderRadius: 28, y: Math.min(0, grown.bottom - (innerHeight - EDGE)) } : { ...size, opacity: 0 }} animate={{ ...size, y: 0, opacity: 1 }} transition={still ? { duration: 0 } : open ? opening : closing}
        className={cx("pointer-events-auto relative shrink-0 overflow-hidden border border-border-button-default bg-background-primary-default", lifted)}>

        {/* The panel is always here at its full size, so the first frame of opening has nothing to build. */}
        <motion.div inert={!open} initial={false} animate={open ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }} transition={still ? { duration: 0 } : open ? { duration: .26, delay: .07, ease: [.22, 1, .36, 1] } : { duration: .11, ease: "easeOut" }}
          style={{ width: room.width - 2, height: room.height - 2, x: "-50%", contain: "strict", willChange: "opacity, transform" }} className={cx("absolute bottom-0 left-1/2 flex flex-col", !open && "pointer-events-none")}>
          <div className={cx("flex h-14 shrink-0 items-center px-3 md:hidden")}>
            <SegmentedControl aria-label={t.capsule.label} selectedKeys={[tab]} onSelectionChange={keys => { const next = [...keys][0]; if (next) setTab(next as typeof tab); }}><SegmentedControlItem id="talk">{t.capsule.talk}</SegmentedControlItem><SegmentedControlItem id="rules">{t.capsule.rules}</SegmentedControlItem></SegmentedControl>
          </div>
          <Button variant="ghost" size="small" iconOnly leadingIcon={RiArrowDownSLine} aria-label={t.capsule.close} className="absolute end-5 top-3 z-10 rounded-full bg-background-primary-default md:end-6 md:top-4.5" onClick={close}/>
          <div className="min-h-0 flex-1 md:grid md:grid-cols-[minmax(0,1fr)_360px]">
            <div className={cx("relative h-full min-h-0", tab !== "talk" && "max-md:hidden")}><section aria-label={t.capsule.talk} onScroll={talk.onScroll} className="h-full overflow-y-auto overscroll-contain p-5 max-md:pt-2 md:p-6"><Conversation/></section><ScrollFade progress={talk.progress}/></div>
            <div className={cx("relative h-full min-h-0 md:border-s md:border-separator-border", tab !== "rules" && "max-md:hidden")}><section aria-label={t.capsule.rules} inert={reading} onScroll={rules.onScroll} className={cx("h-full overflow-y-auto overscroll-contain p-5 max-md:pt-2 md:p-6", pending?.hand && "pb-20 md:pb-20")}><Conditions/></section><ScrollFade progress={rules.progress}/>
              <AnimatePresence>{pending?.hand && <motion.div key="show" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8, transition: { duration: .12 } }} transition={{ duration: .22, ease: [.22, 1, .36, 1] }} className="absolute inset-x-0 bottom-0 bg-linear-to-t from-background-primary-default from-60% to-transparent p-4 pt-8"><Button className="h-11 w-full rounded-full tabular-nums" onClick={() => show(pending.id)}>{t.capsule.show(count)}</Button></motion.div>}</AnimatePresence></div>
          </div>
          <div className="shrink-0 border-t border-separator-border"><Field ref={field} label={t.capsule.field} placeholder={home ? t.capsule.about(home.title) : t.capsule.placeholder} value={text} onChange={setText} onSubmit={send} market={place} markets={markets} busy={reading}/></div>
        </motion.div>

        <motion.div inert={open} initial={false} animate={{ opacity: open ? 0 : 1 }} transition={still ? { duration: 0 } : open ? { duration: .09 } : { duration: .2, delay: .12 }} style={{ x: "-50%", height: HEIGHT - 2 }} className={cx("absolute bottom-0 left-1/2 w-max max-w-[calc(100vw-26px)]", open && "pointer-events-none")}>
          <div ref={row} className="w-max max-w-full">
            {reading ? <div key="reading" className="condense flex h-13 items-center px-6"><AgentThinking label={doing} showTimer={false}/></div>
            : <div key={pending ? "pending" : "resting"} className="condense flex h-13 max-w-full items-center gap-1 p-1.5">
              <button ref={opener} type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-label={t.capsule.open(t.list(shown.map(c => c.label)) || t.capsule.everything, count)}
                className="flex h-full min-w-0 cursor-pointer items-center gap-3 rounded-full ps-3.5 pe-2.5 text-body-regular text-text-secondary outline-none transition-colors duration-150 hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring">
                <span className="flex min-w-0 items-center gap-2 overflow-hidden whitespace-nowrap">{first.map((chip, i) => <span key={chip.id} className={cx("flex items-center gap-2", i || fits === 1 ? "min-w-0" : "shrink-0", !i && "sm:shrink-0", i >= fits && "hidden sm:flex")}>{i > 0 && <span aria-hidden className="size-[3px] shrink-0 rounded-full bg-foreground-icon-quaternary"/>}<span className={cx("truncate text-text-primary", chip.kind === "budget" && "text-body-medium tabular-nums")}>{chip.label}</span></span>)}
                  {!shown.length && <span className="text-text-primary">{t.capsule.more}</span>}{more > 0 && <span className="hidden shrink-0 sm:inline">+{more}</span>}{shown.length > fits && <span className="shrink-0 sm:hidden">+{shown.length - fits}</span>}</span>
                {!pending && <span className="shrink-0 border-s border-separator-border ps-3 tabular-nums">{t.homes(count)}</span>}
              </button>
              {pending ? <Button className="shrink-0 rounded-full tabular-nums" onClick={() => show(pending.id)}>{t.capsule.show(count)}</Button> : <>
                {earlier && <Button variant="ghost" iconOnly leadingIcon={RiSkipForwardLine} aria-label={t.capsule.latest} title={t.capsule.latest} className="shrink-0 rounded-full bg-transparent text-text-primary" onClick={() => show(latest!.id)}/>}
                <button type="button" tabIndex={-1} aria-hidden onClick={() => setOpen(true)} className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-text-primary text-background-primary-default"><RiSparkling2Line className="size-[18px]"/></button></>}
            </div>}
          </div>
        </motion.div>
        {reading && !open && <ComposerLoader active colors={light} intensity={.55} surface={false} radius={HEIGHT / 2} className="pointer-events-none absolute inset-0">{null}</ComposerLoader>}
      </motion.section>
    </div>
  </>;
}
