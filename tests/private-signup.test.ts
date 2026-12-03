import assert from "node:assert/strict";
import test from "node:test";
import { credentialsFromPrivateKey } from "../lib/private-account";
import { handleSignup } from "../supabase/functions/private-signup/signup";

const site = "https://app.deephome.ca";
const configuration: Record<string, string> = {
  SUPABASE_URL: "https://example.invalid",
  SUPABASE_PUBLISHABLE_KEYS: '{"default":"public-test-key"}',
  SUPABASE_SERVICE_ROLE_KEY: "test-only-server-key"
};
const env = (key: string) => configuration[key];
const request = (body = "{}", extra = {}) => new Request("https://example.invalid/private-signup", {
  method: "POST", headers: { "content-type": "application/json", apikey: "public-test-key", origin: site, ...extra }, body
});
const never: typeof fetch = async () => { throw new Error("Unexpected upstream request"); };

test("canonical web origin can preflight the Supabase client headers", async () => {
  const preflight = new Request("https://example.invalid/private-signup", { method: "OPTIONS", headers: {
    origin: site, "access-control-request-method": "POST",
    "access-control-request-headers": "apikey,authorization,content-type,x-client-info"
  } });
  const result = await handleSignup(preflight, env, never);
  assert.equal(result.status, 204);
  assert.equal(result.headers.get("access-control-allow-origin"), site);
  assert.deepEqual(result.headers.get("access-control-allow-headers")?.split(", ").sort(), ["apikey","authorization","content-type","x-client-info"]);
});

test("signup accepts an empty object from an allowed client and returns only a private key", async () => {
  const paths: string[] = [];
  let created: Record<string, unknown> = {};
  const upstream: typeof fetch = async (url, options) => {
    paths.push(new URL(String(url)).pathname);
    const data = JSON.parse(String(options?.body));
    if (paths.length === 1) {
      assert.match(data.ip_bucket, /^[0-9a-f]{64}$/);
      return Response.json(0);
    }
    created = data;
    return Response.json({ id: "test-only-id" }, { status: 201 });
  };
  const result = await handleSignup(request(), env, upstream);
  assert.equal(result.status, 201);
  assert.equal(result.headers.get("cache-control"), "no-store");
  const data = await result.json();
  assert.deepEqual(Object.keys(data), ["key"]);
  assert.match(data.key, /^dh1_[A-Za-z0-9_-]{43}$/);
  const expected = await credentialsFromPrivateKey(data.key);
  assert.ok(created.email === expected.email && created.password === expected.password);
  assert.equal(created.email_confirm, true);
  assert.deepEqual(paths, ["/rest/v1/rpc/reserve_private_signup", "/auth/v1/admin/users"]);
});

test("denied quota prevents creation and includes retry interval", async () => {
  let calls = 0;
  const result = await handleSignup(request(), env, async () => {
    calls++;
    return Response.json(900);
  });
  assert.equal(result.status, 429);
  assert.equal(result.headers.get("retry-after"), "900");
  assert.equal(calls, 1);
});

test("invalid origin, client key and supplied identities cannot reach upstreams", async () => {
  assert.equal((await handleSignup(request("{}", { origin: "https://not-deephome.invalid" }), env, never)).status, 403);
  assert.equal((await handleSignup(request("{}", { apikey: "unrecognized" }), env, never)).status, 403);
  assert.equal((await handleSignup(request('{"email":"example@example.invalid"}'), env, never)).status, 400);
  assert.equal((await handleSignup(request(" ".repeat(257)), env, never)).status, 400);
});

test("a collision or upstream failure reveals no credential and performs no account update", async () => {
  let calls = 0;
  const result = await handleSignup(request(), env, async () => {
    calls++;
    return calls === 1 ? Response.json(0) : Response.json({ code: "email_exists" }, { status: 422 });
  });
  assert.equal(result.status, 503);
  assert.deepEqual(await result.json(), { error: "signup_unavailable" });
  assert.equal(calls, 2);
  assert.equal((await handleSignup(request(), env, () => Promise.resolve(Response.json({ unexpected: true })))).status, 503);
});
