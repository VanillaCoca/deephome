import { cookies, headers } from "next/headers";
import index from "@/public/markets/index.json";
import { SearchApp } from "@/components/search/SearchApp";
import { modelReady } from "@/lib/model";
import type { Market } from "@/src/engine/types";

const markets = index as unknown as Market[];
/** Where to start: the place they picked last, else the largest one in their country, else the largest one. */
async function startPlace() {
  const picked = (await cookies()).get("place")?.value, country = (await headers()).get("x-vercel-ip-country");
  return (markets.find(m => m.id === picked) ?? markets.find(m => m.country === country) ?? markets[0]).id;
}
export default async function Page() {
  return <SearchApp markets={markets} model={await modelReady()} start={await startPlace()}/>;
}
