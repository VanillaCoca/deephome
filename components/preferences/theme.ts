/**
 * Light or dark follows the system until somebody picks. Picking what the system already has goes back to following it, so
 * there is no third choice to explain. The choice is a cookie, and one script applies it before the first paint.
 * The reveal from the point of the press is BoardUI's theme-toggle (free, MIT, https://boardui.com).
 */
export const themeScript = `(()=>{const m=matchMedia("(prefers-color-scheme: dark)"),f=()=>{const p=(document.cookie.match(/(?:^|; )theme=(light|dark)/)||[])[1],d=p?p==="dark":m.matches;document.documentElement.classList.toggle("dark",d);document.querySelectorAll('meta[name="theme-color"]').forEach(x=>{x.content=d?"#121212":"#ffffff"})};window.applyTheme=f;f();m.addEventListener("change",f);document.addEventListener("DOMContentLoaded",f)})()`;

declare global { interface Window { applyTheme?: () => void } }

const DURATION = 820, EASING = "cubic-bezier(0.16, 1, 0.3, 1)";
const soft = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2"/></filter></defs><circle cx="50" cy="50" r="42" fill="white" filter="url(#blur)"/></svg>')}")`;
let running = false;

export async function toggleTheme(origin: { x: number; y: number }) {
  if (running) return;
  const next = document.documentElement.classList.contains("dark") ? "light" : "dark", system = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.cookie = `theme=${next}; path=/; max-age=${next === system ? 0 : 31536000}; samesite=lax`;
  const apply = () => window.applyTheme?.();
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return apply();
  const { x, y } = origin, size = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 2.5, style = document.createElement("style");
  style.textContent = `::view-transition-new(root){mask:${soft} no-repeat;animation:theme-reveal ${DURATION}ms ${EASING} both}@keyframes theme-reveal{from{mask-position:${x}px ${y}px;mask-size:0 0}to{mask-position:${x - size / 2}px ${y - size / 2}px;mask-size:${size}px ${size}px}}`;
  document.head.append(style); running = true;
  try { await document.startViewTransition(apply).finished; } catch { apply(); } finally { style.remove(); running = false; }
}
