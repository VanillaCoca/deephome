"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Problem } from "@/components/account/parts";
import { useSignIn } from "@/components/account/SignIn";
import { Button } from "@/components/base/buttons/button";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { useText } from "@/components/preferences/Language";
import { isPrivateAccount } from "@/lib/private-account";
import { PageLink, Title } from "./parts";
import { useAccount } from "./useAccount";

/** Who is signed in, and the way out. */
export function Account() {
  const { client, email } = useAccount(), { ask } = useSignIn(), router = useRouter(), text = useText(), t = text.account, [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  async function signOut() {
    if (!client || busy) return;
    setBusy(true); setFailed(false);
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
      router.refresh();
    } catch { setFailed(true); } finally { setBusy(false); }
  }
  return <><Title>{t.title}</Title>
    {email === undefined ? <div aria-busy="true" className="mt-6"><Skeleton className="h-6 w-64"/></div>
      : email === null ? <><p className="mt-4 text-headline-regular text-text-secondary">{t.out}</p><Button className="mt-6 rounded-full px-4" onClick={() => ask()}>{text.header.signIn}</Button></>
      : <><p className="mt-4 text-headline-regular break-all text-text-secondary">{isPrivateAccount(email) ? t.key : email}</p>
        <div className="mt-6 flex flex-wrap gap-2"><PageLink href="/saved">{t.saved}</PageLink><Button variant="secondary" className="rounded-full px-4" disabled={busy} onClick={signOut}>{busy ? t.signingOut : t.signOut}</Button></div>
        {failed && <div className="mt-4"><Problem>{t.failed}</Problem></div>}</>}
  </>;
}
