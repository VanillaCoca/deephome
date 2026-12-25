import { cookies, headers } from "next/headers";
import { hasBedrockKey } from "@/src/web/bedrock";
import { createClient } from "@/lib/supabase/server";

/** Answers of the model cost money. While LLM_REQUIRES_AUTH is "true" only signed-in people get them, and everyone else gets the engine. */
const membersOnly = () => process.env.LLM_REQUIRES_AUTH === "true";
async function member() {
  try {
    // Skip contacting Supabase when the request carries no session cookie.
    if (!(await cookies()).getAll().some(c => c.name.startsWith("sb-"))) return undefined;
    return (await (await createClient())?.auth.getUser())?.data.user?.id;
  } catch { return undefined; }
}

/** Whom an answer counts for: the account, or without one the address the request came from. Nothing when the adviser is not for them. */
export async function whoAsks(): Promise<string | undefined> {
  if (!hasBedrockKey()) return undefined;
  const id = await member(); if (id || membersOnly()) return id;
  const from = await headers(); return `from:${from.get("x-real-ip") ?? from.get("x-forwarded-for")?.split(",")[0].trim() ?? "nowhere"}`;
}
/** Whether the page can expect the adviser to answer. */
export const modelReady = async () => hasBedrockKey() && (!membersOnly() || Boolean(await member()));
