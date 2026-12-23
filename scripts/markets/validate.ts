/** What has to be true before a market is published. Used by build.ts and by tests/markets.test.ts. */
import type { Home, Market, Plans } from "../../src/engine/types";
import type { MarketPlan } from "./markets";

type Limits = Pick<MarketPlan, "id" | "box" | "rent" | "planned">;
const between = (value: number, least: number, most: number) => value >= least && value <= most;
export const within = ({ box: [south, west, north, east] }: Pick<MarketPlan, "box">, [lat, lon]: [number, number]) => between(lat, south, north) && between(lon, west, east);

/** What cannot be true about a home as published. */
export function wrong(plan: Limits, home: Omit<Home, "place">) {
  const problems: string[] = [];
  if (!home.title || !home.city) problems.push("has no address");
  if (!/^https:\/\//.test(home.url)) problems.push("has no link");
  if (home.at && !within(plan, home.at)) problems.push(`is outside the market at ${home.at}`);
  if (home.price !== null && home.tenure === "rent" && !between(home.price, ...plan.rent)) problems.push(`has an implausible rent of ${home.price}`);
  if (home.size !== null && !between(home.size, 8, 600)) problems.push(`has an implausible size of ${home.size}`);
  if (home.rooms !== null && !between(home.rooms, 0, 15)) problems.push(`has ${home.rooms} rooms`);
  if (home.floor !== null && !between(home.floor, -3, 90)) problems.push(`is on floor ${home.floor}`);
  if (home.expiresAt && Number.isNaN(Date.parse(home.expiresAt))) problems.push("has no valid end date");
  return problems;
}

export function check(plan: Limits, market: Market, homes: Home[], plans: Plans) {
  const problems: string[] = [], ids = new Set<string>();
  if (market.homes !== homes.length) problems.push("the number of homes does not match");
  for (const place of market.places) if (!within(plan, place.at)) problems.push(`${place.name} is outside the market`);
  for (const home of homes) {
    const say = (what: string) => problems.push(`${home.id} ${what}`);
    wrong(plan, home).forEach(say);
    if (ids.has(home.id)) say("appears twice"); ids.add(home.id);
    if (home.market !== plan.id) say("belongs to another market");
    if (home.plan && !plans[home.plan]) say("points to a plan that does not exist");
    const { sun, sky, noise, transit } = home.place;
    for (const side of sun?.sides ?? []) if (!between(side.june, 0, 20) || !between(side.march, 0, 12.5) || side.december > side.june + 6 || !between(side.azimuth, 0, 360)) say("has impossible sun");
    if (sky !== undefined && !between(sky, 0, 1)) say("sees more than the sky");
    if (noise && !between(noise.level, 0, 1)) say("has an impossible noise level");
    if (transit && !between(transit.toCentre, 0, 300)) say(`is ${transit.toCentre} minutes from the centre`);
  }
  for (const [key, clip] of Object.entries(plans)) {
    if (!clip.buildings[clip.home]) problems.push(`plan ${key} has no home`);
    if (clip.buildings.some(b => b.p.length < 6 || !(b.h > 0) || b.h > 4500 || b.p.some(v => !Number.isInteger(v)))) problems.push(`plan ${key} has a broken building`);
  }
  if (homes.filter(home => home.at).length * (plan.planned ?? .7) > homes.filter(home => home.plan).length) problems.push("too few homes have a plan");
  return problems;
}
