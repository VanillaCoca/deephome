"use client";
import { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { useFavorites } from "@/lib/useFavorites";
import { SaveButton } from "./SaveButton";

export function DetailActions({ id, title }: { id: string; title: string }) {
  const { favorites, ready, toggle, error } = useFavorites();
  const [share, setShare] = useState<"idle" | "copied" | "manual">("idle");
  const [url, setUrl] = useState("");
  async function copy() {
    const link = window.location.origin + "/listing/" + encodeURIComponent(id);
    setUrl(link);
    try { await navigator.clipboard.writeText(link); setShare("copied"); } catch { setShare("manual"); }
  }
  return <>
    <SaveButton saved={favorites.has(id)} title={title} onToggle={() => void toggle(id)} showText disabled={!ready}/>
    <button type="button" className="dh-button" onClick={copy}>{share === "copied" ? <Check size={20} aria-hidden="true"/> : <Link2 size={20} aria-hidden="true"/>}<span aria-live="polite">{share === "copied" ? "Link copied" : "Copy link"}</span></button>
    {share === "manual" && <input className="dh-input" aria-label="Link to this home" value={url} readOnly onFocus={event => event.target.select()}/>}
    {error && <p className="dh-error" role="alert">{error}</p>}
  </>;
}
