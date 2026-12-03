import { credentialsFromPrivateKey } from "../../../lib/private-account.ts";

const origins = new Set(["https://app.deephome.ca", "https://deephome.vercel.app", "http://localhost:3000", "http://127.0.0.1:3000"]);
const encoder = new TextEncoder();

function privateKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const encoded = btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  return "dh1_" + encoded;
}

function clientNetwork(request: Request): string {
  // On the hosted endpoint Cloudflare supplies this header. A missing address shares one quota.
  const ip = (request.headers.get("cf-connecting-ip") || "").trim().toLowerCase();
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(ip) && ip.split(".").every(part => Number(part) <= 255)) return ip;
  if (!/^[0-9a-f:]{2,39}$/.test(ip) || !ip.includes(":")) return "unknown";
  try {
    const canonical = new URL("http://[" + ip + "]").hostname.slice(1, -1);
    const [left, right = ""] = canonical.split("::");
    const prefix = left.split(":").filter(Boolean);
    const suffix = right.split(":").filter(Boolean);
    return prefix.concat(Array(8 - prefix.length - suffix.length).fill("0"), suffix).slice(0, 4).join(":") + "::/64";
  } catch {
    return "unknown";
  }
}

async function networkBucket(network: string, secret: string): Promise<string> {
  const hmac = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", hmac, encoder.encode("deephome:signup:ip:v1:" + network)));
  return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
}

async function isEmptyObject(request: Request): Promise<boolean> {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json" || !request.body) return false;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let raw = "";
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > 256) { await reader.cancel(); return false; }
    raw += decoder.decode(value, { stream: true });
  }
  return /^\s*\{\s*\}\s*$/.test(raw + decoder.decode());
}

export async function handleSignup(request: Request, env: (name: string) => string | undefined, send: typeof fetch = fetch): Promise<Response> {
  const origin = request.headers.get("origin");
  const headers = new Headers({ "cache-control": "no-store", vary: "Origin", "content-type": "application/json" });
  const answer = (status: number, payload: unknown) => new Response(JSON.stringify(payload), { status, headers });
  if (origin && !origins.has(origin)) return answer(403, { error: "origin_not_allowed" });
  if (origin) headers.set("access-control-allow-origin", origin);
  headers.set("access-control-allow-headers", "apikey, authorization, content-type, x-client-info");
  headers.set("access-control-allow-methods", "POST, OPTIONS");
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return answer(405, { error: "method_not_allowed" });
  try {
    const apiKey = request.headers.get("apikey");
    const publicKeys = Object.values(JSON.parse(env("SUPABASE_PUBLISHABLE_KEYS") || "{}"));
    if (!apiKey || !(apiKey === env("SUPABASE_ANON_KEY") || publicKeys.includes(apiKey))) return answer(403, { error: "invalid_client" });
    if (!(await isEmptyObject(request))) return answer(400, { error: "invalid_request" });
    const originUrl = env("SUPABASE_URL");
    const secret = env("SUPABASE_SERVICE_ROLE_KEY");
    if (!originUrl || !secret) return answer(503, { error: "signup_unavailable" });
    const adminHeaders = { "content-type": "application/json", apikey: secret, authorization: "Bearer " + secret };
    const bucket = await networkBucket(clientNetwork(request), secret);
    const permit = await send(originUrl + "/rest/v1/rpc/reserve_private_signup", {
      method: "POST", headers: adminHeaders, body: JSON.stringify({ ip_bucket: bucket }), signal: AbortSignal.timeout(8000)
    });
    if (!permit.ok) return answer(503, { error: "signup_unavailable" });
    const wait = await permit.json();
    if (!Number.isInteger(wait) || wait < 0) return answer(503, { error: "signup_unavailable" });
    if (wait) {
      headers.set("retry-after", String(wait));
      return answer(429, { error: "too_many_accounts" });
    }
    const key = privateKey();
    const credentials = await credentialsFromPrivateKey(key);
    const created = await send(originUrl + "/auth/v1/admin/users", {
      method: "POST", headers: adminHeaders, signal: AbortSignal.timeout(12000),
      body: JSON.stringify({ ...credentials, email_confirm: true, app_metadata: { account_type: "private_key" } })
    });
    // Never update an existing identity on a collision. A retry receives newly generated entropy.
    if (!created.ok) return answer(503, { error: "signup_unavailable" });
    return answer(201, { key });
  } catch {
    // Request bodies, authorization headers and the one-time response must never be logged.
    return answer(503, { error: "signup_unavailable" });
  }
}
