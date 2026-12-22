"use client";
import Link from "next/link";
import { useState } from "react";
import type { PropertyRecord } from "@/src/catalog/types";
import type { Matched } from "@/src/catalog/search";
import { layoutLabel, placeLabel, priceLabel, priceUnknown, recordHref, rowNotes, rowTerms, shortDate } from "./presentation";
import { SaveButton } from "./SaveButton";

/** A photo of this exact property, or nothing at all. */
export function PropertyPhoto({ property, eager = false, className }: { property: PropertyRecord; eager?: boolean; className: string }) {
  const [failed, setFailed] = useState(false);
  if (!property.imageUrl || failed) return null;
  return <img className={className} src={property.imageUrl} alt={`Exterior of ${property.title}`} loading={eager ? "eager" : "lazy"} onError={() => setFailed(true)}/>;
}

export function PropertyRow({ home, saved, pending, toggle, from, withCity = true, withOffer = true, named = false }: {
  home: PropertyRecord & { evidence?: string[]; matched?: Matched }; saved: boolean; pending?: boolean; toggle: () => void; from: string;
  withCity?: boolean; withOffer?: boolean;
  /** The list crosses a border: name each currency and each province or state. */
  named?: boolean;
}) {
  // Where a search fits only some sizes, the row is about those sizes and their price.
  const shown = { ...home, ...home.matched };
  const price = priceLabel(shown, named);
  const layout = layoutLabel(shown, withOffer);
  const terms = rowTerms(home);
  const notes = rowNotes(home);
  return <li className="dh-row">
    <PropertyPhoto property={home} className="dh-row-photo"/>
    <div className="dh-row-what">
      <h3><Link href={recordHref(home.id, from)} aria-label={[home.title, layout, price].filter(Boolean).join(", ")}>{home.title}</Link></h3>
      <p>{placeLabel(home, withCity, named)}</p>
    </div>
    <div className="dh-row-why"><p>{layout}</p>{terms.length > 0 && <p>{terms.join(". ")}</p>}{notes && <p className={home.evidence?.length ? "dh-row-proof" : "dh-row-notes"}>{notes}</p>}</div>
    <div className="dh-row-price">
      {home.status !== "housing-directory" && <p className={price ? undefined : "dh-row-unpriced"}>{price ?? priceUnknown}</p>}
      <p>{home.source}, <span>checked {shortDate(home.updatedAt)}</span></p>
    </div>
    <SaveButton saved={saved} onToggle={toggle} title={home.title} disabled={pending}/>
  </li>;
}
