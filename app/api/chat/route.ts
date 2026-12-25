import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { whoAsks } from "@/lib/model";
import type { ChatEvent, Market } from "@/src/engine/types";
import { isLang, type Lang, type Say } from "@/src/i18n";
import { bedrockStream, hasBedrockKey } from "@/src/web/bedrock";
import { converse, type MarketData } from "@/src/web/engineModel";
import { isSampleId, sampleData, sampleMarkets } from "@/src/web/samples";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const KEEP = 10 * 60_000, MOST = 100_000;
const kept = new Map<string, { at: number; value: Promise<unknown> }>();
/** Market files change once a day, so a server reads each at most every ten minutes. */
function once<T>(key: string, make: () => Promise<T>): Promise<T> {
  const old = kept.get(key); if (old && Date.now() - old.at < KEEP) return old.value as Promise<T>;
  const value = make(); kept.set(key, { at: Date.now(), value }); value.catch(() => kept.delete(key));
  return value;
}
const file = async (name: string) => JSON.parse(await readFile(path.join(process.cwd(), "public", "markets", name), "utf8"));
const published = () => once("index", () => file("index.json") as Promise<Market[]>);
const load = async (id: string): Promise<MarketData | undefined> => {
  if (!(await published()).some(m => m.id === id)) return sampleData(id).catch(() => undefined); // only names from our own list become file names
  return once(id, async () => {
    const [data, travel] = await Promise.all([file(`${id}.json`) as Promise<MarketData>, file(`${id}-addresses.json`).catch(() => undefined)]);
    if (travel) for (const home of data.homes) if (home.at) home.travel = travel.at[home.at.map(n => n.toFixed(5)).join()]?.minutes;
    return data;
  });
};
const nothing: Say = { en: "Write what you are looking for.", "zh-Hans": "写下你想找的房子。", "zh-Hant": "寫下你想找的房子。", fr: "Écrivez ce que vous cherchez.", es: "Escribe lo que buscas." };
const broken: Say = { en: "Something went wrong. Your search is unchanged.", "zh-Hans": "出了点问题，你的搜索没有变。", "zh-Hant": "出了點問題，你的搜尋沒有變。", fr: "Un problème est survenu. Votre recherche n’a pas changé.", es: "Algo ha fallado. Tu búsqueda no ha cambiado." };

/** One sentence in, a line of JSON for each thing that happens. See ChatEvent in src/engine/types.ts. */
export async function POST(req: Request) {
  // Browsers say where a request comes from. Other sites have no business with this address.
  const site = req.headers.get("sec-fetch-site"); if (site && site !== "same-origin") return NextResponse.json({ error: "Not from here." }, { status: 403 });
  const raw = await req.text(); if (raw.length > MOST) return NextResponse.json({ error: "Too long." }, { status: 413 });
  let body; try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  // The language of the page. A sentence that is clearly in another one is answered in its own.
  const lang: Lang = isLang(body?.lang) ? body.lang : "en";
  if (typeof body?.text !== "string" || !body.text.trim()) return NextResponse.json({ error: nothing[lang] }, { status: 400 });
  // A search among samples has to find them, or it would be answered with the homes of another city. Without them the page answers for itself.
  const place = body.brief?.market, asked = isSampleId(place) ? await sampleData(place).catch(() => undefined) : undefined;
  if (!asked && isSampleId(place)) return NextResponse.json({ error: broken[lang] }, { status: 503 });
  const markets = async () => { const [ours, samples] = await Promise.all([published(), sampleMarkets()]); return [...ours, ...samples.filter(m => m.id !== asked?.market.id), ...(asked ? [asked.market] : [])]; };
  const encoder = new TextEncoder(), line = (event: ChatEvent) => encoder.encode(JSON.stringify(event) + "\n");
  const gone = new AbortController(), events = converse({ ...body, lang }, { markets, load, person: whoAsks, chat: hasBedrockKey() ? bedrockStream : undefined, signal: gone.signal });
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try { const { value, done } = await events.next(); if (done) controller.close(); else controller.enqueue(line(value)); }
      catch (error) { console.error("chat", error); controller.enqueue(line({ type: "error", message: broken[lang] })); controller.close(); }
    },
    async cancel() { gone.abort(); await events.return(undefined); },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
