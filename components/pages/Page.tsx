import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import { buttonStyles } from "@/components/base/buttons/button";
import { cx } from "@/utils/cx";
import { PageHeader } from "./PageHeader";

const SITE = "https://deephome-website.vercel.app";
const small = "rounded-sm underline-offset-3 outline-none transition-colors duration-150 hover:text-text-primary hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-offset-2";

/** The quiet frame round every page that is not the search. */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className="flex min-h-dvh flex-col">
    <PageHeader/>
    <main id="main" className={cx("mx-auto w-full max-w-[1180px] flex-1 px-4 pt-6 pb-24 sm:px-6 sm:pt-10", className)}>{children}</main>
    <footer className="mx-auto w-full max-w-[1180px] px-4 pb-8 sm:px-6"><nav aria-label="About DeepHome" className="flex flex-wrap gap-x-5 gap-y-2 border-t border-separator-border pt-5 text-caption-1-regular text-text-secondary">
      <Link className={small} href="/sources">Sources</Link><a className={small} href={SITE + "/terms"}>Terms</a><a className={small} href={SITE + "/privacy"}>Privacy</a><a className={small} href="mailto:info@deephome.ca">Contact</a>
    </nav></footer>
  </div>;
}
/** One large line for each page. */
export const Title = ({ children, className, ...props }: ComponentProps<"h1">) => <h1 {...props} className={cx("text-[clamp(1.875rem,4.4vw,3rem)] leading-[1.08] font-medium tracking-[-.035em] text-balance text-text-primary outline-none", className)}>{children}</h1>;

/** BoardUI's button as a link inside the product. */
export function PageLink({ variant = "primary", className, children, ...props }: ComponentProps<typeof Link> & { variant?: "primary" | "secondary" }) {
  return <Link {...props} className={cx(buttonStyles.base, buttonStyles.size.medium, buttonStyles.variant[variant], "rounded-full px-4", className)}>{children}</Link>;
}
/** A page that says one thing and offers the way on. */
export function Notice({ title, children, action = "Search homes" }: { title: string; children: ReactNode; action?: string }) {
  return <Page className="flex flex-col items-start justify-center pb-32"><Title className="max-w-[20ch]">{title}</Title><p className="mt-4 max-w-[56ch] text-headline-regular text-pretty text-text-secondary">{children}</p><PageLink href="/" className="mt-8">{action}</PageLink></Page>;
}
