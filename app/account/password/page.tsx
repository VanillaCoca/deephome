"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { AuthCard, Entry, inline, Problem, Wide } from "@/components/pages/AuthCard";
import { PageLink } from "@/components/pages/Page";
import { createClient } from "@/lib/supabase/client";
import { isPrivateAccount } from "@/lib/private-account";

export default function PasswordPage() {
  const [client] = useState(createClient);
  const [ready, setReady] = useState(false);
  const [valid, setValid] = useState(false);
  const [privateAccount,setPrivateAccount] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!client) { setReady(true); return; }
    let active = true;
    client.auth.getUser().then(({ data }) => {
      if (active) {
        const keyAccount = isPrivateAccount(data.user?.email);
        setPrivateAccount(keyAccount);
        setValid(Boolean(data.user) && !keyAccount);
      }
    }).catch(() => {}).finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, [client]);

  async function update(event: FormEvent) {
    event.preventDefault();
    if (!client || !valid || busy) return;
    setBusy(true); setError("");
    try {
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
      setPassword(""); setDone(true);
    } catch (failure) {
      setError((failure as { code?: string }).code === "same_password"
        ? "Choose a different password from your current one."
        : "We couldn’t update your password. Request a new reset link and try again.");
    } finally { setBusy(false); }
  }

  return <AuthCard title={done ? "Password updated" : "Choose a new password"}
    description={done ? "Use it the next time you sign in." : !ready ? "Checking your link…" : valid ? undefined
      : privateAccount ? <>Your private account uses the sign-in key you saved. <Link href="/saved" className={inline}>View your saved homes</Link>.</>
      : <>This link has expired. <Link href="/login" className={inline}>Return to sign in</Link> to request another reset link.</>}>
    {done ? <PageLink href="/saved" className="h-11 w-full">View your saved homes</PageLink> : ready && valid && <form onSubmit={update} className="flex flex-col gap-4">
      <Entry id="new-password" label="New password" type="password" autoComplete="new-password" minLength={10} maxLength={512} value={password} onChange={setPassword} hint="Use at least 10 characters." error="Use at least 10 characters."/>
      {error && <Problem>{error}</Problem>}
      <Wide type="submit" disabled={busy}>{busy ? "Saving…" : "Save password"}</Wide>
    </form>}
  </AuthCard>;
}
