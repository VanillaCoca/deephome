"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { RiBuildingLine } from "@remixicon/react";
import type { Home } from "@/src/engine/types";
import { cx } from "@/utils/cx";

/** Whether there is a picture of this home for a card. A picture of the street needs its caption, so it stays on the home's own page. */
export const hasPhoto = (home: Home) => home.photo?.kind === "listing";
/** The address of a photograph in another width: small is 400 pixels, medium 800, large 1600. */
export const photoIn = (url: string, size: "small" | "medium" | "large") => url.replace(/([?&]class=)\w+$/, `$1${size}`);

/** One picture over the quiet ground of its frame, which has to be positioned. It fades in once it is there, and nothing moves. */
export function Picture({ src, alt = "", eager, onLost }: { src: string; alt?: string; eager?: boolean; onLost: () => void }) {
  const [ready, setReady] = useState(false), image = useRef<HTMLImageElement>(null);
  // One from the browser's memory can be there before anybody listens.
  useEffect(() => { if (image.current?.complete && image.current.naturalWidth) setReady(true); }, []);
  return <img ref={image} src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" onLoad={() => setReady(true)} onError={onLost} className={cx("absolute inset-0 size-full bg-background-secondary-default object-cover transition-opacity duration-200 ease-out motion-reduce:transition-none", !ready && "opacity-0")}/>;
}
/** The photograph of a home for a card. Without one, or when it does not load, the frame shows what stands inside. */
export function Photo({ home, size = "medium", children }: { home: Home; size?: "small" | "medium"; children?: ReactNode }) {
  const [lost, setLost] = useState(false);
  return hasPhoto(home) && !lost ? <Picture src={photoIn(home.photo!.url, size)} onLost={() => setLost(true)}/> : <>{children}</>;
}
/** The sign for a home without any picture. */
export const NoPicture = () => <span className="grid size-full place-items-center"><RiBuildingLine aria-hidden className="size-7 text-foreground-icon-quaternary"/></span>;
