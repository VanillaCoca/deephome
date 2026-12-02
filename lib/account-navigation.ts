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

export function loginUrl(path: string, property?: string) {
  const params = new URLSearchParams({ next: safeReturnPath(path) });
  if (property && safePropertyId(property)) params.set("save", property);
  return `/login?${params.toString()}`;
}
