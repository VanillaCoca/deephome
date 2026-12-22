import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Theme } from "@/components/pages/Theme";
import "@/styles/globals.css";

const inter = localFont({ src: "./fonts/inter-latin.woff2", weight: "100 900", variable: "--font-inter", adjustFontFallback: "Arial" });

export const metadata: Metadata = {
  metadataBase: new URL("https://app.deephome.ca"),
  title: { default: "DeepHome: say what home means to you", template: "%s | DeepHome" },
  description: "Say what you want from a home. DeepHome works out what would actually give you that, what it costs, and which homes available today have it.",
  openGraph: { siteName: "DeepHome", images: [{ url: "/brand/icon-512.png", width: 512, height: 512, alt: "DeepHome" }] },
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#121212" }] };

/** Follows the system. It runs before the first paint, so a dark room never sees a white flash. */
const theme = `(()=>{const m=matchMedia("(prefers-color-scheme: dark)"),f=()=>document.documentElement.classList.toggle("dark",m.matches);f();m.addEventListener("change",f)})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={inter.variable} suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{ __html: theme }}/></head>
    <body><Theme/>{children}</body>
  </html>;
}
