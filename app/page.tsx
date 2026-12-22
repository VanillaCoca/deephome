import type { Metadata, Viewport } from "next";
import { exampleSearches } from "@/src/catalog/examples";
import { nearMisses } from "@/src/catalog/relax";
import { searchHomes } from "@/src/catalog/search";
import { Explorer } from "@/components/discovery/Explorer";
import { Header, Footer } from "@/components/discovery/SiteChrome";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const conditions = ["q", "intent", "status", "city", "feature", "minBeds", "minPrice", "maxPrice"];

async function read(searchParams: SearchParams) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string" && value.trim()) params.set(key, value);
  }
  // Page sizes belong to the pages, not to the address.
  params.delete("limit");
  params.delete("topK");
  return params;
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const params = await read(searchParams);
  const sentence = params.get("q") || params.get("city");
  return sentence ? { title: sentence.slice(0, 80) } : {};
}

const isSearch = (params: URLSearchParams) => conditions.some(key => params.has(key));

export async function generateViewport({ searchParams }: { searchParams: SearchParams }): Promise<Viewport> {
  return { themeColor: isSearch(await read(searchParams)) ? "#fbfbf9" : "#9deacb" };
}

export default async function Home({ searchParams }: { searchParams: SearchParams }) {
  const params = await read(searchParams);
  const search = params.toString();
  const searching = isSearch(params);
  const misses = searching ? nearMisses(params) : [];
  params.set("limit", searching ? "20" : "12");
  return <><Header onMint={!searching}/><Explorer search={search} searching={searching} data={searchHomes(params)} misses={misses} examples={searching ? [] : exampleSearches()}/><Footer/></>;
}
