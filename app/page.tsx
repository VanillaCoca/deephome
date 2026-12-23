import { cookies, headers } from "next/headers";
import index from "@/public/markets/index.json";
import { SearchApp } from "@/components/search/SearchApp";
import { modelReady } from "@/lib/model";
import type { Market } from "@/src/engine/types";

const markets = index as unknown as Market[];
/** Where to start: the place in the link, else the one they picked last, else the largest one in their country, else the largest one. */
async function startPlace(asked?: string) {
  const picked = (await cookies()).get("place")?.value, country = (await headers()).get("x-vercel-ip-country");
  return (markets.find(m => m.id === asked) ?? markets.find(m => m.id === picked) ?? markets.find(m => m.country === country) ?? markets[0]).id;
}
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams, one = (name: string) => [query[name]].flat()[0];
  // Links from the website and old bookmarks carry a sentence. It stands in the field from the first moment.
  return <SearchApp markets={markets} model={await modelReady()} start={await startPlace(one("m"))} words={one("s") ? undefined : one("q")?.trim().slice(0, 600)}/>;
}
