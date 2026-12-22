"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { loginUrl } from "@/lib/account-navigation";
import { isPrivateAccount } from "@/lib/private-account";

export function AuthStatus() {
  const [client] = useState(createClient);
  const [email, setEmail] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const path = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, session) => setEmail(session?.user.email ?? null));
    return () => data.subscription.unsubscribe();
  }, [client]);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (!panel.current?.contains(event.target as Node)) setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); }
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  async function signOut() {
    if (!client || busy) return;
    setBusy(true);
    setError("");
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
      setOpen(false);
      router.refresh();
    } catch {
      setError("Sign out failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  // The sign-in page does not need a link to itself.
  if (!email) return path?.startsWith("/login") ? null : <Link href={loginUrl(path || "/")}
    onClick={event => { event.preventDefault(); router.push(loginUrl(location.pathname + location.search + location.hash)); }}>Sign in</Link>;

  return <div ref={panel} className="dh-account">
    <button type="button" ref={trigger} aria-expanded={open}
      onClick={() => setOpen(value => !value)}>Account</button>
    {open && <div className="dh-account-menu">
      <span>{isPrivateAccount(email) ? "Private key account" : email}</span>
      <Link href="/saved" onClick={() => setOpen(false)}>Saved homes</Link>
      <button type="button" disabled={busy} onClick={signOut}>{busy ? "Signing out…" : "Sign out"}</button>
      {error && <p role="alert" className="dh-error">{error}</p>}
    </div>}
  </div>;
}
