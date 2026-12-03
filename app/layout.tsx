import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";
import "./discovery.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://app.deephome.ca"),
  title: { default: "Deephome | Canadian property search", template: "%s | Deephome" },
  description: "Find Canadian properties in your own words. Search housing directories and public listings, compare source details and save places.",
  openGraph: {
    siteName: "DeepHome",
    images: [{ url: "/brand/share.png", width: 512, height: 512, alt: "DeepHome" }],
  },
};

export const viewport: Viewport = { themeColor: "#9ce5c5" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en-CA" className={GeistSans.variable}><body className="font-sans antialiased">{children}<Toaster position="bottom-right"/></body></html>;
}
