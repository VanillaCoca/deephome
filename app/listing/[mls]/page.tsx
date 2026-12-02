import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findProperty } from "@/src/catalog/search";
import { DetailView } from "@/components/discovery/DetailView";
import { safeReturn } from "@/components/discovery/presentation";
type DetailParams = { params: Promise<{ mls: string }>; searchParams: Promise<{ from?: string | string[] }> };

export async function generateMetadata({ params }: DetailParams): Promise<Metadata> {
  const p = findProperty((await params).mls);
  return p ? { title: `${p.title} in ${p.city}`, description: p.description } : { title: "Property not found" };
}
export default async function ListingPage({ params, searchParams }: DetailParams) {
  const property = findProperty((await params).mls);
  if (!property) notFound();
  return <DetailView property={property} from={safeReturn((await searchParams).from)}/>;
}
