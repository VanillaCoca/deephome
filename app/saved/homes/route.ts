import { NextResponse } from "next/server";
import { findHomes } from "@/components/pages/homes";
import { safePropertyId } from "@/lib/account-navigation";

/** The saved homes themselves. The list of ids comes in the body, so it is not left in addresses and logs. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { ids?: unknown } | null, ids = body?.ids;
  if (!Array.isArray(ids) || ids.length > 500 || !ids.every(id => typeof id === "string" && safePropertyId(id))) return NextResponse.json({ error: "ids" }, { status: 400 });
  return NextResponse.json(await findHomes([...new Set(ids as string[])]), { headers: { "Cache-Control": "no-store" } });
}
