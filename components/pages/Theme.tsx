"use client";
import { useLayoutEffect } from "react";
import { themeScript } from "@/components/preferences/theme";

/** The layout's script sets the theme before the first paint. A page that the browser has to render itself, such as "not found", never runs that script, so this does. */
export function Theme() {
  useLayoutEffect(() => { if (window.applyTheme) window.applyTheme(); else document.head.append(Object.assign(document.createElement("script"), { textContent: themeScript })); }, []);
  return null;
}
