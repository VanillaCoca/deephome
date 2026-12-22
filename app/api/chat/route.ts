import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { ChatEvent, Market } from "@/src/engine/types";
import { bedrockChat, hasBedrockKey } from "@/src/web/bedrock";
import { converse, type MarketData } from "@/src/web/engineModel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KEEP = 10 * 60_000, MOST = 100_000;
const kept = new Map<string, { at: number; value: Promise<unknown> }>();
/** Market files change once a day, so a server reads each at most every ten minutes. */
function once<T>(key: string, make: () => Promise<T>): Promise<T> {
  const old = kept.get(key); if (old && Date.now() - old.at < KEEP) return old.value as Promise<T>;
  const value = make(); kept.set(key, { at: Date.now(), value }); value.catch(() => kept.delete(key));
  return value;
}
const file = async (name: string) => JSON.parse(await readFile(path.join(process.cwd(), "public", "markets", name), "utf8"));
const markets = () => once("index", () => file("index.json") as Promise<Market[]>);
const load = async (id: string): Promise<MarketData | undefined> => {
  if (!(await markets()).some(m => m.id === id)) return undefined; // only names from our own list become file names
  return once(id, async () => {
    const [data, travel] = await Promise.all([file(`${id}.json`) as Promise<MarketData>, file(`${id}-addresses.json`).catch(() => undefined)]);
    if (travel) for (const home of data.homes) if (home.at) home.travel = travel.at[home.at.map(n => n.toFixed(5)).join()]?.minutes;
    return data;
  });
};
async function person() {
  const supabase = await createClient(); if (!supabase) return undefined;
  const { data } = await supabase.auth.getUser(); return data.user?.id;
}

/** One sentence in, a line of JSON for each thing that happens. See ChatEvent in src/engine/types.ts. */
export async function POST(req: Request) {
  const raw = await req.text(); if (raw.length > MOST) return NextResponse.json({ error: "Too long." }, { status: 413 });
  let body; try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  if (typeof body?.text !== "string" || !body.text.trim()) return NextResponse.json({ error: "Write what you are looking for." }, { status: 400 });
  const encoder = new TextEncoder(), line = (event: ChatEvent) => encoder.encode(JSON.stringify(event) + "\n");
  const events = converse(body, { markets, load, person, chat: hasBedrockKey() ? bedrockChat : undefined });
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try { const { value, done } = await events.next(); if (done) controller.close(); else controller.enqueue(line(value)); }
      catch (error) { console.error("chat", error); controller.enqueue(line({ type: "error", message: "Something went wrong. Your search is unchanged." })); controller.close(); }
    },
    async cancel() { await events.return(undefined); },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
