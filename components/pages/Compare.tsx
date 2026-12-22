"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { RiArrowLeftLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Plan } from "@/components/plan/Plan";
import { sizeLabel } from "@/src/engine";
import type { Home, Market } from "@/src/engine/types";
import { cx } from "@/utils/cx";
import { costOf, givenOut, placeName, sunOf } from "./facts";
import type { Found } from "./homes";

const unknown = <span className="text-text-secondary">Not known</span>;
const Under = ({ children }: { children: ReactNode }) => <span className="mt-0.5 block text-caption-1-regular text-pretty text-text-secondary">{children}</span>;
const rows: [label: string, value: (home: Home, market: Market) => ReactNode][] = [
  ["Cost", (home, market) => { const { main, unit, parts } = costOf(home, market); return <><span className="text-headline-medium">{main}</span> <span className="block text-text-secondary sm:inline">{unit}</span>{parts.length > 0 && <Under>{parts.join(". ")}</Under>}</>; }],
  ["Size", (home, market) => home.size == null && home.rooms == null ? unknown : <>{home.size == null ? unknown : sizeLabel(home.size, market)}{home.rooms != null && <Under>{home.rooms === 0 ? "Studio" : `${home.rooms} ${market.counts === "rooms" ? "room" : "bedroom"}${home.rooms === 1 ? "" : "s"}`}</Under>}</>],
  ["Floor", home => home.floor == null ? unknown : <>{home.floor <= 0 ? "Street level" : home.floor}{home.floors ? ` of ${home.floors}` : ""}{home.features.lift != null && <Under>{home.features.lift ? "With a lift" : "No lift"}</Under>}</>],
  ["Sun in March", home => sunOf(home) ?? unknown],
  ["To the centre", (home, market) => home.place.transit ? <>{home.place.transit.toCentre} min<Under>to {market.centre.name}</Under></> : unknown],
  ["How it is given out", (home, market) => { const [way, ...more] = givenOut(home, market); return <>{way}{more.map(line => <Under key={line}>{line}</Under>)}</>; }],
];

/** Two or three homes in columns. Each fact has its own line across, so three still fit on a phone. */
export function Compare({ homes, markets, onClose }: { homes: Found[]; markets: Record<string, Market>; onClose: () => void }) {
  const list = homes.map(({ home, plan }) => ({ home: home!, plan, market: markets[home!.market] })), mixed = new Set(list.map(({ market }) => market.id)).size > 1;
  return <>
    <Button variant="secondary" leadingIcon={RiArrowLeftLine} className="mt-5 rounded-full px-3" onClick={onClose}>All saved homes</Button>
    <table className={cx("mt-8 w-full table-fixed text-start text-body-regular text-text-primary", list.length === 2 && "max-w-[860px]")}>
      <thead><tr>{list.map(({ home, plan, market }) => <th key={home.id} scope="col" className="pe-3 pb-5 text-start align-top font-normal sm:pe-6">
        {list.some(x => x.plan) && <div className="mb-4 aspect-square overflow-hidden rounded-2xl border border-border-button-default bg-background-secondary-default sm:aspect-[4/3] sm:rounded-3xl">{plan && <Plan plan={plan}/>}</div>}
        <Link href={`/home/${encodeURIComponent(home.id)}`} className="rounded-sm text-body-medium break-words underline-offset-3 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring sm:text-title-3-medium">{home.title}</Link>
        <Under>{mixed ? `${home.area}, ${placeName(market)}` : home.area}</Under>
      </th>)}</tr></thead>
      {rows.map(([label, value]) => <tbody key={label} className="border-t border-separator-border">
        <tr><th scope="rowgroup" colSpan={list.length} className="pt-4 text-start text-caption-1-regular text-text-secondary">{label}</th></tr>
        <tr>{list.map(({ home, market }) => <td key={home.id} className="pe-3 pt-1 pb-4 align-top break-words tabular-nums sm:pe-6">{value(home, market)}</td>)}</tr>
      </tbody>)}
    </table>
    <p className="mt-6 max-w-[64ch] text-caption-1-regular text-pretty text-text-secondary">Sun is for a clear day and runs from the darkest side of the building to the brightest, because publishers rarely say which side the home is on. <Link href="/sources#sun" className="underline underline-offset-2 hover:text-text-primary">How we calculate</Link></p>
  </>;
}
