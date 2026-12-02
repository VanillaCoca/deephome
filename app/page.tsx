import { searchProperties } from "@/src/catalog/search";
import { Explorer } from "@/components/discovery/Explorer";
import { Header, Footer } from "@/components/discovery/SiteChrome";

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") params.set(key, value);
  }
  params.set("limit", "12");
  const data = searchProperties(params);
  params.delete("limit");
  return <><Header active="explore"/><Explorer search={params.toString()} data={data}/><Footer/></>;
}
