"use client";
import { usePathname } from "next/navigation";
import { useText } from "@/components/preferences/Language";
import { Brand, Corner } from "@/components/search/Header";
import { useAccount } from "./useAccount";

export function PageHeader() {
  const { email } = useAccount(), path = usePathname() || "/", t = useText();
  return <header className="sticky top-0 z-50 bg-background-full">
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-3 focus:z-120 focus:rounded-full focus:bg-text-primary focus:px-4 focus:py-2 focus:text-background-primary-default">{t.skip}</a>
    <div className="mx-auto flex h-16 max-w-[1180px] items-center gap-2 px-4 sm:px-6"><Brand/><Corner path={path} signedIn={email === undefined ? undefined : email !== null}/></div>
  </header>;
}
