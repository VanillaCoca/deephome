"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { RiArrowLeftLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Plan } from "@/components/plan/Plan";
import { useText } from "@/components/preferences/Language";
import { givenOut, homeFacts } from "@/src/engine";
import type { Home, Market } from "@/src/engine/types";
import type { Lang } from "@/src/i18n";
import { cx } from "@/utils/cx";
import type { Messages } from "@/src/messages";
import { rich } from "@/src/messages/rich";
import { costOf, placeName, sunOf } from "./facts";
import type { Found } from "./homes";

type T = Messages & { lang: Lang };
const Under = ({ children }: { children: ReactNode }) => <span className="mt-0.5 block text-caption-1-regular text-pretty text-text-secondary">{children}</span>;
const rows: [label: keyof Messages["saved"]["rows"], value: (home: Home, market: Market, t: T) => ReactNode | undefined][] = [
  ["cost", (home, market, t) => { const { main, unit, parts } = costOf(home, market, t.lang); return <><span className="text-headline-medium">{main}</span> <span className="block text-text-secondary sm:inline">{unit}</span>{parts.length > 0 && <Under>{t.list(parts)}</Under>}</>; }],
  ["size", (home, market, t) => { const [main, ...more] = homeFacts({ ...home, floor: undefined }, market, t.lang); return main && <>{main}{more.map(line => <Under key={line}>{line}</Under>)}</>; }],
  ["floor", (home, _, { saved: t }) => home.floor != null && <>{home.floor <= 0 ? t.street : t.floors(home.floor, home.floors ?? undefined)}{home.features.lift != null && <Under>{home.features.lift ? t.lift : t.noLift}</Under>}</>],
  ["sun", (home, _, t) => sunOf(home, t.lang)],
  ["centre", (home, market, t) => home.place.transit && <>{t.home.minutes(home.place.transit.toCentre)}<Under>{market.centre.name}</Under></>],
  ["given", (home, market, t) => { const [way, ...more] = givenOut(home, market, t.lang); return <>{way}{more.map(line => <Under key={line}>{line}</Under>)}</>; }],
];

/** Two or three homes in columns. Each fact has its own line across, so three still fit on a phone. */
export function Compare({ homes, markets, onClose }: { homes: Found[]; markets: Record<string, Market>; onClose: () => void }) {
  const t = useText(), list = homes.map(({ home, plan }) => ({ home: home!, plan, market: markets[home!.market] })), mixed = new Set(list.map(({ market }) => market.id)).size > 1;
  return <>
    <Button variant="secondary" leadingIcon={RiArrowLeftLine} className="mt-5 rounded-full px-3" onClick={onClose}>{t.saved.back}</Button>
    <table className={cx("mt-8 w-full table-fixed text-start text-body-regular text-text-primary", list.length === 2 && "max-w-[860px]")}>
      <thead><tr>{list.map(({ home, plan, market }) => <th key={home.id} scope="col" className="pe-3 pb-5 text-start align-top font-normal sm:pe-6">
        {list.some(x => x.plan) && <div className="mb-4 aspect-square overflow-hidden rounded-2xl border border-border-button-default bg-background-secondary-default sm:aspect-[4/3] sm:rounded-3xl">{plan && <Plan plan={plan}/>}</div>}
        <Link href={`/home/${encodeURIComponent(home.id)}`} className="rounded-sm text-body-medium break-words underline-offset-3 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring sm:text-title-3-medium">{home.title}</Link>
        <Under>{mixed ? t.list([home.area, placeName(market, t.lang)]) : home.area}</Under>
      </th>)}</tr></thead>
      {rows.map(([label, value]) => <tbody key={label} className="border-t border-separator-border">
        <tr><th scope="rowgroup" colSpan={list.length} className="pt-4 text-start text-caption-1-regular text-text-secondary">{t.saved.rows[label]}</th></tr>
        <tr>{list.map(({ home, market }) => <td key={home.id} className="pe-3 pt-1 pb-4 align-top break-words tabular-nums sm:pe-6">{value(home, market, t) || <span className="text-text-secondary">{t.saved.unknown}</span>}</td>)}</tr>
      </tbody>)}
    </table>
    <p className="mt-6 max-w-[64ch] text-caption-1-regular text-pretty text-text-secondary">{rich(t.saved.note, { a: inside => <Link href="/sources#sun" className="underline underline-offset-2 hover:text-text-primary">{inside}</Link> })}</p>
  </>;
}
