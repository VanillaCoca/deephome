import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { findHomes } from "@/components/pages/homes";
import { safePropertyId } from "@/lib/account-navigation";

export const metadata: Metadata = { title: "Home no longer listed" };

/** Links from before homes moved to /home. */
export default async function ListingPage({ params }: { params: Promise<{ mls: string }> }) {
  const id = safePropertyId(decodeURIComponent((await params).mls)), home = id && (await findHomes([id])).homes[0].home;
  if (!home) notFound();
  permanentRedirect(`/home/${encodeURIComponent(home.id)}`);
}
