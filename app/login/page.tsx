import type { Metadata } from "next";
import { safePropertyId, safeReturnPath } from "@/lib/account-navigation";
import { AccountForm } from "./AccountForm";

export const metadata: Metadata = { title: "Your account · Deephome" };

type Params = Promise<Record<string, string | string[] | undefined>>;
export default async function LoginPage({ searchParams }: { searchParams: Params }) {
  const params = await searchParams;
  const first = (key: string) => typeof params[key] === "string" ? params[key] as string : null;
  return <AccountForm next={safeReturnPath(first("next"))} save={safePropertyId(first("save"))}
    initialSignUp={first("mode") === "signup"} failedLink={Boolean(first("error"))}/>;
}
