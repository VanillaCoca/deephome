"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { safePropertyId } from "@/lib/account-navigation";
import { saveHome, SAVED } from "@/lib/saved-homes";
import { useSignIn } from "@/components/account/SignIn";

type Property = string | { id: string } | { mlsNumber: string };

export function useFavorites() {
  const { ask } = useSignIn();
  const [client] = useState(createClient);
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [savedDates, setSavedDates] = useState<Record<string, string>>({});
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<"load" | "save" | null>(null);
  const owner = useRef<string | null | undefined>(undefined);
  const writes = useRef(new Set<string>());

  useEffect(() => {
    if (!client) {
      setUserId(null);
      return;
    }
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      const id = session?.user.id ?? null;
      if (owner.current === id) return;
      owner.current = id;
      writes.current.clear();
      setFavorites(new Set());
      setSavedDates({});
      setError(null);
      setReady(false);
      setUserId(id);
    });
    return () => data.subscription.unsubscribe();
  }, [client]);

  useEffect(() => {
    if (userId === undefined) return;
    if (!client || !userId) {
      setReady(true);
      return;
    }
    let active = true;
    async function load() {
      try {
        const { data, error: loadError } = await client!.from("favorites")
          .select("mls_number,created_at").eq("user_id", userId);
        if (loadError) throw loadError;
        if (active && owner.current === userId) {
          setFavorites(all => new Set([...all, ...data.map(row => String(row.mls_number))]));
          setSavedDates(all => ({ ...all, ...Object.fromEntries(data.map(row => [row.mls_number, row.created_at])) }));
        }
      } catch {
        if (active && owner.current === userId) setError("load");
      } finally {
        if (active && owner.current === userId) setReady(true);
      }
    }
    void load();
    return () => { active = false; };
  }, [client, userId]);

  // A home that was saved by signing in for it. The list may have been read just before it was written.
  useEffect(() => {
    const added = (event: Event) => { const id = (event as CustomEvent<string>).detail; setFavorites(all => new Set(all).add(id)); setSavedDates(all => ({ ...all, [id]: new Date().toISOString() })); };
    addEventListener(SAVED, added);
    return () => removeEventListener(SAVED, added);
  }, []);

  const toggle = useCallback(async (property: Property) => {
    const id = typeof property === "string" ? property : "id" in property ? property.id : property.mlsNumber;
    if (!ready || !safePropertyId(id) || writes.current.has(id)) return false;
    if (!client || !userId) {
      ask({ save: id });
      return false;
    }
    writes.current.add(id);
    const adding = !favorites.has(id);
    setError(null);
    try {
      if (adding) await saveHome(client, userId, id);
      else {
        const { error } = await client.from("favorites").delete().eq("user_id", userId).eq("mls_number", id);
        if (error) throw error;
      }
      if (owner.current !== userId) return false;
      setFavorites(previous => {
        const next = new Set(previous);
        if (adding) next.add(id);
        else next.delete(id);
        return next;
      });
      return true;
    } catch {
      if (owner.current === userId) setError("save");
      return false;
    } finally {
      if (owner.current === userId) writes.current.delete(id);
    }
  }, [ask, client, favorites, ready, userId]);

  return { favorites, savedDates, toggle, signedIn: Boolean(userId), ready, error };
}
