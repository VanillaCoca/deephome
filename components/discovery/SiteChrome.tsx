import Link from "next/link";
import { Compass, Heart } from "lucide-react";
import { AuthStatus } from "@/components/AuthStatus";

export function Brand() {
  return <Link className="dh-brand" href="/" aria-label="Deephome home">
    <img className="dh-wordmark" src="/brand/wordmark.svg" width={380} height={60} alt="DeepHome" />
  </Link>;
}

export function Header({ active }: { active?: "explore" | "saved" }) {
  return <header className="dh-header"><div className="dh-shell dh-header-inner">
    <Brand />
    <nav aria-label="Main navigation" className="dh-nav">
      <Link href="/" aria-current={active === "explore" ? "page" : undefined}><Compass size={18} />Explore</Link>
      <Link href="/saved" aria-current={active === "saved" ? "page" : undefined}><Heart size={18} />Saved</Link>
    </nav>
    <div className="dh-account-wrap"><AuthStatus /></div>
  </div></header>;
}

export function Footer() {
  return <footer className="dh-footer"><div className="dh-shell dh-footer-inner">
    <Brand /><span>Canadian property search</span><Link href="/sources">Data &amp; photography</Link>
  </div></footer>;
}
