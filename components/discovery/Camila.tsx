"use client";
import { useEffect, useRef } from "react";

/** Camila listens beside the search. She plays by herself, rests off screen, and holds still for reduced motion. */
export function Camila() {
  const film = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = film.current;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    if (!video) return;
    let seen = false;
    const update = () => { if (seen && !calm.matches) void video.play().catch(() => {}); else video.pause(); };
    const watch = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; update(); });
    watch.observe(video);
    calm.addEventListener("change", update);
    return () => { watch.disconnect(); calm.removeEventListener("change", update); };
  }, []);
  return <div className="dh-camila" aria-hidden="true"><video ref={film} src="/films/camila.mp4" poster="/films/camila.webp" width={960} height={960} loop muted playsInline preload="metadata" tabIndex={-1}/></div>;
}
