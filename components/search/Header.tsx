"use client";
import Link from "next/link";
import { RiHeart3Line, RiUser3Line } from "@remixicon/react";
import { cx } from "@/utils/cx";
import { useSearch } from "./store";
import { PlacePicker } from "./PlacePicker";

const quiet = "flex h-9 items-center gap-1.5 rounded-full px-2.5 text-body-medium whitespace-nowrap sm:px-3 text-text-secondary outline-none transition-colors duration-150 hover:bg-background-secondary-default hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring";
export const Brand = ({ onClick, short }: { onClick?: () => void; short?: boolean }) => <Link href="/" onClick={event => { if (onClick) { event.preventDefault(); onClick(); } }} aria-label="DeepHome, start again" className="flex items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-offset-4">
  <img src="/brand/symbol.webp" width={30} height={26} alt=""/><span className={cx("text-title-3-semibold tracking-tight text-text-primary", short && "max-sm:sr-only")}>DeepHome</span>
</Link>;

export function Header({ signedIn }: { signedIn: boolean }) {
  const { version, market, markets, setMarket, change, restart } = useSearch();
  return <header className={cx("sticky top-0 z-50 transition-colors duration-200", version && "bg-background-full/95 backdrop-blur-xl")}>
    <div className="mx-auto flex h-16 max-w-[1180px] items-center gap-2 px-4 sm:px-6">
      <Brand onClick={restart} short={Boolean(version)}/>
      <div className="min-w-0 sm:ms-2">{version && <PlacePicker quiet market={market} markets={markets} onPick={id => { setMarket(id); if (id !== market.id) change([{ do: "market", market: id }], markets.find(m => m.id === id)!.name); }}/>}</div>
      <nav aria-label="Account" className="ms-auto flex items-center gap-1"><Link className={quiet} href="/saved"><RiHeart3Line aria-hidden className="size-5 sm:hidden"/><span className="max-sm:sr-only">Saved</span></Link><Link className={quiet} href={signedIn ? "/account" : "/login"}><RiUser3Line aria-hidden className="size-5 sm:hidden"/><span className="max-sm:sr-only">{signedIn ? "Account" : "Sign in"}</span></Link></nav>
    </div>
  </header>;
}
