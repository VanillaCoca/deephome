"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, Heart, KeyRound } from "lucide-react";
import { Brand } from "@/components/discovery/SiteChrome";
import { createClient } from "@/lib/supabase/client";
import { saveHome } from "@/lib/saved-homes";
import styles from "./account.module.css";

interface Props { next: string; save: string | null; initialSignUp: boolean; failedLink: boolean; }

export function AccountForm({ next, save, initialSignUp, failedLink }: Props) {
  const [client] = useState(createClient);
  const [signup, setSignup] = useState(initialSignUp);
  const [recover, setRecover] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [resent, setResent] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState(failedLink ? "This link could not start a session in this browser. If you confirmed your email, sign in here. You can request a new link if needed." : "");
  const keyParams = new URLSearchParams({next});
  if (save) keyParams.set("save",save);
  if (signup) keyParams.set("mode","signup");

  function callbackUrl() {
    const callback = new URL("/auth/callback", location.origin);
    callback.searchParams.set("next", recover ? "/account/password" : next);
    if (save && !recover) callback.searchParams.set("save", save);
    return callback.toString();
  }

  async function resend() {
    if (!client || busy) return;
    setBusy(true);
    setError("");
    try {
      const { error } = recover
        ? await client.auth.resetPasswordForEmail(email.trim(), { redirectTo: callbackUrl() })
        : await client.auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: callbackUrl() } });
      if (error) throw error;
      setResent(true);
    } catch {
      setError("Another email could not be sent right now. Please try again later.");
    } finally { setBusy(false); }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !client) return;
    setBusy(true);
    setError("");
    try {
      const credentials = { email: email.trim(), password };
      if (recover) {
        const { error } = await client.auth.resetPasswordForEmail(credentials.email, { redirectTo: callbackUrl() });
        if (error) throw error;
        setSent(true);
        return;
      }
      const result = signup
        ? await client.auth.signUp({ ...credentials, options: { emailRedirectTo: callbackUrl() } })
        : await client.auth.signInWithPassword(credentials);
      if (result.error) throw result.error;
      if (!result.data.session) { setSent(true); return; }
      setSignedIn(true);
      if (save) {
        try { await saveHome(client, result.data.session.user.id, save); }
        catch { setError("You are signed in, but this property could not be saved. Return to the property and select the heart again."); return; }
      }
      window.location.assign(next);
    } catch (failure) {
      const code = (failure as { code?: string }).code;
      const message: Record<string,string> = {
        invalid_credentials: "The email or password is incorrect.",
        weak_password: "Choose a longer password that is harder to guess.",
        user_already_exists: "An account already uses this email. Sign in to continue.",
        email_not_confirmed: "Confirm your email before signing in.",
        over_request_rate_limit: "Too many attempts. Wait a moment, then try again.",
        over_email_send_rate_limit: recover ? "Email delivery is at capacity. Request a reset link again later." : "Email delivery is at capacity. Try again later, or create an account with a private sign-in key."
      };
      setError(message[code || ""] || "We couldn’t reach your account. Please try again.");
    } finally { setBusy(false); }
  }

  return <main className={styles.page}>
    <header className={styles.header}><Brand /><Link href={next} className={styles.back}><ArrowLeft size={16}/>Back to exploring</Link></header>
    <section className={styles.card} aria-labelledby="account-title">
      <div className={styles.mark} aria-hidden="true"><Heart size={26}/></div>
      <h1 id="account-title">{sent ? "Check your inbox" : recover ? "Reset your password" : signup ? "Create your account" : "Welcome back"}</h1>
      <p className={styles.intro}>{sent ? recover ? <>If <strong>{email}</strong> has an account, you’ll receive a reset link. Open it in this browser.</>
        : <>Check <strong>{email}</strong> for a confirmation link. Open it in this browser to finish signing up.</>
        : recover ? "Enter your account email to request a reset link."
        : save ? "Sign in to save this property to your shortlist." : "Save the homes you like and revisit them on any device."}</p>
      {!sent && !signedIn && <form onSubmit={submit} className={styles.form}>
        <label htmlFor="account-email">Email address</label>
        <input id="account-email" type="email" required maxLength={254} autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/>
        {!recover && <><label htmlFor="account-password">Password</label>
        <div className={styles.password}><input id="account-password" type={showPassword ? "text" : "password"} required
          minLength={signup ? 10 : 1} maxLength={512} autoComplete={signup ? "new-password" : "current-password"} value={password} onChange={e=>setPassword(e.target.value)}/>
          <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}
            onClick={()=>setShowPassword(v=>!v)}>{showPassword ? <EyeOff size={19}/> : <Eye size={19}/>}</button></div>
        {signup ? <small>Use at least 10 characters.</small> : <button className={styles.forgot} type="button" disabled={busy}
          onClick={()=>{ setRecover(true); setError(""); setPassword(""); }}>Forgot password?</button>}</>}
        {(error || !client) && <p className={styles.error} role="alert">{error || "Accounts are temporarily unavailable. Please try again shortly."}</p>}
        <button className={styles.submit} disabled={busy || !client}>{busy ? "Please wait…" : recover ? "Send reset link" : signup ? "Create account" : "Sign in"}</button>
      </form>}
      {!sent && !signedIn && !recover && <Link href={"/login/key?"+keyParams} className={styles.alternative}><KeyRound size={17}/>{signup ? "Create an account without email" : "Use a private sign-in key"}</Link>}
      {signedIn && error && <p className={styles.error} role="alert">{error}</p>}
      {sent && <div>{error && <p className={styles.error} role="alert">{error}</p>}
        {resent ? <p role="status">Another link was requested.</p> :
          <button className={styles.switch} type="button" disabled={busy} onClick={resend}>{busy ? "Sending…" : "Request another link"}</button>}</div>}
      {signedIn && <Link href={next} className={styles.switch}>Continue exploring</Link>}
      {!signedIn && <div className={styles.footer}>{sent || recover ? "Ready to continue?" : signup ? "Already have an account?" : "New to Deephome?"}{" "}
        <button className={styles.switch} type="button" disabled={busy} onClick={()=>{
          setSignup(sent || recover ? false : !signup); setRecover(false); setSent(false); setResent(false); setError(""); setPassword(""); setShowPassword(false);
        }}>{sent || signup || recover ? "Sign in" : "Create an account"}</button></div>}
    </section>
  </main>;
}
