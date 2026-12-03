const format = /^dh1_[A-Za-z0-9_-]{43}$/;

async function hash(label: string, key: string) {
  const data = new TextEncoder().encode("deephome:private:v1:" + label + ":" + key);
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function credentialsFromPrivateKey(raw: string) {
  const key = raw.trim();
  if (!format.test(key)) throw new Error("invalid-key");
  const [alias,password] = await Promise.all([hash("alias",key),hash("password",key)]);
  return {email:alias+"@login.deephome.invalid", password:"Dh1!"+password};
}

export function isPrivateAccount(email?: string) {
  return Boolean(email?.endsWith("@login.deephome.invalid"));
}
