import { NextResponse } from "next/server";
import { findProperty } from "@/src/catalog/search";
export async function GET(_req: Request, {params}: {params: Promise<{mls: string}>}) {
  const record = findProperty((await params).mls);
  return record ? NextResponse.json(record) : NextResponse.json({error:"Property not found."},{status:404});
}
