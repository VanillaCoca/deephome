import { ArrowUpRight } from "lucide-react";

/** The street map of a published position. Without one, a link to look the address up. */
export function LocationMap({ latitude, longitude, address }: { latitude: number | null; longitude: number | null; address: string }) {
  if (latitude == null || longitude == null) {
    return <a className="dh-link" href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(address)}`} target="_blank" rel="noreferrer">Find the address on OpenStreetMap<ArrowUpRight size={16} aria-hidden="true"/></a>;
  }
  const delta = .007;
  const embed = new URLSearchParams({
    bbox: [longitude - delta, latitude - delta * .65, longitude + delta, latitude + delta * .65].join(","),
    layer: "mapnik", marker: `${latitude},${longitude}`,
  });
  return <div className="dh-map">
    <iframe title={`Map of ${address}`} src={`https://www.openstreetmap.org/export/embed.html?${embed}`} loading="lazy" referrerPolicy="strict-origin-when-cross-origin"/>
    <a className="dh-link" href={`https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`} target="_blank" rel="noreferrer">Open in OpenStreetMap<ArrowUpRight size={16} aria-hidden="true"/></a>
  </div>;
}
