import { redirect } from "next/navigation";
import { signInUrl } from "@/lib/account-navigation";

type Params = Promise<Record<string, string | string[] | undefined>>;
/** See app/login/page.tsx. */
export default async function KeyPage({ searchParams }: { searchParams: Params }) {
  const params = await searchParams, first = (key: string) => typeof params[key] === "string" ? params[key] as string : null;
  redirect(signInUrl(first("next"), first("mode") === "signup" ? "newKey" : "key", first("save")));
}
