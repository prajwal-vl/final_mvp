import { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "./server";

export async function withRLS<T>(
  userId: string,
  orgId: string,
  fn: (client: SupabaseClient) => Promise<T>
): Promise<T> {
  const client = createSupabaseServerClient();
  await client.rpc("set_app_context", { p_org_id: orgId, p_user_id: userId });
  return fn(client);
}
