/**
 * What the Repliers key gives access to, in numbers only: listings by province, city, class and kind, and how many of 100
 * listings have each field. It asks twice, a second apart, writes nothing and prints neither the key nor a listing.
 *
 *   npx tsx scripts/repliers-check.ts
 *   NODE_USE_ENV_PROXY=1 npx tsx scripts/repliers-check.ts    where the way out is a proxy
 */
import { existsSync, readFileSync } from "node:fs";
import { countryOfState, stateCode } from "../src/engine/states";
import type { Home } from "../src/engine/types";
import { fields, homesFrom, listingsOf } from "../src/web/repliers";

/** Only the one line is looked for, so nothing else in the file goes anywhere. */
const inFile = () => existsSync(".env.local") ? /^REPLIERS_API_KEY=(.*)$/m.exec(readFileSync(".env.local", "utf8"))?.[1].trim().replace(/^(["'])(.*)\1$/, "$2") : undefined;
const key = process.env.REPLIERS_API_KEY?.trim() || inFile();

const row = (name: string, n: number | string) => console.log(`  ${name.padEnd(34)}${String(n).padStart(9)}`);
/** The counts of one field, the largest first. A list as long as a country's towns is cut. */
function counts(title: string, found: Record<string, unknown> | undefined, most = 25) {
  const list = Object.entries(found ?? {}).map(([name, n]) => [name, Number(n)] as const).sort((a, b) => b[1] - a[1]);
  console.log(`\n${title}${list.length > most ? ` (the first ${most} of ${list.length})` : ""}`); if (!list.length) console.log("  none"); for (const [name, n] of list.slice(0, most)) row(name, n);
}
const tally = (values: unknown[]) => values.reduce<Record<string, number>>((all, value) => { const name = String(value ?? "(none)"); all[name] = (all[name] ?? 0) + 1; return all; }, {});
/** Every field with something in it, "address.city" and so on. A list counts as one field. */
const filled = (value: any, path = ""): string[] => value == null || value === "" || Array.isArray(value) && !value.length ? [] : typeof value !== "object" || Array.isArray(value) ? [path] : Object.entries(value).flatMap(([name, inside]) => filled(inside, path ? `${path}.${name}` : name));

async function main() {
  if (!key) { console.log("REPLIERS_API_KEY is not set, neither in the environment nor in .env.local."); process.exitCode = 1; return; }
  const shown = { status: "A", class: ["condo", "residential"], displayPublic: "Y", hasImages: true };
  const { count, aggregates: all } = await listingsOf(key, { status: "A", listings: false, aggregates: "address.state,address.city,class,type" });
  console.log(`Active listings: ${count ?? 0}`); counts("By class", all?.class); counts("By kind", all?.type); counts("By state or province", all?.address?.state, 70); counts("By city", all?.address?.city);
  console.log(`\nStates and provinces in Canada: ${Object.keys(all?.address?.state ?? {}).filter(name => { const code = stateCode(name); return code && countryOfState(code) === "CA"; }).join(", ") || "none"}`);
  const { listings = [], count: open } = await listingsOf(key, { ...shown, fields, resultsPerPage: 100 }), raw = listings as any[];
  console.log(`\nHomes that may be shown to anybody and have photographs: ${open ?? 0}. Looked at: ${raw.length}`);
  counts("By class", tally(raw.map(l => l.class))); counts("By kind", tally(raw.map(l => l.type)));
  counts("Filled fields, in percent", Object.fromEntries(Object.entries(tally(raw.flatMap(l => filled(l)))).map(([name, n]) => [name, Math.round(n / (raw.length || 1) * 100)])), 100);
  const homes = homesFrom(raw, { id: "check", name: "", country: "US", places: [] }), share = (n: number) => `${homes.length ? Math.round(n / homes.length * 100) : 0} %`;
  console.log("\nAfter our checks"); row("Homes that can be shown", homes.length);
  for (const [name, test] of [["with a street that reads as one", (h: Home) => /^\d/.test(h.title)], ["with a position", (h: Home) => h.at], ["with a size", (h: Home) => h.size], ["with bedrooms", (h: Home) => h.rooms != null], ["with a photograph", (h: Home) => h.photo]] as const) row(name, share(homes.filter(test).length));
}
main().catch(error => { console.error(error instanceof Error ? error.message : "Failed."); process.exitCode = 1; });
