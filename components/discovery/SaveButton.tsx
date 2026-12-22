import { Heart } from "lucide-react";

export function SaveButton({ saved, onToggle, title, showText = false, disabled = false }: { saved: boolean; onToggle: () => void; title: string; showText?: boolean; disabled?: boolean }) {
  return <button type="button" className={showText ? "dh-button" : "dh-save"} aria-label={showText ? undefined : `Save ${title}`} aria-pressed={saved} onClick={onToggle} disabled={disabled}>
    <Heart size={20} fill={saved ? "currentColor" : "none"} aria-hidden="true"/>{showText && (saved ? "Saved" : "Save")}
  </button>;
}
