import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import "./discovery.css";

const newsreader = localFont({ src: "./fonts/newsreader-latin.woff2", weight: "200 800", variable: "--font-newsreader", adjustFontFallback: "Times New Roman" });
const instrumentSans = localFont({ src: "./fonts/instrument-sans-latin.woff2", weight: "400 700", variable: "--font-instrument-sans" });

export const metadata: Metadata = {
  metadataBase: new URL("https://app.deephome.ca"),
  title: { default: "DeepHome: describe the home you want", template: "%s | DeepHome" },
  description: "Search for a home in your own words. DeepHome shows which words it understood, which available homes match, and who published each one.",
  openGraph: {
    siteName: "DeepHome",
    images: [{ url: "/brand/icon-512.png", width: 512, height: 512, alt: "DeepHome" }],
  },
};

export const viewport: Viewport = { themeColor: "#fbfbf9" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${newsreader.variable} ${instrumentSans.variable}`}><body>{children}</body></html>;
}
