import { NextResponse } from "next/server";
import { searchProperties } from "@/src/catalog/search";
export function GET() {
  const { total, cities } = searchProperties(new URLSearchParams({limit:"1"}));
  return NextResponse.json({ status: total ? "ok" : "empty", properties:total, cities });
}
