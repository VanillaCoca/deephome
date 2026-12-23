import "server-only";
import { cookies, headers } from "next/headers";
import { isLang, negotiate, type Lang } from "@/src/i18n";

/** What the reader picked, else what their browser asks for. */
export async function pageLang(): Promise<Lang> {
  const picked = (await cookies()).get("lang")?.value;
  return isLang(picked) ? picked : negotiate((await headers()).get("accept-language"));
}
