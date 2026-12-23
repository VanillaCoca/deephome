import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { findHomes } from "@/components/pages/homes";
import { safePropertyId } from "@/lib/account-navigation";
import { pageLang } from "@/lib/language";
import { messages } from "@/src/messages";

export const generateMetadata = async (): Promise<Metadata> => ({ title: messages[await pageLang()].home.gone });

/** Links from before homes moved to /home. */
export default async function ListingPage({ params }: { params: Promise<{ mls: string }> }) {
  const id = safePropertyId(decodeURIComponent((await params).mls)), home = id && (await findHomes([id])).homes[0].home;
  if (!home) notFound();
  permanentRedirect(`/home/${encodeURIComponent(home.id)}`);
}
