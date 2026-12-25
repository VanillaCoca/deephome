"use client";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { useText } from "@/components/preferences/Language";
import type { Tenure } from "@/src/engine/types";

/** Homes to rent or homes to buy. Only shown where there are both. */
export function RentOrBuy({ value, onChange, className }: { value: Tenure; onChange: (tenure: Tenure) => void; className?: string }) {
  const t = useText().kind;
  return <SegmentedControl aria-label={t.label} selectedKeys={[value]} onSelectionChange={keys => { const next = [...keys][0] as Tenure | undefined; if (next && next !== value) onChange(next); }} className={className}>{(["rent", "buy"] as const).map(kind => <SegmentedControlItem key={kind} id={kind}>{t[kind]}</SegmentedControlItem>)}</SegmentedControl>;
}
