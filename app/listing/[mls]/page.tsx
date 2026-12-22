import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findProperty, matchedLayout } from "@/src/catalog/search";
import { DetailView } from "@/components/discovery/DetailView";
import { safeReturn } from "@/components/discovery/presentation";
type DetailParams = { params: Promise<{ mls: string }>; searchParams: Promise<{ from?: string | string[] }> };

export async function generateMetadata({ params }: DetailParams): Promise<Metadata> {
  const p = findProperty((await params).mls);
  return p ? { title: `${p.title} in ${p.city}`, description: p.description } : { title: "Home no longer listed" };
}
export default async function ListingPage({ params, searchParams }: DetailParams) {
  const property = findProperty((await params).mls);
  if (!property) notFound();
  const from = safeReturn((await searchParams).from);
  // Coming from a search, the page opens on the size that search was about.
  return <DetailView property={property} from={from} matched={matchedLayout(property, new URLSearchParams(from.split("?")[1]))}/>;
}
