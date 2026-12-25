import { NextResponse } from "next/server";
import { sampleList, samplesOn } from "@/src/web/samples";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const fresh = { "Cache-Control": "no-store" };
/** The sample cities. A page asks for them once it is there, because the first answer takes some seconds. The list is empty when Repliers does not answer. */
export async function GET(req: Request) {
  // Browsers say where a request comes from. Other sites have no business with this address.
  const site = req.headers.get("sec-fetch-site"); if (site && site !== "same-origin") return NextResponse.json({ error: "Not from here." }, { status: 403, headers: fresh });
  return samplesOn() ? NextResponse.json(await sampleList(45_000), { headers: fresh }) : NextResponse.json({ error: "Not here." }, { status: 404, headers: fresh });
}
