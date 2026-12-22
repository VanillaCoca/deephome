"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Brand } from "@/components/search/Header";
import { loginUrl } from "@/lib/account-navigation";
import { cx } from "@/utils/cx";
import { useAccount } from "./useAccount";

const quiet = "rounded-full px-3 py-1.5 text-body-medium text-text-secondary outline-none transition-colors duration-150 hover:bg-background-secondary-default hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring aria-[current=page]:text-text-primary";

export function PageHeader() {
  const { email } = useAccount(), path = usePathname() || "/", router = useRouter();
  return <header className="sticky top-0 z-50 bg-background-full/85 backdrop-blur-xl">
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-3 focus:z-120 focus:rounded-full focus:bg-text-primary focus:px-4 focus:py-2 focus:text-background-primary-default">Skip to content</a>
    <div className="mx-auto flex h-16 max-w-[1180px] items-center gap-2 px-4 sm:px-6">
      <Brand/>
      <nav aria-label="Account" className="ms-auto flex items-center gap-1">
        <Link className={quiet} href="/saved" aria-current={path === "/saved" ? "page" : undefined}>Saved</Link>
        {email != null ? <Link className={quiet} href="/account" aria-current={path === "/account" ? "page" : undefined}>Account</Link>
          // The sign-in page does not need a link to itself. Until the browser knows, the space is kept free.
          : !path.startsWith("/login") && <Link className={cx(quiet, email === undefined && "invisible")} href={loginUrl(path)}
            onClick={event => { event.preventDefault(); router.push(loginUrl(location.pathname + location.search + location.hash)); }}>Sign in</Link>}
      </nav>
    </div>
  </header>;
}
