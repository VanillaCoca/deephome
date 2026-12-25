import { NextResponse } from "next/server";
import { sampleData } from "@/src/web/samples";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 45;

const fresh = { "Cache-Control": "no-store" };
/** A sample market with its homes, in the shape of a file in public/markets. It exists only while sample markets are switched on. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  // Browsers say where a request comes from. Other sites have no business with this address.
  const site = req.headers.get("sec-fetch-site"); if (site && site !== "same-origin") return NextResponse.json({ error: "Not from here." }, { status: 403, headers: fresh });
  try {
    const data = await sampleData((await params).id);
    return data ? NextResponse.json(data, { headers: fresh }) : NextResponse.json({ error: "No such market." }, { status: 404, headers: fresh });
  } catch (error) {
    console.error("sample market", error instanceof Error ? error.message : "failed");
    return NextResponse.json({ error: "Repliers did not answer." }, { status: 503, headers: fresh });
  }
}
