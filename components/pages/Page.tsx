import type { ReactNode } from "react";
import Link from "next/link";
import { pageLang } from "@/lib/language";
import { messages } from "@/src/messages";
import { cx } from "@/utils/cx";
import { PageHeader } from "./PageHeader";
import { PageLink, Title } from "./parts";

const SITE = "https://deephome-website.vercel.app";
const small = "rounded-sm underline-offset-3 outline-none transition-colors duration-150 hover:text-text-primary hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-offset-2";

/** The quiet frame round every page that is not the search. */
export async function Page({ children, className }: { children: ReactNode; className?: string }) {
  const t = messages[await pageLang()].footer;
  return <div className="flex min-h-dvh flex-col">
    <PageHeader/>
    <main id="main" className={cx("mx-auto w-full max-w-[1180px] flex-1 px-4 pt-6 pb-24 sm:px-6 sm:pt-10", className)}>{children}</main>
    <footer className="mx-auto w-full max-w-[1180px] px-4 pb-8 sm:px-6"><nav aria-label={t.nav} className="flex flex-wrap gap-x-5 gap-y-2 border-t border-separator-border pt-5 text-caption-1-regular text-text-secondary">
      <Link className={small} href="/sources">{t.sources}</Link><a className={small} href={SITE + "/terms"}>{t.terms}</a><a className={small} href={SITE + "/privacy"}>{t.privacy}</a><a className={small} href="mailto:info@deephome.ca">{t.contact}</a>
    </nav></footer>
  </div>;
}
/** An address without anything behind it, or a home that is gone. */
export async function Lost({ home }: { home?: boolean }) {
  const t = messages[await pageLang()].lost;
  return <Page className="flex flex-col items-start justify-center pb-32"><Title className="max-w-[20ch]">{home ? t.home : t.title}</Title><p className="mt-4 max-w-[56ch] text-headline-regular text-pretty text-text-secondary">{home ? t.homeWhy : t.why}</p><PageLink href="/" className="mt-8">{home ? t.today : t.action}</PageLink></Page>;
}
