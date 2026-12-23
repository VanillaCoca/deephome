"use client";
import { createContext, use, useCallback, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { I18nProvider } from "react-aria-components";
import { numbers, type Lang } from "@/src/i18n";
import { messages, type Messages } from "@/src/messages";
import { LanguageMenu, ThemeButton } from "./controls";

const Context = createContext<{ lang: Lang; setLang: (lang: Lang) => void } | null>(null);

/** The language of the page. A change shows at once and is remembered in a cookie, so the server writes the next page in it. */
export function LanguageProvider({ lang: first, children }: { lang: Lang; children: ReactNode }) {
  const [lang, set] = useState(first), router = useRouter();
  const setLang = useCallback((next: Lang) => {
    document.cookie = `lang=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next; set(next); router.refresh();
  }, [router]);
  const value = useMemo(() => ({ lang, setLang }), [lang, setLang]);
  return <Context value={value}><I18nProvider locale={numbers[lang]}>{children}</I18nProvider></Context>;
}
export function useLang() {
  const context = use(Context); if (!context) throw new Error("useLang needs a LanguageProvider");
  return context;
}
export function useText(): Messages & { lang: Lang } {
  const { lang } = useLang();
  return useMemo(() => ({ ...messages[lang], lang }), [lang]);
}
/** Language and theme, side by side in every header. */
export function Preferences() {
  const { lang, setLang } = useLang(), t = messages[lang].header;
  return <><LanguageMenu lang={lang} label={t.language} onPick={setLang}/><ThemeButton toDark={t.toDark} toLight={t.toLight}/></>;
}
