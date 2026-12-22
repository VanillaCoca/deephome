"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { RiCheckLine, RiFileCopyLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Textarea } from "@/components/base/textarea/textarea";
import { AuthCard, Entry, inline, Problem, Wide } from "@/components/pages/AuthCard";
import { credentialsFromPrivateKey } from "@/lib/private-account";
import { loginUrl } from "@/lib/account-navigation";
import { createClient } from "@/lib/supabase/client";
import { saveHome } from "@/lib/saved-homes";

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
        catch { setError("You’re signed in. Return to the home and select the heart to save it."); return; }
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

  return <AuthCard back={{ href: emailPath, label: "Use email instead" }}
    title={issued ? "Save your sign-in key" : signup ? "Create a private account" : "Sign in with your key"}
    description={issued ? "Keep this key in your password manager before continuing. Anyone with it can open your account. DeepHome can’t replace a lost key." : signup ? "Save homes across devices with one private key. You can get started immediately, without an email address." : "Enter the key you saved when you created your private account."}
    foot={!issued && !signedIn && <Link className={inline} href={"/login/key?"+options} key={signup ? "login":"create"}>{signup ? "Already have a key? Sign in" : "Create a private account"}</Link>}>
    {error && <Problem>{error}</Problem>}
    {!client && <Problem>Accounts are temporarily unavailable. Try again shortly.</Problem>}
    {signedIn ? <Link href={next} className={inline + " self-start"}>Continue to DeepHome</Link>
      : signup && !issued ? <Wide onClick={issueKey} disabled={busy || !client}>{busy ? "Creating account…" : "Create private account"}</Wide>
      : <form className="flex flex-col gap-4" onSubmit={enter}>
        {issued ? <div className="flex flex-col items-start gap-2"><Textarea id="private-key" label="Your sign-in key" isReadOnly spellCheck="false" rows={2} resize="none" inputClassName="break-all tabular-nums" value={issued} onFocus={e=>e.currentTarget.select()}/>
            <Button variant="secondary" size="small" className="rounded-full" leadingIcon={copied ? RiCheckLine : RiFileCopyLine} onClick={copy}><span aria-live="polite">{copied ? "Copied" : "Copy key"}</span></Button></div>
          : <Entry id="private-key" label="Sign-in key" type="password" autoComplete="current-password" spellCheck="false" maxLength={96} value={typed} onChange={setTyped} placeholder="dh1_…" error="Enter your complete sign-in key, starting with dh1_."/>}
        <Wide type="submit" disabled={busy || !client}>{busy ? "Signing in…" : issued ? "I’ve saved my key" : "Sign in with key"}</Wide>
      </form>}
  </AuthCard>;
}
