import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import markets from "@/public/markets/index.json";
import { SearchApp } from "@/components/search/SearchApp";
import { pageLang } from "@/lib/language";
import { modelReady } from "@/lib/model";
import type { Home, Market } from "@/src/engine/types";
import { messages } from "@/src/messages";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> };
async function find(id: string) {
  for (const { id: market } of markets) {
    const { homes } = JSON.parse(await readFile(join(process.cwd(), "public/markets", market + ".json"), "utf8")) as { homes: Home[] };
    const home = homes.find(h => h.id === id); if (home) return home;
  }
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const home = await find(decodeURIComponent((await params).id));
  return home ? { title: `${home.title}, ${home.city}` } : { title: messages[await pageLang()].home.gone };
}
export default async function Page({ params }: Props) {
  const home = await find(decodeURIComponent((await params).id));
  if (!home) notFound();
  return <SearchApp markets={markets as unknown as Market[]} start={home.market} model={await modelReady()} openAt={home.id}/>;
}
