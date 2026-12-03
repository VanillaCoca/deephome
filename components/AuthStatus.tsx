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

  if (!email) return <Link className="dh-account" href={loginUrl(path || "/")}
    onClick={event => { event.preventDefault(); router.push(loginUrl(location.pathname + location.search + location.hash)); }}>Sign in</Link>;

  return <div ref={panel} style={{ position: "relative" }}>
    <button className="dh-account" type="button" ref={trigger} aria-expanded={open}
      onClick={() => setOpen(value => !value)}>My account</button>
    {open && <div className="absolute right-0 top-full z-50 mt-2 grid w-60 gap-3 rounded-2xl border border-neutral-200 bg-white p-4 text-left text-sm text-neutral-900 shadow-lg">
      <span className="truncate font-medium">{isPrivateAccount(email) ? "Private key account" : email}</span>
      <Link href="/saved" onClick={() => setOpen(false)}>Saved homes</Link>
      <button type="button" className="text-left" disabled={busy} onClick={signOut}>{busy ? "Signing out…" : "Sign out"}</button>
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </div>}
  </div>;
}
