"use client";
import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { useFavorites } from "@/lib/useFavorites";
import { SaveButton } from "./PropertyCard";

export function DetailActions({ id, title }: { id: string; title: string }) {
  const { favorites, ready, toggle, error } = useFavorites();
  const [share, setShare] = useState<"idle" | "copied" | "manual">("idle");
  const [url, setUrl] = useState("");
  async function copy() {
    const link = window.location.origin + "/listing/" + encodeURIComponent(id);
    setUrl(link);
    try { await navigator.clipboard.writeText(link); setShare("copied"); } catch { setShare("manual"); }
  }
  return <div className="dh-detail-actions"><button className="dh-plain-btn" onClick={copy}>{share === "copied" ? <Check size={16}/> : <Share2 size={16}/>} {share === "copied" ? "Copied" : "Share"}</button>
    <SaveButton saved={favorites.has(id)} title={title} onToggle={() => void toggle(id)} showText disabled={!ready}/>
    {share === "manual" && <input aria-label="Shareable link" value={url} readOnly onFocus={e=>e.target.select()}/>}
    {error && <p className="dh-error" role="alert">{error}</p>}
  </div>;
}
