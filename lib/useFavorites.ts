"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { loginUrl, safePropertyId } from "@/lib/account-navigation";
import { saveHome } from "@/lib/saved-homes";

type Property = string | { id: string } | { mlsNumber: string };

export function useFavorites() {
  const router = useRouter();
  const [client] = useState(createClient);
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [savedDates, setSavedDates] = useState<Record<string, string>>({});
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
          setFavorites(new Set(data.map(row => String(row.mls_number))));
          setSavedDates(Object.fromEntries(data.map(row => [row.mls_number, row.created_at])));
        }
      } catch {
        if (active && owner.current === userId) setError("Your saved homes could not be loaded. Refresh to try again.");
      } finally {
        if (active && owner.current === userId) setReady(true);
      }
    }
    void load();
    return () => { active = false; };
  }, [client, userId]);

  const toggle = useCallback(async (property: Property) => {
    const id = typeof property === "string" ? property : "id" in property ? property.id : property.mlsNumber;
    if (!ready || !safePropertyId(id) || writes.current.has(id)) return false;
    if (!client || !userId) {
      router.push(loginUrl(location.pathname + location.search + location.hash, id));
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
      if (owner.current === userId) setError("This change could not be saved. Please try again.");
      return false;
    } finally {
      if (owner.current === userId) writes.current.delete(id);
    }
  }, [client, favorites, ready, router, userId]);

  return { favorites, savedDates, toggle, signedIn: Boolean(userId), ready, error };
}
