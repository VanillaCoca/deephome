import { NextResponse } from "next/server";
import { searchProperties } from "@/src/catalog/search";

const keys = ["q","intent","city","status","feature","minBeds","minPrice","maxPrice","limit","topK","offset","sort"];
export function GET(req: Request) {
  // Public, read-only data without cookies: the website shows live results from it.
  return NextResponse.json(searchProperties(new URL(req.url).searchParams), { headers: { "Access-Control-Allow-Origin": "*" } });
}
export async function POST(req: Request) {
  let data;
  try { data = await req.json(); } catch { return NextResponse.json({ error:"Invalid JSON." },{ status:400 }); }
  if (!data || typeof data !== "object" || Array.isArray(data)) return NextResponse.json({error:"Expected search parameters."},{status:400});
  const params = new URLSearchParams();
  for (const key of keys) {
    const value = data[key] ?? data.filters?.[key];
    if (typeof value === "string" || typeof value === "number") params.set(key,String(value));
  }
  const oldType = data.filters?.type;
  if (!params.has("status") && (oldType === "sale" || oldType === "lease")) params.set("status", oldType === "sale" ? "for-sale" : "for-rent");
  return NextResponse.json(searchProperties(params));
}
