"use client";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowUp, Search } from "lucide-react";
import { interpret } from "@/src/catalog/interpret";
import type { Span } from "@/src/catalog/trace";
import { hasWish, toggleWish, type Wish } from "@/src/catalog/wishes";
import { Marked } from "./Marked";

const LIMIT = 350;

/**
 * The one place to say what you want. A copy of the sentence sits under the textarea: it sizes the field and
 * carries the marks, so the text, caret and input method all stay native.
 */
export function Composer({ sentence, spans, cities, pending, wishes, onSubmit }: {
  sentence: string; spans: Span[]; cities: string[]; pending: boolean; wishes: Wish[]; onSubmit: (sentence: string) => void;
}) {
  const [text, setText] = useState(sentence);
  useEffect(() => setText(sentence), [sentence]);
  const form = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [away, setAway] = useState(false);
  const id = useId();
  const marks = useMemo(() => text === sentence ? spans : interpret(new URLSearchParams({ q: text }), cities).spans, [text, sentence, spans, cities]);
  const placeholder = "A city, a size, a budget, and anything that matters to you";

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setAway(!entry.isIntersecting));
    observer.observe(form.current!);
    return () => observer.disconnect();
  }, []);

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = text.replace(/\s+/g, " ").trim();
    if (!next && !sentence) { field.current?.focus(); return; }
    // On a phone the keyboard would cover the answer.
    if (window.matchMedia("(pointer: coarse)").matches) field.current?.blur();
    onSubmit(next);
  }
  function keyDown(event: KeyboardEvent) {
    // Enter also confirms a word in a Chinese or Japanese input method. That Enter is not a search.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    form.current?.requestSubmit();
  }

  return <>
    <form ref={form} className="dh-composer" role="search" action="/" onSubmit={submit} onClick={event => { if (event.target === event.currentTarget) field.current?.focus(); }}>
      <div className="dh-composer-text">
        <div className="dh-composer-copy" aria-hidden="true">{text ? <Marked text={text} spans={marks}/> : placeholder}{"\u200b"}</div>
        <label className="sr-only" htmlFor={id}>Describe the home you want</label>
        <textarea ref={field} id={id} name="q" rows={1} maxLength={LIMIT} autoComplete="off" enterKeyHint="search" placeholder={placeholder}
          aria-describedby={`${id}-understood`} value={text} onChange={event => setText(event.target.value)} onKeyDown={keyDown}/>
        <p className="sr-only" id={`${id}-understood`}>{marks.length > 0 && `Understood: ${marks.map(mark => mark.label).join(", ")}.`}</p>
      </div>
      <div className="dh-composer-actions">
        {text && <button type="button" className="dh-quiet" onClick={() => { setText(""); field.current?.focus(); }}>Clear</button>}
        <button type="submit" className="dh-send" aria-label="Search homes" aria-busy={pending}><ArrowUp size={22} aria-hidden="true"/></button>
      </div>
    </form>
    {wishes.length > 0 && <div className="dh-wishes" role="group" aria-label="Add to your description">
      {wishes.map(({ object, words }) => <button key={object} type="button" aria-pressed={hasWish(text, words)} onClick={() => setText(toggleWish(text, words).slice(0, LIMIT))}>
        <img src={`/objects/${object}.webp`} width={320} height={320} alt=""/><span>{words.charAt(0).toUpperCase() + words.slice(1)}</span>
      </button>)}
    </div>}
    {away && <button type="button" className="dh-dock" onClick={() => field.current?.focus()}><Search size={18} aria-hidden="true"/>{sentence ? "Change search" : "Search"}</button>}
  </>;
}
