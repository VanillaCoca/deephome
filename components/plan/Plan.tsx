"use client";
import { useMemo } from "react";
import type { Plan as PlanData } from "@/src/engine/types";
import { corners, litSides, shadowsOf, sunAt, type Point, type SunPosition } from "@/src/sun";
import { cx } from "@/utils/cx";

const line = (points: Point[], close = true) => "M" + points.map(([x, y]) => `${Math.round(x)} ${Math.round(-y)}`).join("L") + (close ? "Z" : "");
const outline = (p: number[], close = true) => line(corners(p), close);
/** Ten in the morning on 21 March, local solar time: the light every small plan is drawn in. */
export const stillSun = (plan: PlanData): SunPosition => sunAt(plan.at, new Date(Date.UTC(2026, 2, 21, 10) - plan.at[1] * 240_000));

/**
 * The real buildings around a home, black on white, with its own building in mint. `view` is how much of the 220 m clip
 * to show, in metres, and `centre` what stands in the middle, in decimetres from the home's own coordinate. With `sun` the shadows follow it; `floor` lights the sides that get sun up there.
 */
export function Plan({ plan, sun, floor, view = 150, centre = [0, 0], className, label }: { plan: PlanData; sun?: SunPosition; floor?: number | null; view?: number; centre?: Point; className?: string; label?: string }) {
  const still = useMemo(() => ({
    green: plan.green.map(p => outline(p)).join(""), water: plan.water.map(p => outline(p)).join(""),
    major: plan.roads.filter(r => r.k === "major").map(r => outline(r.p, false)).join(""), minor: plan.roads.filter(r => r.k === "minor").map(r => outline(r.p, false)).join(""),
    rail: plan.roads.filter(r => r.k === "rail").map(r => outline(r.p, false)).join(""),
    others: plan.buildings.filter((_, i) => i !== plan.home).map(b => outline(b.p)).join(""), home: outline(plan.buildings[plan.home].p),
  }), [plan]);
  const now = useMemo(() => sun ?? stillSun(plan), [plan, sun]);
  const shadows = useMemo(() => shadowsOf(plan, now).map(patch => line(patch)).join(""), [plan, now]);
  const lit = useMemo(() => floor == null || !sun ? "" : litSides(plan, floor, now).map(side => side.at.filter((_, i) => i % 3 !== 1)).flatMap(ends => ends.length > 1 ? Array.from({ length: ends.length / 2 }, (_, i) => line([ends[2 * i], ends[2 * i + 1]], false)) : []).join(""), [plan, now, floor, sun]);
  const half = view * 5, night = now.altitude <= .5;
  return <svg className={cx("block size-full bg-(--plan-ground)", className)} viewBox={`${centre[0] - half} ${-centre[1] - half} ${2 * half} ${2 * half}`} preserveAspectRatio="xMidYMid slice" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    <path d={still.green} fill="var(--plan-green)"/><path d={still.water} fill="var(--plan-water)"/>
    <g fill="none" stroke="var(--plan-line)" strokeLinejoin="round"><path d={still.minor} strokeWidth={view * .05}/><path d={still.major} strokeWidth={view * .1}/><path d={still.rail} strokeWidth={view * .05} strokeDasharray={`${view * .16} ${view * .1}`} stroke="var(--color-foreground-icon-quaternary)"/></g>
    <path d={shadows} fill="var(--plan-shadow)" fillRule="nonzero" style={{ opacity: "var(--plan-shade, 1)" }}/>
    <path d={still.others} fill="var(--plan-building)"/>
    <path d={still.home} fill="var(--plan-home)" stroke="var(--plan-ground)" strokeWidth={view * .035} paintOrder="stroke"/>
    {lit && <path d={lit} fill="none" stroke="var(--plan-edge)" strokeWidth={view * .075} strokeLinecap="round"/>}
    {night && <rect x={centre[0] - half} y={-centre[1] - half} width={2 * half} height={2 * half} fill="var(--color-black)" opacity={.18}/>}
  </svg>;
}
