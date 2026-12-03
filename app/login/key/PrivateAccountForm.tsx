"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy, KeyRound } from "lucide-react";
import { Brand } from "@/components/discovery/SiteChrome";
import { credentialsFromPrivateKey } from "@/lib/private-account";
import { loginUrl } from "@/lib/account-navigation";
import { createClient } from "@/lib/supabase/client";
import { saveHome } from "@/lib/saved-homes";
import styles from "../account.module.css";

interface Props { signup: boolean; next: string; save: string | null }

export function PrivateAccountForm({signup,next,save}:Props) {
  const [client] = useState(createClient);
  const [issued,setIssued] = useState("");
  const [typed,setTyped] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [copied,setCopied] = useState(false);
  const [signedIn,setSignedIn] = useState(false);
  const emailPath = loginUrl(next,save || undefined);
  const options = new URLSearchParams({next});
  if (save) options.set("save",save);
  if (!signup) options.set("mode","signup");

  async function issueKey() {
    if (!client || busy || issued) return;
    setBusy(true); setError("");
    try {
      const {data,error} = await client.functions.invoke("private-signup",{body:{}});
      if (error || typeof data?.key !== "string" || !/^dh1_[A-Za-z0-9_-]{43}$/.test(data.key)) {
        setError(error?.context?.status === 429 ? "Too many accounts were created recently. Try again later or use email." : "A sign-in key could not be issued. Try again or use email.");
        return;
      }
      setIssued(data.key);
    } catch {
      setError("Couldn’t reach the account service. Check your connection and try again.");
    } finally { setBusy(false); }
  }

  async function enter(event: FormEvent) {
    event.preventDefault();
    if (!client || busy) return;
    setBusy(true); setError("");
    try {
      const credentials = await credentialsFromPrivateKey(issued || typed);
      const {data,error} = await client.auth.signInWithPassword(credentials);
      if (error || !data.session) {
        setError(error?.status === 429 ? "Too many sign-in attempts. Please try again later." : "That key could not sign you in. Check that you copied the complete key.");
        return;
      }
      setSignedIn(true); setIssued(""); setTyped("");
      if (save) {
        try { await saveHome(client,data.session.user.id,save); }
        catch { setError("You’re signed in. Return to the property and select the heart to save it."); return; }
      }
      window.location.replace(next);
    } catch (failure) {
      setError(failure instanceof Error && failure.message === "invalid-key"
        ? "Enter your complete sign-in key, starting with dh1_."
        : "Couldn’t sign in. Check your connection and try again.");
    } finally { setBusy(false); }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(issued); setCopied(true); }
    catch { setError("Select the key and copy it manually."); }
  }

  return <main className={styles.page}>
    <header className={styles.header}><Brand/><Link className={styles.back} href={emailPath}><ArrowLeft size={16}/>Use email</Link></header>
    <section className={styles.card} aria-labelledby="private-title">
      <div className={styles.mark} aria-hidden="true"><KeyRound size={25}/></div>
      <h1 id="private-title">{issued ? "Save your sign-in key" : signup ? "Create a private account" : "Sign in with your key"}</h1>
      <p className={styles.intro}>{issued ? "Keep this key in your password manager before continuing. Anyone with it can open your account. Deephome can’t replace a lost key." : signup ? "Save homes across devices with one private key. You can get started immediately, without an email address." : "Enter the key you saved when you created your private account."}</p>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {!client && <p role="alert" className={styles.error}>Accounts are temporarily unavailable. Try again shortly.</p>}
      {signedIn ? <Link href={next} className={styles.switch}>Continue exploring</Link>
        : signup && !issued ? <button type="button" className={styles.submit+" "+styles.full} onClick={issueKey} disabled={busy || !client}>{busy ? "Creating account…" : "Create private account"}</button>
        : <form className={styles.form} onSubmit={enter}>
          <label htmlFor="private-key">{issued ? "Your sign-in key" : "Sign-in key"}</label>
          {issued ? <><textarea id="private-key" className={styles.keyBox} readOnly spellCheck={false} value={issued} onFocus={e=>e.currentTarget.select()}/>
              <button className={styles.copy} type="button" onClick={copy}>{copied ? <Check size={16}/> : <Copy size={16}/>}<span aria-live="polite">{copied ? "Copied" : "Copy key"}</span></button></>
            : <input id="private-key" type="password" autoComplete="current-password" required spellCheck={false} autoCapitalize="none" maxLength={96} value={typed} onChange={e=>setTyped(e.target.value)} placeholder="dh1_…"/>}
          <button className={styles.submit} disabled={busy || !client}>{busy ? "Signing in…" : issued ? "I’ve saved my key" : "Sign in with key"}</button>
        </form>}
      {!issued && !signedIn && <div className={styles.footer}><Link className={styles.switch} href={"/login/key?"+options} key={signup ? "login":"create"}>{signup ? "Already have a key? Sign in" : "Create a private account"}</Link></div>}
    </section>
  </main>;
}
