"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { RiEyeLine, RiEyeOffLine, RiKey2Line } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { AuthCard, Entry, inline, Problem, Wide } from "@/components/pages/AuthCard";
import { PageLink } from "@/components/pages/Page";
import { createClient } from "@/lib/supabase/client";
import { saveHome } from "@/lib/saved-homes";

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
        catch { setError("You are signed in, but this home could not be saved. Return to it and select the heart again."); return; }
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

  const start = !sent && !recover;
  return <AuthCard back={{ href: next, label: "Back to homes" }}
    title={sent ? "Check your inbox" : recover ? "Reset your password" : signup ? "Create your account" : "Welcome back"}
    description={sent ? recover ? <>If <Address>{email}</Address> has an account, you’ll receive a reset link. Open it in this browser.</>
      : <>Check <Address>{email}</Address> for a confirmation link. Open it in this browser to finish signing up.</>
      : recover ? "Enter your account email to request a reset link."
      : save ? "Sign in to save this home." : "Keep the homes you like and open them on any device."}
    foot={!signedIn && <>{sent || recover ? "Ready to continue?" : signup ? "Already have an account?" : "New to DeepHome?"}{" "}
      <button className={inline} type="button" disabled={busy} onClick={()=>{
        setSignup(sent || recover ? false : !signup); setRecover(false); setSent(false); setResent(false); setError(""); setPassword(""); setShowPassword(false);
      }}>{sent || signup || recover ? "Sign in" : "Create an account"}</button></>}>
    {!sent && !signedIn && <form onSubmit={submit} className="flex flex-col gap-4">
      <Entry id="account-email" label="Email address" type="email" maxLength={254} autoComplete="username" value={email} onChange={setEmail} error="Enter your full email address, such as name@example.com."/>
      {!recover && <Entry id="account-password" key={signup ? "new" : "current"} label="Password" type={showPassword ? "text" : "password"}
        minLength={signup ? 10 : 1} maxLength={512} autoComplete={signup ? "new-password" : "current-password"} value={password} onChange={setPassword}
        hint={signup ? "Use at least 10 characters." : undefined} error={signup ? "Use at least 10 characters." : "Enter your password."}
        trailing={<Button variant="ghost" size="small" iconOnly leadingIcon={showPassword ? RiEyeOffLine : RiEyeLine} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword}
          className="-me-1 bg-transparent text-text-secondary" onClick={()=>setShowPassword(v=>!v)}/>}/>}
      {start && !signup && <button className={inline + " self-end"} type="button" disabled={busy}
        onClick={()=>{ setRecover(true); setError(""); setPassword(""); }}>Forgot password?</button>}
      {(error || !client) && <Problem>{error || "Accounts are temporarily unavailable. Please try again shortly."}</Problem>}
      <Wide type="submit" disabled={busy || !client}>{busy ? "Please wait…" : recover ? "Send reset link" : signup ? "Create account" : "Sign in"}</Wide>
    </form>}
    {start && !signedIn && <PageLink variant="secondary" href={"/login/key?"+keyParams} className="-mt-1.5 h-11 w-full gap-1.5"><RiKey2Line aria-hidden className="size-[18px]"/>{signup ? "Create an account without email" : "Use a private sign-in key"}</PageLink>}
    {signedIn && error && <Problem>{error}</Problem>}
    {sent && <>{error && <Problem>{error}</Problem>}
      {resent ? <p role="status" className="text-body-regular text-text-secondary">Another link was requested.</p>
        : <Wide variant="secondary" disabled={busy} onClick={resend}>{busy ? "Sending…" : "Request another link"}</Wide>}</>}
    {signedIn && <Link href={next} className={inline + " self-start"}>Continue to DeepHome</Link>}
  </AuthCard>;
}
const Address = ({ children }: { children: string }) => <strong className="text-body-medium break-all text-text-primary">{children}</strong>;
