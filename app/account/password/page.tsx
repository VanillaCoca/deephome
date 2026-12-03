"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Brand } from "@/components/discovery/SiteChrome";
import { createClient } from "@/lib/supabase/client";
import { isPrivateAccount } from "@/lib/private-account";
import styles from "@/app/login/account.module.css";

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

  return <main className={styles.page}>
    <header className={styles.header}><Brand /></header>
    <section className={styles.card}>
      <h1>{done ? "Password updated" : "Choose a new password"}</h1>
      {!ready && <p role="status" className={styles.intro}>Checking your link…</p>}
      {ready && !valid && <p className={styles.intro}>{privateAccount ? <>Your private account uses the sign-in key you saved. <Link href="/saved" className={styles.switch}>View your saved homes</Link>.</> : <>This link has expired. <Link href="/login" className={styles.switch}>Return to sign in</Link> to request another reset link.</>}</p>}
      {done ? <p className={styles.intro}><Link href="/saved" className={styles.switch}>View your saved homes</Link></p> :
        ready && valid && <form onSubmit={update} className={styles.form}>
          <label htmlFor="new-password">New password</label>
          <input type="password" id="new-password" required autoComplete="new-password" minLength={10} maxLength={512} value={password} onChange={e=>setPassword(e.target.value)}/>
          <small>Use at least 10 characters.</small>
          {error && <p role="alert" className={styles.error}>{error}</p>}
          <button className={styles.submit} disabled={busy}>{busy ? "Saving…" : "Save password"}</button>
        </form>}
    </section>
  </main>;
}
