import { NextResponse } from "next/server";
import { searchProperties } from "@/src/catalog/search";

/** Keep the original text-search entry point connected to the same public catalog. */
export async function POST(req: Request) {
  let body;
  try { body = await req.json(); } catch { return NextResponse.json({error:"Invalid JSON."},{status:400}); }
  if (typeof body?.text !== "string" || !body.text.trim()) return NextResponse.json({error:"Enter a housing search."},{status:400});
  const params = new URLSearchParams({q: body.text.trim()});
  for (const key of ["city","minBeds","maxPrice","status","feature"]) {
    const value = body.filters?.[key];
    if (typeof value === "string" || typeof value === "number") params.set(key, String(value));
  }
  const result = searchProperties(params);
  return NextResponse.json({text: result.total + (result.total === 1 ? " property matches" : " properties match") + " your search.", search:result});
}
