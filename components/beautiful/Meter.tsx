/* From Beautiful UI (https://www.beautifului.dev), RecommendationCard, MIT License, Copyright (c) 2026 Shane Levine. One ink instead of a tone. */

/** Three bars: how much something counts. */
export function Meter({ signal }: { signal: number }) {
  return (
    <span aria-hidden className="flex items-end gap-0.5">
      {[0, 1, 2].map((bar) => (
        <span
          key={bar}
          className="w-1 rounded-full transition-colors duration-300"
          style={{ height: 10, background: bar < signal ? "var(--ink)" : "var(--color-line-strong)" }}
        />
      ))}
    </span>
  );
}
