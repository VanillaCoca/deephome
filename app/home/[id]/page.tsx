import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { markets } from "@/components/pages/homes";
import { SearchApp } from "@/components/search/SearchApp";
import { pageLang } from "@/lib/language";
import { modelReady } from "@/lib/model";
import type { Home, Market } from "@/src/engine/types";
import { messages } from "@/src/messages";
import { sampleHome, samplesOn } from "@/src/web/samples";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> };
async function find(id: string): Promise<{ home: Home; market?: Market } | undefined> {
  if (id.startsWith("sample.")) return sampleHome(id).catch(() => undefined);
  for (const { id: market } of markets) {
    const { homes } = JSON.parse(await readFile(join(process.cwd(), "public/markets", market + ".json"), "utf8")) as { homes: Home[] };
    const home = homes.find(h => h.id === id); if (home) return { home };
  }
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await find(decodeURIComponent((await params).id)), home = found?.home;
  if (!home) return { title: messages[await pageLang()].home.gone };
  return found.market?.sample ? { title: `${home.title}, ${messages[await pageLang()].sample.name(home.city)}`, robots: { index: false } } : { title: `${home.title}, ${home.city}` };
}
export default async function Page({ params }: Props) {
  const found = await find(decodeURIComponent((await params).id)); if (!found) notFound();
  const { home, market } = found;
  return <SearchApp markets={market ? [...markets, market] : markets} start={home.market} model={await modelReady()} openAt={home.id} {...samplesOn() && { joining: true }}/>;
}
