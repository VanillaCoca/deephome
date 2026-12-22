import Link from "next/link";
import { Header, Footer } from "@/components/discovery/SiteChrome";

export default function ListingNotFound() {
  return <><Header/><main className="dh-shell dh-page" id="main"><h1>This home is no longer listed</h1><p className="dh-explain">DeepHome removes a home once its publisher does, or when it has not been checked for a few days.</p><Link className="dh-primary" href="/">See available homes</Link></main><Footer/></>;
}
