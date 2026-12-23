import type { ComponentProps } from "react";
import Link from "next/link";
import { buttonStyles } from "@/components/base/buttons/button";
import { cx } from "@/utils/cx";

/** One large line for each page. */
export const Title = ({ children, className, ...props }: ComponentProps<"h1">) => <h1 {...props} className={cx("text-[clamp(1.875rem,4.4vw,3rem)] leading-[1.08] font-medium tracking-[-.035em] text-balance text-text-primary outline-none", className)}>{children}</h1>;

/** BoardUI's button as a link inside the product. */
export function PageLink({ variant = "primary", className, children, ...props }: ComponentProps<typeof Link> & { variant?: "primary" | "secondary" }) {
  return <Link {...props} className={cx(buttonStyles.base, buttonStyles.size.medium, buttonStyles.variant[variant], "rounded-full px-4", className)}>{children}</Link>;
}
