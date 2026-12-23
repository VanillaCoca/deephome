import { cx } from "@/utils/cx";

/**
 * The mark and the name in one colour, black on white and white on black, because mint means "your home" and nothing else.
 * The two buildings stand on the line the letters stand on. The pictures come from website/brand/build.py.
 */
export function Logo({ base = "/brand", short }: { base?: string; short?: boolean }) {
  const mark = "h-[22px] w-auto shrink-0";
  return <span className="flex items-baseline gap-[7px]">
    <img src={`${base}/symbol.webp`} width={219} height={176} alt="" className={cx(mark, "dark:hidden")}/>
    <img src={`${base}/symbol-on-dark.webp`} width={219} height={176} alt="" loading="lazy" className={cx(mark, "hidden dark:block")}/>
    <span className={cx("text-title-3-semibold tracking-tight text-text-primary", short && "max-sm:sr-only")}>DeepHome</span>
  </span>;
}
