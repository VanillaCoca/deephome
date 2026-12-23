import type { Layout, PropertyRecord } from "./types";

/** A place in a queue. Its publisher says it is not a vacancy, so it is never counted as an available home. */
export const isWaitlist = (home: PropertyRecord) => home.availability === "waitlist";
export const isAvailable = (home: PropertyRecord) => home.status !== "housing-directory" && !isWaitlist(home);
/** Published amounts are in Canadian dollars unless the record names another currency. */
export const currencyOf = (home: PropertyRecord) => home.currency ?? "CAD";
export const incomeLimits = "Income limits apply";

/** Each size with its own price. A record with a single price offers every size at it. */
export function layoutsOf(home: PropertyRecord): (Omit<Layout, "bedrooms"> & { bedrooms?: number })[] {
  if (home.layouts?.length) return home.layouts;
  return home.bedrooms.length ? home.bedrooms.map(bedrooms => ({ bedrooms, price: home.price })) : [{ price: home.price }];
}
