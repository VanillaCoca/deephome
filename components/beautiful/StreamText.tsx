"use client";
/* From Beautiful UI (https://www.beautifului.dev), MIT License, Copyright (c) 2026 Shane Levine. Colours follow BoardUI's tokens. */

import { useEffect, useRef, useState } from "react";

/* ─────────────────────────────────────────────────────────
 * STREAM TEXT — reusable streaming primitive
 * Reveals characters quickly (fast, like a real token stream);
 * the leading edge resolves out of a soft blur, and the caret
 * stays solid while streaming, then blinks once the text
 * settles. Inherits typography from its context, so it drops
 * into any text surface (Selection Actions, chat, etc.).
 * ───────────────────────────────────────────────────────── */

export function StreamText({
  text,
  charsPerTick = 2,
  tickMs = 9,
  blurTail = 6,
  caret = true,
  more = false,
  className,
  onProgress,
  onDone,
}: {
  text: string;
  /** the text is still being written: what is shown stays, the rest follows, and it is not done yet */
  more?: boolean;
  /** characters revealed per tick — higher is faster */
  charsPerTick?: number;
  /** interval between reveals, ms */
  tickMs?: number;
  /** how many trailing characters carry the soft blur edge */
  blurTail?: number;
  /** render the caret (solid while streaming, blinks once idle) */
  caret?: boolean;
  className?: string;
  /** fires each tick — useful for re-anchoring UI to reflowing text */
  onProgress?: () => void;
  /** fires once the full string is shown */
  onDone?: () => void;
}) {
  const [count, setCount] = useState(0);
  const shownRef = useRef({ text: "", count: 0 });
  const onProgressRef = useRef(onProgress);
  const onDoneRef = useRef(onDone);
  onProgressRef.current = onProgress;
  onDoneRef.current = onDone;

  useEffect(() => {
    // A text that only grew goes on where it was. Another one starts from the beginning.
    const before = shownRef.current;
    let i = text.startsWith(before.text) ? before.count : 0;
    shownRef.current = { text, count: i };
    setCount(i);
    const id = setInterval(() => {
      i = Math.min(i + charsPerTick, text.length);
      shownRef.current.count = i;
      setCount(i);
      onProgressRef.current?.();
      if (i >= text.length) {
        clearInterval(id);
        if (!more) onDoneRef.current?.();
      }
    }, tickMs);
    return () => clearInterval(id);
  }, [text, more, charsPerTick, tickMs]);

  const streaming = count < text.length;
  const shown = text.slice(0, count);
  const split = streaming ? Math.max(0, shown.length - blurTail) : shown.length;

  return (
    <span className={className}>
      {shown.slice(0, split)}
      {split < shown.length && (
        <span className="stream-tail">{shown.slice(split)}</span>
      )}
      {caret && (
        <span
          aria-hidden
          className={`stream-caret${streaming ? " is-streaming" : ""}`}
        />
      )}
    </span>
  );
}
