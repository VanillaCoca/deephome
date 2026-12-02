"use client";
import { useState } from "react";
import { ArrowUpRight, MapPin } from "lucide-react";

export function LocationMap({ latitude, longitude, address, expanded = false }: { latitude: number | null; longitude: number | null; address: string; expanded?: boolean }) {
  const [visible, setVisible] = useState(expanded);
  const [loaded, setLoaded] = useState(false);
  const located = latitude != null && longitude != null;
  const delta = .007;
  const bbox = located ? [longitude - delta, latitude - delta * .65, longitude + delta, latitude + delta * .65].join(",") : "";
  const embed = new URLSearchParams({ bbox, layer: "mapnik", marker: `${latitude},${longitude}` });
  const mapLink = located ? `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}` : `https://www.openstreetmap.org/search?query=${encodeURIComponent(address)}`;
  return <div className={`dh-map ${expanded ? "dh-featured-map" : ""}`}><div className="dh-map-controls">{located && !expanded && <button className="dh-plain-btn" onClick={()=>setVisible(v=>!v)} aria-expanded={visible}><MapPin size={16}/>{visible ? "Hide map" : "Show map"}</button>}
    {expanded && <span><MapPin size={17}/>{address}</span>}
    <a className="dh-map-link" href={mapLink} target="_blank" rel="noreferrer">Open in OpenStreetMap<ArrowUpRight size={15}/></a></div>
    {visible && located && <div className="dh-map-view">
      {!loaded && <div className="dh-map-wait" role="status"><MapPin size={27}/><strong>{address}</strong><span>Loading street map…</span></div>}
      <iframe style={{ opacity: loaded ? 1 : 0 }} loading={expanded ? "eager" : "lazy"} title={`Map of ${address}`} src={`https://www.openstreetmap.org/export/embed.html?${embed}`} onLoad={() => setLoaded(true)} referrerPolicy="strict-origin-when-cross-origin"/></div>}</div>;
}
