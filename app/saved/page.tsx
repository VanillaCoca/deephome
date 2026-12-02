import { Suspense } from "react";
import { Header, Footer } from "@/components/discovery/SiteChrome";
import { SavedList } from "@/components/discovery/SavedList";

export const metadata = { title: "Saved properties" };
export default function SavedPage() {
  return <><Header active="saved"/><main className="dh-shell dh-saved"><h1>Saved properties</h1><Suspense fallback={<p>Loading saved properties…</p>}><SavedList/></Suspense></main><Footer/></>;
}
