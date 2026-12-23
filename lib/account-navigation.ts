export function safeReturnPath(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(value)) return "/";
  const base = "https://deephome.invalid";
  try {
    const url = new URL(value, base);
    return url.origin === base && !/^\/(?:auth|login)(?:\/|$)/.test(url.pathname)
      ? url.pathname + url.search + url.hash
      : "/";
  } catch {
    return "/";
  }
}

export function safePropertyId(value: string | null) {
  return value && /^[a-z0-9][a-z0-9_.:-]{0,199}$/i.test(value) ? value : null;
}

/** What the sign-in dialog can open with. "failed" is an e-mail link that did not work, "password" comes from a reset link. */
export const signInViews = ["in", "up", "key", "newKey", "password", "failed"] as const;
export type SignInView = (typeof signInViews)[number];

/** Signing in is a dialog over whatever page somebody is on. An address like this opens it, for e-mails and old links. */
export function signInUrl(path: string | null, view: SignInView = "in", property?: string | null) {
  const url = new URL(safeReturnPath(path), "https://deephome.invalid");
  url.searchParams.set("signin", view);
  if (property && safePropertyId(property)) url.searchParams.set("save", property);
  return url.pathname + url.search + url.hash;
}
