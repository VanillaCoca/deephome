"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/base/buttons/button";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { loginUrl } from "@/lib/account-navigation";
import { isPrivateAccount } from "@/lib/private-account";
import { Problem } from "./AuthCard";
import { Page, PageLink, Title } from "./Page";
import { useAccount } from "./useAccount";

/** Who is signed in, and the way out. */
export function Account() {
  const { client, email } = useAccount(), router = useRouter(), [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function signOut() {
    if (!client || busy) return;
    setBusy(true); setError("");
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
      router.refresh();
    } catch { setError("Sign out failed. Try again."); } finally { setBusy(false); }
  }
  return <Page><Title>Account</Title>
    {email === undefined ? <div aria-busy="true" className="mt-6"><Skeleton className="h-6 w-64"/></div>
      : email === null ? <><p className="mt-4 text-headline-regular text-text-secondary">You are not signed in.</p><PageLink href={loginUrl("/account")} className="mt-6">Sign in</PageLink></>
      : <><p className="mt-4 text-headline-regular break-all text-text-secondary">{isPrivateAccount(email) ? "Private key account" : email}</p>
        <div className="mt-6 flex flex-wrap gap-2"><PageLink href="/saved">Saved homes</PageLink><Button variant="secondary" className="rounded-full px-4" disabled={busy} onClick={signOut}>{busy ? "Signing out…" : "Sign out"}</Button></div>
        {error && <div className="mt-4"><Problem>{error}</Problem></div>}</>}
  </Page>;
}
