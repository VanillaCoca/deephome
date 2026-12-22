"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** Who is signed in: an address, null for nobody, undefined until the browser knows. */
export function useAccount() {
  const [client] = useState(createClient), [email, setEmail] = useState<string | null | undefined>(client ? undefined : null);
  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, session) => setEmail(session?.user.email ?? (session ? "" : null)));
    return () => data.subscription.unsubscribe();
  }, [client]);
  return { client, email };
}
