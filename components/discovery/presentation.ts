import type { PropertyRecord } from "@/src/catalog/types";

export const statusLabel: Record<PropertyRecord["status"], string> = {
  "for-sale": "For sale", "for-rent": "For rent", "housing-directory": "Housing directory",
};

export function bedroomLabel(bedrooms: number[]) {
  const beds = Array.from(new Set(bedrooms)).sort((a, b) => a - b);
  if (!beds.length) return null;
  if (!beds[0] && beds.length === 1) return "Studio";
  const counts = beds.filter(n => n > 0);
  const continuous = counts.every((n, i) => i === 0 || n === counts[i-1] + 1);
  const numbers = continuous && counts.length > 1 ? `${counts[0]}–${counts[counts.length-1]}` : counts.join(", ");
  return `${beds[0] === 0 ? "Studio, " : ""}${numbers} ${counts.length === 1 && counts[0] === 1 ? "bed" : "beds"}`;
}

export function priceLabel(property: PropertyRecord) {
  if (property.price === null) return null;
  const amount = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 }).format(property.price);
  return (property.priceQualifier === "from" ? "From " : "") + amount + (property.pricePeriod === "month" ? "/mo" : "");
}

export function recordHref(id: string, from = "/") {
  return `/listing/${encodeURIComponent(id)}${from === "/" ? "" : "?from=" + encodeURIComponent(from)}`;
}

export function safeReturn(value: string | string[] | undefined) {
  return typeof value === "string" && (value === "/saved" || value.startsWith("/?")) ? value : "/";
}
