"use client";
import { useLayoutEffect } from "react";

/** The layout's script sets the theme before the first paint. A page that the browser has to render itself, such as "not found", never runs that script, so this sets it again. */
export function Theme() {
  useLayoutEffect(() => { document.documentElement.classList.toggle("dark", matchMedia("(prefers-color-scheme: dark)").matches); }, []);
  return null;
}
