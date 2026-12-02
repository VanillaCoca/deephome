import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loginUrl, safePropertyId, safeReturnPath } from "@/lib/account-navigation";
import { saveHome } from "@/lib/saved-homes";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeReturnPath(url.searchParams.get("next"));
  const property = safePropertyId(url.searchParams.get("save"));
  const code = url.searchParams.get("code");
  const client = await createClient();
  if (client && code) {
    const { data, error } = await client.auth.exchangeCodeForSession(code);
    if (!error && data.session) {
      if (property) {
        try { await saveHome(client, data.session.user.id, property); }
        catch { return NextResponse.redirect(new URL("/saved", url.origin)); }
      }
      return NextResponse.redirect(new URL(next, url.origin));
    }
  }
  return NextResponse.redirect(new URL(loginUrl(next, property || undefined) + "&error=link", url.origin));
}
