import Link from "next/link";
import { ArrowLeft, BedDouble, CalendarDays, Check, Database, ExternalLink, MapPin } from "lucide-react";
import type { PropertyRecord } from "@/src/catalog/types";
import { Header, Footer } from "./SiteChrome";
import { PropertyVisual } from "./PropertyCard";
import { DetailActions } from "./DetailActions";
import { LocationMap } from "./LocationMap";
import { bedroomLabel, priceLabel, statusLabel } from "./presentation";

export function DetailView({ property: p, from }: { property: PropertyRecord; from: string }) {
  const bedrooms = bedroomLabel(p.bedrooms);
  const price = priceLabel(p);
  const address = [p.address, p.neighbourhood, p.city, p.province].filter(Boolean).join(", ");
  const locationFirst = !p.imageUrl && p.latitude != null && p.longitude != null;
  const date = new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeZone: "UTC" }).format(new Date(p.updatedAt));
  return <><Header/><main className="dh-shell dh-detail">
    <Link className="dh-back" href={from}><ArrowLeft size={16}/>{from === "/saved" ? "Saved properties" : "Explore properties"}</Link>
    <div className="dh-detail-heading"><div><p className="dh-place"><MapPin size={15}/>{p.city}, {p.province}</p><h1>{p.title || p.address}</h1></div><DetailActions id={p.id} title={p.title}/></div>
    <div className="dh-detail-layout"><div className="dh-detail-main">
      {locationFirst ? <LocationMap address={address} latitude={p.latitude} longitude={p.longitude} expanded/> : <div className="dh-detail-image"><PropertyVisual property={p} eager/></div>}
      <section><h2>About this property</h2><p>{p.description || [p.kind, p.address, p.city].filter(Boolean).join(" · ")}</p>
        {bedrooms && <div className="dh-detail-fact"><BedDouble size={18}/>{bedrooms}</div>}
      </section>
      {p.features.length > 0 && <section><h2>Property features</h2><ul className="dh-feature-list">{p.features.map((f, i) => <li key={f + i}><Check size={16}/>{f}</li>)}</ul></section>}
      {!locationFirst && <section><h2>Location</h2><p>{address}</p><LocationMap address={address} latitude={p.latitude} longitude={p.longitude}/></section>}
    </div>
    <aside className="dh-source-panel"><span className="dh-status-inline">{statusLabel[p.status]}</span>
      <h2>{price ? <>{price} <small>CAD</small></> : "Property information"}</h2><p>{p.status === "housing-directory" ? "This building is in a public housing directory. Check with the provider for current availability, eligibility and rent." : "Visit the original listing for the current price, terms and availability."}</p>
      <dl><div><dt><Database size={15}/>Source</dt><dd>{p.source}</dd></div><div><dt><CalendarDays size={15}/>Record checked</dt><dd>{date}</dd></div></dl>
      <a href={p.sourceUrl} target="_blank" rel="noreferrer" className="dh-primary">View original source<ExternalLink size={16}/></a>
    </aside></div>
  </main><Footer/></>;
}
