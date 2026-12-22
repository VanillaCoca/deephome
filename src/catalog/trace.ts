/**
 * The interpreter rewrites a sentence many times before it understands it: accents go, French and Chinese
 * phrases become English ones, matched words are taken out. `Traced` does those rewrites and remembers, for
 * every character that is left, which part of the person's own sentence it came from.
 */
export const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’']/g, "").replace(/[‑–—-]/g, " ");

export type Range = [start: number, end: number];

/** Words the interpreter understood. `start` and `end` index the sentence exactly as it was typed. */
export interface Span { start: number; end: number; label: string; key: string }

const edge = /[\s,.;:!?，。、；：！？]/;

export class Traced {
  private constructor(readonly source: string, readonly text: string, private readonly origins: (Range | null)[]) {}

  /** `text` is always exactly `normalize(source)`. */
  static normalized(source: string) {
    const whole = normalize(source);
    const origins: Range[] = [];
    let text = "";
    let at = 0;
    for (const letter of source) {
      const piece = normalize(letter);
      const last = origins[origins.length - 1];
      if (!piece && last && /\p{M}/u.test(letter)) last[1] = at + letter.length;
      for (let i = 0; i < piece.length; i++) origins.push([at, at + letter.length]);
      text += piece;
      at += letter.length;
    }
    // A few letters change with their neighbours (a final sigma). Then no position is certain, so none is kept.
    return new Traced(source, whole, text === whole ? origins : Array.from(whole, () => null));
  }

  /** Put other words in place of a match. They still point at what was typed. */
  reword(pattern: RegExp, words: string | ((match: RegExpMatchArray) => string)) {
    return this.edit(pattern, match => {
      const typed = this.origins.slice(match.index!, match.index! + match[0].length).filter(Boolean) as Range[];
      const origin: Range | null = typed.length ? [Math.min(...typed.map(r => r[0])), Math.max(...typed.map(r => r[1]))] : null;
      return [typeof words === "string" ? words : words(match), origin];
    });
  }

  /** Take a match out, so that nothing later can claim the same words. */
  take(pattern: RegExp, onMatch?: (match: RegExpMatchArray, ranges: Range[]) => void) {
    return this.edit(pattern, match => {
      onMatch?.(match, this.ranges(match.index!, match.index! + match[0].length));
      return [" ", null];
    });
  }

  cut(start: number, end: number) { return this.splice([[start, end, " ", null]]); }

  append(text: string) {
    return new Traced(this.source, this.text + text, [...this.origins, ...Array.from({ length: text.length }, () => null)]);
  }

  /** Where the characters from `start` to `end` were typed. Two ranges when other words stood in between. */
  ranges(start: number, end: number): Range[] {
    const typed = this.origins.slice(start, end)
      .filter((range, i): range is Range => range !== null && /\S/.test(this.text[start + i]))
      .sort((a, b) => a[0] - b[0]);
    const merged: Range[] = [];
    for (const [from, to] of typed) {
      const last = merged[merged.length - 1];
      if (last && /^[\s'’‑–—-]*$/.test(this.source.slice(last[1], from))) last[1] = Math.max(last[1], to);
      else merged.push([from, to]);
    }
    return merged.map(([from, to]): Range => {
      while (from < to && edge.test(this.source[from])) from++;
      while (to > from && edge.test(this.source[to - 1])) to--;
      return [from, to];
    }).filter(([from, to]) => from < to);
  }

  private edit(pattern: RegExp, by: (match: RegExpMatchArray) => [string, Range | null]) {
    const first = pattern.global ? null : this.text.match(pattern);
    const matches = pattern.global ? [...this.text.matchAll(pattern)] : first ? [first] : [];
    return this.splice(matches.map(match => [match.index!, match.index! + match[0].length, ...by(match)]));
  }

  private splice(edits: [start: number, end: number, words: string, origin: Range | null][]) {
    if (!edits.length) return this;
    let text = "";
    const origins: (Range | null)[] = [];
    let at = 0;
    for (const [start, end, words, origin] of edits) {
      text += this.text.slice(at, start) + words;
      origins.push(...this.origins.slice(at, start), ...Array.from({ length: words.length }, () => origin));
      at = end;
    }
    return new Traced(this.source, text + this.text.slice(at), [...origins, ...this.origins.slice(at)]);
  }
}

/** In reading order. Where two conditions claim the same words, only the first keeps them. */
export function inOrder(spans: Span[]) {
  const sorted = [...spans].sort((a, b) => a.start - b.start || b.end - a.end);
  let reached = 0;
  return sorted.filter(span => {
    if (span.start < reached) return false;
    reached = span.end;
    return true;
  });
}
