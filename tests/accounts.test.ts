import test from "node:test";
import assert from "node:assert/strict";
import { within } from "../lib/supabase/within";

test("a page does not wait for accounts that are away", async () => {
  const start = Date.now(); assert.equal(await within(new Promise<string>(() => {}), 40), undefined); assert.ok(Date.now() - start < 1000);
  assert.equal(await within(Promise.reject(new Error("no such host")), 40), undefined); assert.equal(await within(Promise.resolve("me"), 40), "me"); assert.equal(await within(undefined), undefined);
});
