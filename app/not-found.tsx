import Link from "next/link";
import { Header, Footer } from "@/components/discovery/SiteChrome";

export default function NotFound() {
  return <><Header/><main className="dh-shell dh-page" id="main"><h1>There is nothing at this address</h1><p className="dh-explain">The link may be old, or mistyped.</p><Link className="dh-primary" href="/">Search homes</Link></main><Footer/></>;
}
