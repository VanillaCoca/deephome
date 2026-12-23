import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SignInProvider } from "@/components/account/SignIn";
import { LanguageProvider } from "@/components/preferences/Language";
import { themeScript } from "@/components/preferences/theme";
import { Theme } from "@/components/pages/Theme";
import { pageLang } from "@/lib/language";
import { messages } from "@/src/messages";
import "@/styles/globals.css";

const inter = localFont({ src: "./fonts/inter-latin.woff2", weight: "100 900", variable: "--font-inter", adjustFontFallback: "Arial" });

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = messages[await pageLang()];
  return {
    metadataBase: new URL("https://app.deephome.ca"), title: { default: `DeepHome: ${title}`, template: "%s | DeepHome" }, description,
    openGraph: { siteName: "DeepHome", images: [{ url: "/brand/icon-512.png", width: 512, height: 512, alt: "DeepHome" }] },
  };
}
export const viewport: Viewport = { themeColor: "#ffffff" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await pageLang();
  return <html lang={lang} className={inter.variable} suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{ __html: themeScript }}/></head>
    <body><Theme/><LanguageProvider lang={lang}><SignInProvider>{children}</SignInProvider></LanguageProvider></body>
  </html>;
}
