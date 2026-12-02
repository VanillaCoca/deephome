"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Heart, MapPin } from "lucide-react";
import type { PropertyRecord } from "@/src/catalog/types";
import { bedroomLabel, priceLabel, recordHref, statusLabel } from "./presentation";

export function PropertyVisual({ property, eager = false }: { property: PropertyRecord; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (property.imageUrl && !failed) return <img className="dh-property-photo" src={property.imageUrl} alt={`Exterior of ${property.title}`} loading={eager ? "eager" : "lazy"} onError={() => setFailed(true)} />;
  const civic = property.address.match(/^(\d+[\dA-Za-z./–-]*)\s+(?:[-–—]\s+)?(.+)$/);
  return <div className={`dh-address-art tone-${property.province.toLowerCase()}`}>
    <div className="dh-address-frame" aria-hidden="true"><i /><i /><i /><i /></div>
    <span className="dh-plate-city"><MapPin size={12}/>{property.city}, {property.province}</span>
    <strong className="dh-plate-number">{civic ? civic[1] : property.province}</strong>
    <span className="dh-plate-street">{civic ? civic[2] : property.address || property.city}</span>
  </div>;
}

export function SaveButton({ saved, onToggle, title, showText = false, disabled = false }: { saved: boolean; onToggle: () => void; title: string; showText?: boolean; disabled?: boolean }) {
  return <button type="button" className={`dh-save ${showText ? "dh-save-text" : ""}`} aria-label={`${saved ? "Remove" : "Save"} ${title}${saved ? " from saved homes" : ""}`} aria-pressed={saved} onClick={onToggle} disabled={disabled}>
    <Heart size={showText ? 17 : 20} fill={saved ? "currentColor" : "none"} />{showText && (saved ? "Saved" : "Save")}
  </button>;
}

export function PropertyCard({ property, saved, toggle, from, pending }: { property: PropertyRecord & { matchReasons?: string[] }; saved: boolean; toggle: () => void; from: string; pending?: boolean }) {
  const beds = bedroomLabel(property.bedrooms);
  const price = priceLabel(property);
  return <article className="dh-card">
    <Link href={recordHref(property.id, from)} className="dh-card-link">
      <div className="dh-card-art"><PropertyVisual property={property}/><span className="dh-status">{statusLabel[property.status]}</span></div>
      <div className="dh-card-body">
        <p className="dh-card-location">{property.neighbourhood ? `${property.neighbourhood}, ${property.city}` : `${property.city}, ${property.province}`}</p>
        <h3>{property.title || property.address}</h3>
        <p className="dh-card-facts">{[beds, property.kind].filter(Boolean).join(" · ")}</p>
        {property.matchReasons?.[0] && <p className="dh-card-reason">{property.matchReasons[0]}</p>}
        {price ? <p className="dh-card-price">{price} <small>CAD</small></p> : <p className="dh-card-source">{property.source}<ArrowUpRight size={13}/></p>}
      </div>
    </Link>
    <SaveButton saved={saved} onToggle={toggle} title={property.title} disabled={pending}/>
  </article>;
}
