import { NextRequest, NextResponse } from "next/server";
import { verifyQStashSignature } from "@/lib/qstash/verify";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fetchSharePointFiles } from "@/lib/integrations/microsoft/sharepoint-fetcher";
import { fetchDriveFiles } from "@/lib/integrations/google/drive-fetcher";

export async function POST(req: NextRequest) {
  const sig = req.headers.get("upstash-signature") || "";
  const body = await req.text();
  try {
    verifyQStashSignature({ headers: { "x-qstash-signature": sig }, body });
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  try {
    const { org_id, integration_id } = JSON.parse(body);
    if (!org_id) {
      return NextResponse.json({ error: "org_id required" }, { status: 400 });
    }

    const supabase = createSupabaseServerClient();
    const { data: integration } = await supabase
      .from("org_integrations")
      .select("*")
      .eq("org_id", org_id)
      .eq("id", integration_id)
      .eq("is_active", true)
      .single();

    if (!integration) {
      return NextResponse.json({ error: "Integration not found" }, { status: 404 });
    }

    const syncStart = new Date().toISOString();

    if (integration.source_type === "sharepoint" && integration.delta_token) {
      await fetchSharePointFiles(
        integration.delta_token,
        integration.nango_connection_id,
        org_id,
        integration.dept_id,
        integration.visibility_default
      );
    } else if (integration.source_type === "gdrive") {
      await fetchDriveFiles(
        integration.nango_connection_id,
        org_id,
        integration.dept_id,
        integration.visibility_default
      );
    }

    await supabase
      .from("org_integrations")
      .update({ last_synced_at: syncStart, sync_status: "idle" })
      .eq("id", integration_id);

    return NextResponse.json({ status: "delta_sync_complete" });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Delta sync failed" }, { status: 500 });
  }
}
