import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { credentialsFromPrivateKey, isPrivateAccount } from "../lib/private-account";

test("private keys map to separate, stable login credentials across devices", async () => {
  const key = "dh1_" + "A".repeat(43);
  const credentials = await credentialsFromPrivateKey(key);
  const digest = (purpose: string) => createHash("sha256").update("deephome:private:v1:"+purpose+":"+key).digest("hex");
  assert.equal(credentials.email,digest("alias")+"@login.deephome.invalid");
  assert.equal(credentials.password,"Dh1!"+digest("password"));
  assert.ok(isPrivateAccount(credentials.email));
  assert.equal(isPrivateAccount("someone@example.com"),false);
  assert.deepEqual(await credentialsFromPrivateKey(" "+key+" "),credentials);
  await assert.rejects(credentialsFromPrivateKey("not-a-valid-key"));
});
