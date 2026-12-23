import { redirect } from "next/navigation";
import { signInUrl } from "@/lib/account-navigation";

type Params = Promise<Record<string, string | string[] | undefined>>;
/** Signing in is a dialog now. Old links and e-mails still arrive here and are sent on to it. */
export default async function LoginPage({ searchParams }: { searchParams: Params }) {
  const params = await searchParams, first = (key: string) => typeof params[key] === "string" ? params[key] as string : null;
  redirect(signInUrl(first("next"), first("error") ? "failed" : first("mode") === "signup" ? "up" : "in", first("save")));
}
