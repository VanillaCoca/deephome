import { hasBedrockKey } from "@/src/web/bedrock";
import { createClient } from "@/lib/supabase/server";

/** The model answers only signed-in people, so a public page cannot run up its cost. Everyone else gets the engine. */
export async function modelReady() {
  if (!hasBedrockKey()) return false;
  try { return Boolean((await (await createClient())?.auth.getUser())?.data.user); } catch { return false; }
}
