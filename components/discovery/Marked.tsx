import type { ReactNode } from "react";
import type { Span } from "@/src/catalog/trace";

const tall = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

/** A sentence with the words DeepHome understood set on mint. */
export function Marked({ text, spans }: { text: string; spans: Pick<Span, "start" | "end" | "label">[] }) {
  const parts: ReactNode[] = [];
  const seen = new Map<string, number>();
  let at = 0;
  for (const { start, end, label } of spans) {
    // Keyed by meaning, so a mark stays put while the words around it are typed.
    const nth = (seen.get(label) ?? 0) + 1;
    seen.set(label, nth);
    const words = text.slice(start, end);
    parts.push(text.slice(at, start), <mark className={tall.test(words) ? "dh-mark dh-mark-tall" : "dh-mark"} key={`${label} ${nth}`}>{words}</mark>);
    at = end;
  }
  return <>{parts}{text.slice(at)}</>;
}
