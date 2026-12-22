"use client";
import { useId, useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { NumberField } from "@/components/base/number-field/number-field";
import { commonTo, money } from "@/src/engine";
import type { Change, Home, Market } from "@/src/engine/types";
import { useSearch } from "./store";
import { plural } from "./words";

/** Whether people there speak of what they earn by the month or by the year. */
const monthly = (market: Market) => !["US", "CA"].includes(market.country);
const span = (market: Market) => monthly(market) ? "a month" : "a year";
/** True where every home has an income limit, so it is the first thing to know. */
export const limited = (homes: Home[], tenure: Home["tenure"] = "rent") => commonTo(homes, tenure).includes("income") && homes.some(h => h.access.income?.length);

/** Two numbers that decide which homes somebody may apply for. They stay on this page and never change the order. */
export function Eligible() {
  const { place, version, change } = useSearch(), title = useId(), brief = version?.brief;
  const [editing, setEditing] = useState(false), [people, setPeople] = useState<number | undefined>(), [income, setIncome] = useState<number | undefined>();
  if (!place || !brief || !limited(place.homes, brief.tenure)) return null;
  const { market } = place, times = monthly(market) ? 12 : 1, asked = income ?? (brief.income ? Math.round(brief.income / times) : NaN), count = people ?? brief.people ?? 1;
  const words = `${plural(count, "person", "people")}${asked ? `, ${money(asked, market)} ${span(market)}` : ""}`;
  if (brief.income && !editing) return <section aria-label="Who can apply" className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-3xl bg-background-secondary-default py-3 ps-5 pe-3">
    <p className="min-w-0 flex-1 text-body-regular text-pretty text-text-secondary">Only homes that <span className="text-text-primary tabular-nums">{words}</span> can apply for.</p>
    <span className="flex gap-1"><Button variant="ghost" size="small" className="rounded-full bg-transparent" onClick={() => setEditing(true)}>Change</Button><Button variant="ghost" size="small" className="rounded-full bg-transparent" onClick={() => { setIncome(undefined); change([{ do: "income", year: null }], "Any income"); }}>Show all</Button></span>
  </section>;
  return <form aria-labelledby={title} className="mt-6 rounded-3xl bg-background-secondary-default p-5 sm:px-8 sm:py-6 lg:flex lg:items-end lg:gap-10" onSubmit={event => {
    event.preventDefault(); const changes: Change[] = [{ do: "people", count }, ...(asked ? [{ do: "income" as const, year: asked * times }] : [])]; setEditing(false); change(changes, words);
  }}>
    <div className="min-w-0 flex-1"><h2 id={title} className="text-title-3-medium text-text-primary">Every home here has an income limit</h2><p className="mt-1 max-w-[52ch] text-body-regular text-pretty text-text-secondary">Say who will live there and what you earn together before tax, and you only see homes you can apply for. It stays on this page.</p></div>
    <div className="mt-4 grid grid-cols-[104px_minmax(0,1fr)] items-end gap-3 sm:flex lg:mt-0">
      <NumberField label="People" fieldClassName="bg-background-primary-default" className="sm:w-28" minValue={1} maxValue={8} value={count} onChange={value => setPeople(value || 1)}/>
      <NumberField label={`Income, ${span(market)}`} fieldClassName="bg-background-primary-default" className="sm:w-48" hideSteppers minValue={0} step={monthly(market) ? 50 : 500} formatOptions={{ style: "currency", currency: market.currency, maximumFractionDigits: 0 }} value={asked} onChange={setIncome}/>
      <Button type="submit" className="max-sm:col-span-2 rounded-full">Show mine</Button>
    </div>
  </form>;
}

/** What the publisher asks for, by household size, with the reader's own row marked. */
export function Limits({ home }: { home: Home }) {
  const { place, version } = useSearch(), market = place!.market, rows = home.access.income, people = version?.brief.people;
  if (!rows?.length) return null;
  const amount = ({ least, most }: typeof rows[number]) => least && most ? `${money(least, market)} to ${money(most, market)}` : most ? `Up to ${money(most, market)}` : least ? `From ${money(least, market)}` : "No limit";
  const single = rows.length === 1;
  return <div className="mt-4"><p className="text-body-medium text-text-primary">Household income before tax, {rows[0].per === "month" ? "a month" : "a year"}</p>
    <dl className="mt-1">{rows.map(row => <div key={row.people} aria-current={row.people === people || undefined} className="flex justify-between gap-4 border-b border-separator-border py-2 text-body-regular text-text-secondary last:border-0 aria-[current]:text-body-medium aria-[current]:text-text-primary"><dt>{single ? "Any household" : plural(row.people, "person", "people")}</dt><dd className="tabular-nums">{amount(row)}</dd></div>)}</dl></div>;
}
