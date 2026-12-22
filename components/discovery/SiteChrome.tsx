import Link from "next/link";
import { AuthStatus } from "@/components/AuthStatus";

/** `onMint` joins the header to the mint field that opens the home page. */
export function Header({ active, onMint = false }: { active?: "saved"; onMint?: boolean }) {
  return <header className={onMint ? "dh-mint" : undefined}><div className="dh-shell dh-header">
    <a className="dh-skip" href="#main">Skip to content</a>
    <Link className="dh-brand" href="/" aria-label="DeepHome, start a new search"><img src={onMint ? "/brand/wordmark-on-mint.svg" : "/brand/wordmark.svg"} alt=""/></Link>
    <nav aria-label="Main">
      <Link href="/saved" aria-current={active === "saved" ? "page" : undefined}>Saved</Link>
      <AuthStatus/>
    </nav>
  </div></header>;
}

export function Footer() {
  return <footer className="dh-shell dh-footer">
    <p>Every home links to its publisher. Check there before you decide.</p>
    <Link href="/sources">Data and sources</Link>
  </footer>;
}
