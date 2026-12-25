import { cookies, headers } from "next/headers";
import { markets as published } from "@/components/pages/homes";
import { SearchApp } from "@/components/search/SearchApp";
import { modelReady } from "@/lib/model";
import type { Market } from "@/src/engine/types";
import { cityOfId, sampleId, sampleMarket } from "@/src/web/sampleMarket";
import { isSampleId, samplesOn } from "@/src/web/samples";

/** The one sample city that a link or the last visit names. Its id says enough to start with; the others come after the page. */
async function sampleAsked(asked?: string): Promise<Market[]> {
  const id = [asked, (await cookies()).get("place")?.value].find(id => id && published.some(m => m.id === id) || isSampleId(id)), city = isSampleId(id) ? cityOfId(id) : undefined;
  return city ? [sampleMarket({ id: sampleId(city.state, city.name), ...city, homes: 0 })] : [];
}
/** Where to start: the place in the link, else the one they picked last, else the largest one in their country, else the largest one. */
async function startPlace(markets: Market[], asked?: string) {
  const picked = (await cookies()).get("place")?.value, country = (await headers()).get("x-vercel-ip-country");
  return (markets.find(m => m.id === asked) ?? markets.find(m => m.id === picked) ?? markets.find(m => m.country === country) ?? markets[0]).id;
}
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams, one = (name: string) => [query[name]].flat()[0], markets = [...published, ...await sampleAsked(one("m"))];
  // Links from the website and old bookmarks carry a sentence. It stands in the field from the first moment.
  return <SearchApp markets={markets} model={await modelReady()} start={await startPlace(markets, one("m"))} words={one("s") ? undefined : one("q")?.trim().slice(0, 600)} {...samplesOn() && { joining: true }}/>;
}
