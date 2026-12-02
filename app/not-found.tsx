import Link from "next/link";
import { Search } from "lucide-react";
import { Header, Footer } from "@/components/discovery/SiteChrome";
export default function NotFound() {
  return <><Header/><main className="dh-shell dh-empty dh-missing"><Search size={32}/><h1>This page could not be found</h1><p>Browse the current catalogue to find a property.</p><Link className="dh-primary" href="/">Explore properties</Link></main><Footer/></>;
}
