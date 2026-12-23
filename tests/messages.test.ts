/** The interface in every language: nothing missing, nothing left in English, and every link and number where it belongs. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { langs, type Lang } from "../src/i18n";
import { messages } from "../src/messages";
import { sources } from "../src/messages/sources";

type Tree = { [key: string]: unknown };
/** The two that take the name of a span of time. */
const exact: Record<string, unknown[]> = { "income.who": [2, "4 500 kr", "month"], "start.earning": ["4 500 kr", "year"] };
const words = ["Alpha", "Beta", "Gamma"], tags = (text: string) => [...text.matchAll(/<(\w)>[^<]+<\/\1>/g)].map(m => m[1]).sort().join("");
/** Every text of a language with its place, functions called with small numbers and then with words, whichever they take. */
function texts(tree: Tree, path = ""): [path: string, text: string][] {
  return Object.entries(tree).flatMap(([key, value]): [string, string][] => {
    const at = path + key;
    if (typeof value === "string") return [[at, value]];
    if (Array.isArray(value)) return value.map((text, i) => [`${at}.${i}`, String(text)]);
    if (exact[at]) return [[at, String((value as (...a: unknown[]) => unknown)(...exact[at]))]];
    if (typeof value === "function") return [0, 1, 2, 5].map(n => { const args = Array.from({ length: value.length + 1 }, (_, i) => i ? String(n + i) : n); return [`${at}(${n})`, said(value as (...a: unknown[]) => unknown, args)]; });
    return texts(value as Tree, at + ".");
  });
}
/** A function that needs a list or a word instead of a number says so by throwing. */
function said(tell: (...a: unknown[]) => unknown, args: unknown[]) {
  for (const first of [args[0], words[0], words]) try { return String(tell(first, ...args.slice(1))); } catch { /* try the next kind */ }
  throw new Error("cannot be called: " + tell);
}
for (const [name, all] of [["interface", messages], ["sources", sources]] as const) {
  const english = new Map(texts(all.en as unknown as Tree));
  for (const lang of langs) test(`${name} in ${lang}`, () => {
    const list = texts(all[lang as Lang] as unknown as Tree);
    assert.deepEqual(list.map(([at]) => at).sort(), [...english.keys()].sort());
    for (const [at, text] of list) {
      assert.ok(text.trim() && !/undefined|NaN|\[object/.test(text), `${at}: ${text}`);
      assert.equal(tags(text), tags(english.get(at)!), `links of ${at}: ${text}`);
      if (lang === "fr") assert.ok(!/[^\s\u00a0\d][?!;»]|« ?[^\u00a0]| [?!:;»]/.test(text.replace(/<\/?\w>/g, "").replace(/https?:\S+/g, "")), `hard space in ${at}: ${text}`);
      if (lang === "es") for (const [open, close] of ["¿?", "¡!"]) assert.equal(text.split(open).length, text.split(close).length, `${at}: ${text}`);
      if (lang.startsWith("zh")) assert.ok(!/[\u4e00-\u9fff][,;:?!]|[\u4e00-\u9fff][A-Za-z0-9]|[A-Za-z0-9][\u4e00-\u9fff]/.test(text.replace(/<\/?\w>/g, "")), `space or stop in ${at}: ${text}`);
    }
  });
}
