import { Header, Footer } from "@/components/discovery/SiteChrome";
import { SavedList } from "@/components/discovery/SavedList";

export const metadata = { title: "Saved homes" };
export default function SavedPage() {
  return <><Header active="saved"/><main className="dh-shell dh-page" id="main"><h1>Saved homes</h1><SavedList/></main><Footer/></>;
}
