import { Fragment, type ReactNode } from "react";

/** Puts elements where a sentence has `<a>…</a>` or `<b>…</b>`, so each language keeps its own word order. */
export function rich(text: string, parts: Record<string, (inside: string) => ReactNode>): ReactNode {
  return text.split(/(<(\w)>.*?<\/\2>)/g).filter((_, i) => i % 3 !== 2).map((piece, i) => {
    const found = /^<(\w)>(.*)<\/\1>$/.exec(piece); return <Fragment key={i}>{found && parts[found[1]] ? parts[found[1]](found[2]) : piece}</Fragment>;
  });
}
