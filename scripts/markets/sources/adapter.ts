import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import type { Home } from "../../../src/engine/types";

/** One adapter reads one publisher and returns its homes without the measures, which geometry adds. */
export type Listed = Omit<Home, "place" | "plan" | "market" | "checkedAt" | "travel"> & {
  /** How many homes the building must hold, to tell whether the map already shows it. Not published. */
  units?: number;
  /** When another job of ours checked it, if not now. */
  checkedAt?: string;
};
export type Adapter = (source: Source, before: Home[]) => Promise<Listed[]>;

const AGENT = "DeepHome-market-data/1.0 (daily refresh; facts and links only)";
/**
 * Asks a publisher politely: one request at a time, at least a second apart, with a plain name. A refusal (401, 403,
 * 429) or a challenge page is an answer: it ends the reading and yesterday's homes stay. Only a server or network fault
 * is tried again, twice. With a folder every answer is kept there and never asked for twice, for work on the pipeline.
 */
export class Source {
  private last = 0;
  /** When the oldest answer that was used came in. */
  asOf = Date.now();
  constructor(private folder?: string) { if (folder) mkdirSync(folder, { recursive: true }); }
  async text(name: string, url: string, init: RequestInit = {}): Promise<string> {
    const file = this.folder && `${this.folder}/${name}`;
    if (file && existsSync(file)) { this.asOf = Math.min(this.asOf, statSync(file).mtimeMs); return readFileSync(file, "utf8"); }
    for (let attempt = 1; ; attempt++) {
      await new Promise(done => setTimeout(done, Math.max(0, this.last + 1100 * attempt ** 2 - Date.now())));
      let status = 0, body = "";
      try {
        const answer = await fetch(url, { ...init, headers: { "user-agent": AGENT, ...init.headers }, signal: AbortSignal.timeout(90000) });
        status = answer.status; body = await answer.text();
      } catch (error) { body = String(error); } finally { this.last = Date.now(); }
      if (status === 200) {
        if (/cf-challenge|challenge-platform|captcha-delivery|Just a moment\.\.\./i.test(body.slice(0, 20000)) && !body.includes("data-latitude")) throw new Error(`${new URL(url).host} shows a challenge page`);
        if (file) writeFileSync(file, body);
        return body;
      }
      if (status && status < 500 || attempt === 3) throw new Error(`${new URL(url).host} answered ${status || body}`);
    }
  }
  async json<T>(name: string, url: string, init?: RequestInit) { return JSON.parse(await this.text(name, url, init)) as T; }
  post<T>(name: string, url: string, body: unknown) { return this.json<T>(name, url, { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(body) }); }
}
/** Keys whose value is unknown are left out, so nobody mistakes a gap for a fact. */
export const facts = <T extends object>(object: T) => Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined && value !== null)) as T;
export const point = (lat: number, lon: number): [number, number] => [+lat.toFixed(5), +lon.toFixed(5)];
