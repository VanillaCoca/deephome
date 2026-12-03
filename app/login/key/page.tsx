import type { Metadata } from "next";
import { safePropertyId, safeReturnPath } from "@/lib/account-navigation";
import { PrivateAccountForm } from "./PrivateAccountForm";

export const metadata: Metadata = {title:"Private account",robots:{index:false,follow:false}};

export default async function PrivateLogin({searchParams}: {searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const raw = await searchParams;
  const param = (key:string) => typeof raw[key] === "string" ? raw[key] : null;
  return <PrivateAccountForm signup={param("mode") === "signup"} next={safeReturnPath(param("next"))} save={safePropertyId(param("save"))}/>;
}
