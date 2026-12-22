"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { RiArrowDownSLine, RiArrowGoBackLine, RiCloseLine, RiSparkling2Line } from "@remixicon/react";
import { AgentThinking } from "@/components/application/agent-thinking/agent-thinking";
import { ComposerLoader } from "@/components/application/composer-loader/composer-loader";
import { StreamText } from "@/components/beautiful/StreamText";
import { Button } from "@/components/base/buttons/button";
import { chips } from "@/src/engine";
import { cx } from "@/utils/cx";
import { Conditions } from "./Conditions";
import { Conversation, Offers } from "./Conversation";
import { Field, type FieldHandle } from "./Field";
import { ScrollFade, useScrollFade } from "@/components/foundations/scroll-fade/scroll-fade";
import { useSearch, type Turn } from "./store";
import { plural } from "./words";

const spring = { type: "spring", stiffness: 420, damping: 38 } as const;
const lifted = "shadow-[0_2px_6px_#0000000a,0_16px_48px_-8px_#00000029]";
const light: [string, string, string, string] = ["#111111", "#8c8c8c", "#9deacb", "#111111"];

/** Always there, always short. It rests as the conditions that matter most, works, answers, and opens into everything. */
export function Capsule() {
  const { version, versions, latest, decision, market, markets, phase, doing, turns, say, go, settle, open, setOpen, home } = useSearch();
  const talk = useScrollFade(), rules = useScrollFade(), [text, setText] = useState(""), [hidden, setHidden] = useState<string | null>(null), field = useRef<FieldHandle>(null), box = useRef<HTMLElement>(null);
  // What everybody wants a little of is counted, but it is not theirs, so the capsule leaves it out.
  const shown = useMemo(() => version ? chips({ ...version.brief, aims: version.brief.aims.filter(aim => aim.said) }, market) : [], [version, market]);
  const answer = turns.at(-1)?.kind === "reply" ? turns.at(-1) as Extract<Turn, { kind: "reply" }> : undefined, earlier = version && latest && version.id !== latest.id;
  const send = () => { const words = text; setText(""); setOpen(false); setHidden(null); void say(words); };

  useEffect(() => { if (open) field.current?.focus(); }, [open]);
  // Start typing anywhere and the words land here.
  useEffect(() => {
    const typed = (event: KeyboardEvent) => {
      const on = event.target as HTMLElement;
      if (event.key === "Escape" && open) { setOpen(false); return; }
      if (open || event.metaKey || event.ctrlKey || event.altKey || event.key.length !== 1 || event.key === " " || on.closest("input, textarea, select, [role=slider], [role=dialog] input")) return;
      event.preventDefault(); setText(words => words + event.key); setOpen(true);
    };
    const pressed = (event: PointerEvent) => { if (open && !box.current?.contains(event.target as Node)) setOpen(false); };
    addEventListener("keydown", typed); addEventListener("pointerdown", pressed);
    return () => { removeEventListener("keydown", typed); removeEventListener("pointerdown", pressed); };
  }, [open, setOpen]);
  // Moving on to the homes folds the answer away. It stays in the conversation.
  useEffect(() => {
    if (open || !answer || hidden === answer.id) return;
    const from = scrollY, moved = () => { if (Math.abs(scrollY - from) > 200) { settle(); setHidden(answer.id); } };
    addEventListener("scroll", moved, { passive: true });
    return () => removeEventListener("scroll", moved);
  }, [answer, hidden, open, settle]);
  if (!version) return null;

  const first = shown.slice(0, 4), more = shown.length - first.length;
  return <div className="pointer-events-none fixed inset-x-0 bottom-0 z-90 flex flex-col items-center gap-2 px-3 pb-[max(20px,env(safe-area-inset-bottom))]">
    <AnimatePresence>{!open && answer && phase !== "reading" && hidden !== answer.id && !earlier && <motion.div key={answer.id} role="status" initial={{ opacity: 0, y: 12, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: .98, transition: { duration: .14 } }} transition={spring}
      className="pointer-events-auto relative w-full max-w-[560px] rounded-3xl border border-border-button-default bg-background-primary-default p-4 pe-12 shadow-dropdown">
      <p className="text-body-regular text-pretty text-text-primary">{phase === "answering" ? <StreamText text={answer.reply.text} caret={false} onDone={settle}/> : answer.reply.text}</p>
      {phase !== "answering" && <Offers turn={answer}/>}
      <Button variant="ghost" size="small" iconOnly leadingIcon={RiCloseLine} aria-label="Hide this answer" className="absolute end-2 top-2 rounded-full bg-transparent text-text-secondary" onClick={() => { settle(); setHidden(answer.id); }}/>
    </motion.div>}</AnimatePresence>

    {/* The panel grows out of the capsule's place and leaves faster than it came. */}
    <AnimatePresence>{open && <motion.section ref={box} key="panel" aria-label="Your search" initial={{ opacity: 0, y: 16, scale: .97, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, y: 10, scale: .985, transition: { duration: .13, ease: "easeOut" } }} transition={{ duration: .26, ease: [.22, 1, .36, 1] }}
      className={cx("pointer-events-auto absolute bottom-[max(20px,env(safe-area-inset-bottom))] flex max-h-[min(80dvh,640px)] w-[min(920px,calc(100vw-24px))] origin-bottom flex-col overflow-hidden rounded-[28px] border border-border-button-default bg-background-primary-default md:h-[min(80dvh,640px)]", lifted)}>
      <Button variant="ghost" size="small" iconOnly leadingIcon={RiArrowDownSLine} aria-label="Close" className="absolute end-3 top-3 z-10 rounded-full bg-transparent" onClick={() => setOpen(false)}/>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain md:grid md:grid-cols-[minmax(0,1fr)_360px] md:overflow-hidden">
        <div className="relative order-2 border-t border-separator-border md:order-1 md:min-h-0 md:border-t-0"><section aria-label="Conversation" onScroll={talk.onScroll} className="p-5 md:h-full md:overflow-y-auto md:overscroll-contain md:p-6"><Conversation/></section><ScrollFade progress={talk.progress} className="max-md:hidden"/></div>
        <div className="relative order-1 md:order-2 md:min-h-0 md:border-s md:border-separator-border"><section aria-label="Conditions in use" onScroll={rules.onScroll} className="p-5 md:h-full md:overflow-y-auto md:overscroll-contain md:p-6"><Conditions/></section><ScrollFade progress={rules.progress} className="max-md:hidden"/></div>
      </div>
      <div className="border-t border-separator-border"><Field ref={field} label="Say what to change" placeholder={home ? `Ask about ${home.title}, or change anything` : "Change anything, or say more"} value={text} onChange={setText} onSubmit={send} market={market} markets={markets} busy={phase === "reading"}/></div>
    </motion.section>}</AnimatePresence>

    <motion.section layout layoutId="capsule" transition={spring} style={{ borderRadius: 26 }} aria-label="Your search" animate={{ opacity: open ? 0 : 1 }} inert={open}
      className={cx("pointer-events-auto max-w-full overflow-hidden border border-border-button-default bg-background-primary-default", lifted, open && "pointer-events-none")}>
      {earlier ? <motion.div key="earlier" layout="position" className="flex items-center gap-3 p-1.5 ps-5"><span className="text-body-regular text-text-secondary">Search {versions.indexOf(version) + 1} of {versions.length}</span><button type="button" onClick={() => setOpen(true)} className="cursor-pointer rounded-md text-body-medium text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring">Go on from here</button><Button size="medium" leadingIcon={RiArrowGoBackLine} className="rounded-full" onClick={() => go(latest!.id)}>Latest</Button></motion.div>
      : phase === "reading" ? <motion.div key="reading" layout="position"><ComposerLoader active colors={light} intensity={.55} surface={false} radius={26}><div className="flex h-13 items-center px-6"><AgentThinking label={doing} showTimer={false}/></div></ComposerLoader></motion.div>
      : <motion.button key="resting" layout="position" type="button" onClick={() => setOpen(true)} aria-expanded={false} aria-label={`Your search: ${shown.map(c => c.label).join(", ") || "everything"}. ${plural(decision?.ranked.length ?? 0, "home")}. Open to change it`}
        className="flex h-13 max-w-full cursor-pointer items-center gap-3 ps-5 pe-2 text-body-regular text-text-secondary outline-none transition-colors duration-150 hover:bg-background-primary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-inset">
        <span className="flex min-w-0 items-center gap-2 overflow-hidden whitespace-nowrap">{first.map((chip, i) => <span key={chip.id} className={cx("flex items-center gap-2", i > 1 && "hidden sm:flex")}>{i > 0 && <span aria-hidden className="size-[3px] shrink-0 rounded-full bg-foreground-icon-quaternary"/>}<span className={cx("truncate", chip.kind === "budget" ? "text-body-medium text-text-primary tabular-nums" : "text-text-primary")}>{chip.label}</span></span>)}
          {!shown.length && <span className="text-text-primary">Say more, or set a budget</span>}{more > 0 && <span className="hidden sm:inline">+{more}</span>}{shown.length > 2 && <span className="sm:hidden">+{shown.length - 2}</span>}</span>
        <span className="shrink-0 border-s border-separator-border ps-3 tabular-nums">{plural(decision?.ranked.length ?? 0, "home")}</span>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-text-primary text-background-primary-default"><RiSparkling2Line aria-hidden className="size-[18px]"/></span>
      </motion.button>}
    </motion.section>
  </div>;
}
