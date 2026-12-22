import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { isAvailable, isWaitlist, layoutsOf } from "@/src/catalog/offer";
import type { Matched } from "@/src/catalog/search";
import type { PropertyRecord } from "@/src/catalog/types";
import { Header, Footer } from "./SiteChrome";
import { PropertyPhoto } from "./PropertyCard";
import { DetailActions } from "./DetailActions";
import { LocationMap } from "./LocationMap";
import { bedroomLabel, fullPriceLabel, layoutLabel, longDate, money, placeLabel, priceUnknown, rowTerms, streetLabel } from "./presentation";

function availability(home: PropertyRecord) {
  if (isWaitlist(home)) return `Waiting list, not a vacancy. ${home.source} keeps the list.`;
  if (isAvailable(home)) return `${home.status === "for-rent" ? "For rent" : "For sale"}. ${home.source} lists it as available.`;
  return "Not known. This building is in a public directory, which does not report vacancies.";
}

export function DetailView({ property: home, from, matched }: { property: PropertyRecord; from: string; matched?: Matched }) {
  const price = fullPriceLabel({ ...home, ...matched });
  const layouts = home.layouts?.length ? layoutsOf(home) : [];
  // The queue and the deadline have lines of their own.
  const terms = rowTerms({ ...home, availability: undefined, applyBy: undefined });
  const facts: [string, ReactNode][] = [
    [home.bedrooms.length ? "Layout" : "Kind", layouts.length ? <ul className="dh-layouts">{layouts.map(({ bedrooms, price }) => <li key={bedrooms} className={matched?.bedrooms.includes(bedrooms!) ? "dh-matched" : undefined}>
      <span>{bedroomLabel([bedrooms!])}</span><span>{price == null ? "Price on request" : money(price, home)}</span></li>)}</ul> : layoutLabel(home)],
    ["Availability", availability(home)],
    ["Who can apply", terms.length ? `${terms.join(". ")}.` : null],
    ["Apply by", home.applyBy ? longDate(home.applyBy) : null],
    ["Publisher", home.source],
    ["Checked", longDate(home.updatedAt)],
  ];
  const map = <LocationMap address={[streetLabel(home), home.city, home.province].join(", ")} latitude={home.latitude} longitude={home.longitude}/>;
  const notes = (home.description || home.features.length > 0) && <section className="dh-detail-notes">
    <h2>About this {home.status === "housing-directory" ? "building" : "home"}</h2>
    {home.description && <p>{home.description}</p>}
    {home.features.length > 0 && <ul>{home.features.map(feature => <li key={feature}>{feature}</li>)}</ul>}
  </section>;
  // With neither a photo nor a position there is nothing to look at, so the words take that side.
  const pictured = Boolean(home.imageUrl) || (home.latitude != null && home.longitude != null);
  return <><Header/><main className="dh-shell dh-detail" id="main">
    <Link className="dh-back" href={from}><ArrowLeft size={18} aria-hidden="true"/>{from === "/saved" ? "Saved homes" : from === "/" ? "All available homes" : "Back to results"}</Link>
    <h1>{home.title}</h1>
    <p className="dh-detail-place">{placeLabel(home)}, {home.province}</p>
    <div className="dh-detail-grid">
      <section aria-label="Key facts">
        <p className={price ? "dh-detail-price" : "dh-detail-price dh-unpriced"}>{price ?? priceUnknown}{matched && <small>for {bedroomLabel(matched.bedrooms)?.toLowerCase()}</small>}</p>
        <dl>{facts.map(([name, value]) => value && <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
        <div className="dh-detail-actions">
          <a className="dh-primary" href={home.sourceUrl} target="_blank" rel="noreferrer">{isAvailable(home) ? "Open the original listing" : "Open the original record"}<ArrowUpRight size={18} aria-hidden="true"/></a>
          <DetailActions id={home.id} title={home.title}/>
        </div>
      </section>
      <div className="dh-detail-side">
        <PropertyPhoto property={home} eager className="dh-detail-photo"/>
        {!pictured && notes}
        {map}
      </div>
    </div>
    {pictured && notes}
  </main><Footer/></>;
}
