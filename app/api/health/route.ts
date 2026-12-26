import { NextResponse } from "next/server";
import { SUPABASE_ANON_KEY, SUPABASE_URL, hasSupabase } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

const KEEP = 5 * 60_000;
let good = 0;
/** Whether the accounts answer. It asks their database one question that gives nothing back to somebody who is not signed in, and a good answer holds for five minutes. */
async function accounts() {
  if (!hasSupabase) return false;
  if (Date.now() - good < KEEP) return true;
  const up = await fetch(`${SUPABASE_URL}/rest/v1/favorites?select=created_at&limit=1`, { headers: { apikey: SUPABASE_ANON_KEY! }, cache: "no-store", signal: AbortSignal.timeout(8000) }).then(answer => answer.ok, () => false);
  if (up) good = Date.now();
  return up;
}
/** For the job in .github/workflows/accounts.yml, which asks a few times a day so that a quiet week does not put the free database to sleep. */
export async function GET() {
  const up = await accounts();
  return NextResponse.json({ accounts: up ? "ok" : "away" }, { status: up ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
