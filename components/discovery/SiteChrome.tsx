import Link from "next/link";
import { Compass, Heart } from "lucide-react";
import { AuthStatus } from "@/components/AuthStatus";

export function Brand() {
  return <Link className="dh-brand" href="/" aria-label="Deephome home">
    <svg aria-hidden="true" width="32" height="34" viewBox="0 0 34 34" fill="none">
      <path d="M3.5 15.2 14.1 4.4a3.9 3.9 0 0 1 5.7 0L30.4 15a4.8 4.8 0 0 1 1.4 3.4v9.2a3.1 3.1 0 0 1-3.1 3.1h-5.9a2.3 2.3 0 0 1-2.3-2.3v-7.6a3.5 3.5 0 0 0-7 0v7.6a2.3 2.3 0 0 1-2.3 2.3H5.3a3.1 3.1 0 0 1-3.1-3.1v-9.2c0-1.2.5-2.3 1.3-3.2Z" stroke="currentColor" strokeWidth="3.3" strokeLinejoin="round"/>
    </svg>
    <span>deephome</span>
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
