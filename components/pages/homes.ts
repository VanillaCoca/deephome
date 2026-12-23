import "server-only";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import index from "@/public/markets/index.json";
import { findProperty } from "@/src/catalog/search";
import type { Home, Market, Plan, Plans } from "@/src/engine/types";

export const markets = index as unknown as Market[];
interface MarketFile { market: Market; homes: Home[] }
const kept = new Map<string, { at: number; data: Promise<unknown> }>();
/** One file of public/markets, read again only when it has changed. */
async function file<T>(name: string): Promise<T> {
  const path = join(process.cwd(), "public/markets", name + ".json"), { mtimeMs: at } = await stat(path);
  if (kept.get(name)?.at !== at) { const data = readFile(path, "utf8").then(text => JSON.parse(text) as unknown); kept.set(name, { at, data }); data.catch(() => kept.delete(name)); }
  return kept.get(name)!.data as Promise<T>;
}
/** The drawings of a market, or none when they have not been made yet. */
export const plansOf = (market: string) => file<Plans>(market + "-plans").catch((): Plans => ({}));
export const homesOf = (market: string) => file<MarketFile>(market);

/** What became of a saved id: a home of today, a record of the earlier Canadian list, or nothing. */
export interface Found { id: string; home?: Home; plan?: Plan; earlier?: { title: string; city: string; publisher: string; url: string } }
export async function findHomes(ids: string[]) {
  const wanted = new Set(ids), today = new Map<string, Found>(), places: Record<string, Market> = {};
  for (const { id: market } of markets) {
    const data = await homesOf(market), here = data.homes.filter(home => wanted.has(home.id)); if (!here.length) continue;
    const plans = await plansOf(market); places[market] = { ...data.market, places: [] };
    for (const home of here) today.set(home.id, { id: home.id, home, plan: home.plan ? plans[home.plan] : undefined });
  }
  const homes = ids.map((id): Found => {
    const home = today.get(id); if (home) return home;
    const record = findProperty(id);
    return record ? { id, earlier: { title: record.title, city: record.city, publisher: record.source, url: record.sourceUrl } } : { id };
  });
  return { homes, markets: places };
}
export type Lookup = Awaited<ReturnType<typeof findHomes>>;
