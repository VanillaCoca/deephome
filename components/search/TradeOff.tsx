"use client";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { decide, money } from "@/src/engine";
import type { Ranked } from "@/src/engine/types";
import { useSearch } from "./store";
import { factsOf } from "./words";

const HEIGHT = 300, PAD = { top: 30, right: 16, bottom: 34, left: 40 };
const step = (span: number, count: number) => { const raw = span / count, base = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 2.5, 5, 10].map(k => k * base).find(s => s >= raw)!; };

/**
 * Every home that meets the conditions, by what it costs and how well it fits. The line joins the homes where paying less
 * means getting less. The budget is a line people can drag: the list, the picks and the capsule follow it.
 */
export function TradeOff() {
  const { version, place, decision, change, openHome, pointed, point } = useSearch(), box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720), [dragging, setDragging] = useState<number | null>(null), frame = useRef(0);
  useEffect(() => { const seen = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width)); seen.observe(box.current!); return () => seen.disconnect(); }, []);
  const market = place!.market, budget = version!.brief.budget?.amount;
  const all = useMemo(() => decide({ ...version!.brief, budget: undefined }, place!.homes, place!.market).ranked, [version, place]);
  const chart = useMemo(() => {
    const costs = all.map(r => r.cost.total).sort((a, b) => a - b), fits = all.map(r => r.fit);
    if (costs.length < 3) return;
    const least = costs[0], most = Math.max(costs[Math.floor(costs.length * .97)], (budget ?? 0) * 1.12), gap = (most - least) * .04 || 1, low = Math.max(0, Math.floor((Math.min(...fits) - 4) / 10) * 10), high = Math.min(100, Math.ceil((Math.max(...fits) + 2) / 10) * 10);
    const x0 = least - gap, x1 = most + gap, x = (v: number) => PAD.left + (v - x0) / (x1 - x0) * (width - PAD.left - PAD.right), y = (v: number) => PAD.top + (high - v) / Math.max(1, high - low) * (HEIGHT - PAD.top - PAD.bottom);
    const every = step(x1 - x0, Math.max(3, Math.min(6, width / 130))), ticks = []; for (let t = Math.ceil(x0 / every) * every; t <= x1; t += every) ticks.push(t);
    const rows = []; for (let t = low; t <= high; t += high - low > 50 ? 20 : 10) rows.push(t);
    return { x, y, ticks, rows, value: (px: number) => x0 + (px - PAD.left) / (width - PAD.left - PAD.right) * (x1 - x0), least, most, every, front: all.filter(r => r.frontier).sort((a, b) => a.cost.total - b.cost.total), shown: all.filter(r => r.cost.total <= x1) };
  }, [all, budget, width]);
  const best = decision!.picks[0]?.id, focus = pointed ? all.find(r => r.id === pointed) : undefined;
  if (!chart) return null;
  // The most useful sentence about a budget: where paying more stops helping, or what the next step costs.
  const within = chart.front.filter(r => budget == null || r.cost.total <= budget), top = within.at(-1), next = chart.front.find(r => top && r.cost.total > top.cost.total);
  const lesson = !top ? "" : !next ? `Paying more than ${money(top.cost.total, market)} gets you nothing that fits better today.` : `The next better one costs ${money(next.cost.total - top.cost.total, market)} more a month, for ${next.fit - top.fit} ${next.fit - top.fit === 1 ? "point" : "points"} of fit.`;

  const at = (event: PointerEvent) => event.clientX - box.current!.getBoundingClientRect().left;
  const nearest = (event: PointerEvent): Ranked | undefined => {
    const rect = box.current!.getBoundingClientRect(), px = event.clientX - rect.left, py = event.clientY - rect.top; let found: Ranked | undefined, close = 26;
    for (const r of chart.shown) { const d = Math.hypot(chart.x(r.cost.total) - px, chart.y(r.fit) - py); if (d < close) { close = d; found = r; } }
    return found;
  };
  const setBudget = (value: number) => { const grain = 10 ** Math.max(0, Math.floor(Math.log10(chart.most)) - 2) * 5, amount = Math.round(Math.min(chart.most, Math.max(chart.least, value)) / grain) * grain; change([{ do: "budget", amount, said: "" }], `Up to ${money(amount, market)}`, "budget"); };
  const shownBudget = dragging ?? budget, bx = shownBudget != null ? chart.x(Math.min(chart.most * 1.03, shownBudget)) : null;

  return <figure className="rounded-3xl border border-border-button-default bg-background-primary-default p-4 sm:p-6">
    <figcaption><h2 className="text-title-2-medium text-text-primary">What more money buys</h2><p className="mt-1 text-body-regular text-pretty text-text-secondary">{lesson} Each dot is a home, and the line joins the best for their price.{budget != null && " Drag your budget to see what changes."}</p></figcaption>
    <div ref={box} className="relative mt-5 touch-pan-y select-none" style={{ height: HEIGHT }}
      onPointerMove={event => { if (dragging != null) { const value = chart.value(at(event)); setDragging(value); cancelAnimationFrame(frame.current); frame.current = requestAnimationFrame(() => setBudget(value)); } else if (event.pointerType !== "touch") point(nearest(event)?.id ?? null); }}
      onPointerLeave={() => { if (dragging == null) point(null); }} onPointerUp={() => setDragging(null)} onPointerCancel={() => setDragging(null)}
      onClick={event => { if (dragging == null) { const r = nearest(event as unknown as PointerEvent); if (r) openHome(r.id); } }}>
      <svg width={width} height={HEIGHT} className="block" role="img" aria-label={`${all.length} homes by monthly cost and fit. The list below has the same homes.`}>
        {chart.rows.map(t => <g key={t}><line x1={PAD.left} x2={width - PAD.right} y1={chart.y(t)} y2={chart.y(t)} stroke="var(--color-separator-border)"/><text x={PAD.left - 10} y={chart.y(t) + 4} textAnchor="end" className="fill-text-tertiary text-caption-1-regular tabular-nums">{t}</text></g>)}
        {chart.ticks.map(t => <text key={t} x={chart.x(t)} y={HEIGHT - 10} textAnchor="middle" className="fill-text-tertiary text-caption-1-regular tabular-nums">{money(t, market)}</text>)}
        <text x={PAD.left - 10} y={12} textAnchor="end" className="fill-text-tertiary text-caption-1-regular">Fit</text>
        {chart.shown.filter(r => !r.frontier).map(r => <circle key={r.id} cx={chart.x(r.cost.total)} cy={chart.y(r.fit)} r={4} fill="var(--color-foreground-icon-quaternary)" stroke="var(--color-background-primary-default)" strokeWidth={1.5} opacity={budget != null && r.cost.total > budget ? .45 : 1}/>)}
        <polyline points={chart.front.filter(r => r.cost.total <= chart.most * 1.04).map(r => `${chart.x(r.cost.total)},${chart.y(r.fit)}`).join(" ")} fill="none" stroke="var(--color-text-primary)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round"/>
        {chart.front.filter(r => r.cost.total <= chart.most * 1.04).map(r => <circle key={r.id} cx={chart.x(r.cost.total)} cy={chart.y(r.fit)} r={r.id === best ? 7 : 4.5} fill={r.id === best ? "var(--color-mint)" : "var(--color-text-primary)"} stroke={r.id === best ? "var(--color-text-primary)" : "var(--color-background-primary-default)"} strokeWidth={2}/>)}
        {focus && focus.id !== best && focus.cost.total <= chart.most * 1.04 && <circle cx={chart.x(focus.cost.total)} cy={chart.y(focus.fit)} r={6.5} fill="var(--color-background-primary-default)" stroke="var(--color-text-primary)" strokeWidth={2}/>}
        {bx != null && <line x1={bx} x2={bx} y1={PAD.top - 6} y2={HEIGHT - PAD.bottom} stroke="var(--color-text-secondary)" strokeWidth={1.5} strokeDasharray="6 4"/>}
      </svg>
      {bx != null && <div role="slider" tabIndex={0} aria-label="Budget" aria-valuemin={Math.round(chart.least)} aria-valuemax={Math.round(chart.most)} aria-valuenow={Math.round(shownBudget!)} aria-valuetext={money(shownBudget!, market)}
        onPointerDown={event => { event.preventDefault(); event.currentTarget.parentElement!.setPointerCapture(event.pointerId); setDragging(budget!); }} onClick={event => event.stopPropagation()}
        onKeyDown={event => { const by = event.key === "ArrowRight" || event.key === "ArrowUp" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowDown" ? -1 : 0; if (by) { event.preventDefault(); setBudget(budget! + by * chart.every / 5); } }}
        className="absolute top-0 flex h-[calc(100%-34px)] w-11 -translate-x-1/2 cursor-ew-resize touch-none flex-col items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring" style={{ left: bx }}>
        <span className="-mt-1 rounded-full bg-text-primary px-2.5 py-1 text-caption-1-medium whitespace-nowrap text-background-primary-default tabular-nums shadow-md">{money(shownBudget!, market)}</span>
      </div>}
      {focus && dragging == null && focus.cost.total <= chart.most * 1.04 && (() => { const home = place!.byId.get(focus.id)!, left = chart.x(focus.cost.total) > width - 240; return <div className="pointer-events-none absolute z-10 w-56 rounded-xl border border-border-button-default bg-background-primary-default p-3 shadow-dropdown" style={{ top: Math.min(HEIGHT - 110, Math.max(0, chart.y(focus.fit) - 40)), left: chart.x(focus.cost.total) + (left ? -240 : 14) }}>
        <p className="truncate text-body-medium text-text-primary">{home.title}</p><p className="truncate text-caption-1-regular text-text-secondary">{home.area}</p><p className="mt-1.5 text-caption-1-regular text-text-secondary tabular-nums">{money(focus.cost.total, market)} a month, fit {focus.fit}</p><p className="truncate text-caption-1-regular text-text-tertiary">{factsOf(home, market).join(", ")}</p></div>; })()}
    </div>
  </figure>;
}
