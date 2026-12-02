import type { SupabaseClient } from "@supabase/supabase-js";

export async function saveHome(client: SupabaseClient, userId: string, propertyId: string) {
  const { error } = await client.from("favorites").upsert(
    { user_id: userId, mls_number: propertyId },
    { onConflict: "user_id,mls_number", ignoreDuplicates: true }
  );
  if (error) throw error;
}
