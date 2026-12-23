"use client";
import { useMemo } from "react";
import type { Home, Plan as PlanData } from "@/src/engine/types";
import { corners, sidesOf } from "@/src/sun";
import { cx } from "@/utils/cx";
import { Plan } from "./Plan";

/** A home's own building with the hours of sun written on each side: why the side counts for more than the glass. */
export function Sides({ home, plan, className, caption, read, write = h => h.toFixed(1) }: { home: Home; plan: PlanData; className?: string; caption: string; read: (azimuth: number, hours: string) => string; write?: (hours: number) => string }) {
  const { labels, view, centre } = useMemo(() => {
    const sides = sidesOf(plan).map(side => ({ azimuth: side.azimuth, hours: home.place.sun?.sides.find(s => s.azimuth === side.azimuth)?.march })).filter(s => s.hours != null);
    // Each number stands outside the building, in the direction its side looks. Two sides never look the same way, so no two numbers meet.
    const points = corners(plan.buildings[plan.home].p), ends = [0, 1].map(k => [Math.min(...points.map(p => p[k])), Math.max(...points.map(p => p[k]))]), middle = ends.map(([a, b]) => (a + b) / 2);
    // The building fills about half of the picture and stands in its middle, as far as the 220 m clip allows.
    const view = Math.min(200, Math.max(80, Math.max(...ends.map(([a, b]) => b - a)) * .21)), half = view * 5, out = half * .14, centre = middle.map(v => Math.max(half - 1100, Math.min(1100 - half, v))) as [number, number];
    const outside = (azimuth: number) => { const way = [Math.sin(azimuth * Math.PI / 180), Math.cos(azimuth * Math.PI / 180)], far = out + Math.max(...points.map(([x, y]) => (x - middle[0]) * way[0] + (y - middle[1]) * way[1])); return [middle[0] + way[0] * far, middle[1] + way[1] * far]; };
    const keep = (v: number) => Math.min(88, Math.max(12, v)), most = Math.max(...sides.map(s => s.hours!));
    return { view, centre, labels: sides.map(({ azimuth, hours }) => { const [x, y] = outside(azimuth); return { azimuth, hours: hours!, best: hours === most, left: keep(50 + (x - centre[0]) / half * 50), top: keep(50 - (y - centre[1]) / half * 50) }; }) };
  }, [home, plan]);
  return <figure className={className}>
    <div className="relative aspect-square overflow-hidden rounded-2xl border border-border-button-default"><Plan plan={plan} view={view} centre={centre}/>
      {labels.map(l => <span key={l.azimuth} aria-hidden className={cx("absolute -translate-1/2 rounded-full px-2 py-0.5 text-caption-1-medium whitespace-nowrap tabular-nums shadow-sm", l.best ? "bg-text-primary text-background-primary-default" : "bg-background-primary-default text-text-primary")} style={{ left: `${l.left}%`, top: `${l.top}%` }}>{write(l.hours)} h</span>)}
    </div>
    <figcaption className="mt-2 text-caption-1-regular text-text-secondary">{caption}<span className="sr-only"> {labels.map(l => read(l.azimuth, write(l.hours))).join(", ")}</span></figcaption>
  </figure>;
}
