"use client";
import Link from "next/link";
import { RiHeart3Line, RiUser3Line } from "@remixicon/react";
import { useSignIn } from "@/components/account/SignIn";
import { Logo } from "@/components/brand/Logo";
import { Preferences, useText } from "@/components/preferences/Language";
import { cityName } from "@/components/pages/facts";
import { cx } from "@/utils/cx";
import { useSearch } from "./store";
import { PlacePicker } from "./PlacePicker";

export const quiet = "flex h-9 min-w-9 cursor-pointer items-center justify-center rounded-full text-body-medium whitespace-nowrap text-text-secondary outline-none transition-colors duration-150 hover:bg-background-secondary-default hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring aria-[current=page]:text-text-primary sm:px-3";
export function Brand({ onClick, short }: { onClick?: () => void; short?: boolean }) {
  return <Link href="/" onClick={event => { if (onClick) { event.preventDefault(); onClick(); } }} aria-label={useText().header.restart} className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-offset-4"><Logo short={short}/></Link>;
}
/** Saved homes, the account, language and theme: the same in every header. `signedIn` is undefined until the browser knows. */
export function Corner({ signedIn, path }: { signedIn?: boolean; path?: string }) {
  const t = useText().header, { ask } = useSignIn(), person = <><RiUser3Line aria-hidden className="size-[18px] sm:hidden"/><span className="max-sm:sr-only">{signedIn ? t.account : t.signIn}</span></>;
  return <nav aria-label={t.nav} className="ms-auto flex items-center sm:gap-0.5">
    <Link className={quiet} href="/saved" aria-current={path === "/saved" ? "page" : undefined}><RiHeart3Line aria-hidden className="size-[18px] sm:hidden"/><span className="max-sm:sr-only">{t.saved}</span></Link>
    {signedIn ? <Link className={quiet} href="/account" aria-current={path === "/account" ? "page" : undefined}>{person}</Link> : <button type="button" className={cx(quiet, signedIn == null && "invisible")} onClick={() => ask()}>{person}</button>}
    <Preferences/>
  </nav>;
}

export function Header({ signedIn }: { signedIn?: boolean }) {
  const { version, market, markets, moving, change, restart } = useSearch(), { lang } = useText();
  const goTo = (id: string) => {
    if (id === market.id) return;
    // Money that is worth the same there comes along. In another currency the amount would mean something else.
    const next = markets.find(m => m.id === id)!, budget = next.currency === market.currency ? version?.brief.budget : undefined;
    void change([{ do: "market", market: id }, ...(budget ? [{ do: "budget" as const, ...budget }] : [])], cityName(next, lang));
  };
  // Opaque: under a see-through bar the black drawings turn into grey smudges.
  return <header className={cx("sticky top-0 z-50", version && "bg-background-full")}>
    <div className="mx-auto flex h-16 max-w-[1180px] items-center gap-2 px-4 sm:px-6">
      <Brand onClick={restart} short={Boolean(version)}/>
      <div className="min-w-0 sm:ms-2">{version && <PlacePicker quiet market={markets.find(m => m.id === moving) ?? market} markets={markets} onPick={goTo}/>}</div>
      <Corner signedIn={signedIn}/>
    </div>
  </header>;
}
