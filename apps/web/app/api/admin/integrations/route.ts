import { NextRequest, NextResponse } from "next/server";
import { verifyClerkJWT } from "@/lib/auth/clerk";
import { resolveUserAccess } from "@/lib/auth/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const claims = await verifyClerkJWT(authHeader);
  const access = await resolveUserAccess(claims);
  if (access.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const supabase = createSupabaseServerClient();
  const { data } = await supabase.from("org_integrations").select("*").eq("org_id", claims.orgId).eq("is_active", true);
  return NextResponse.json(data || []);
}

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const claims = await verifyClerkJWT(authHeader);
  const access = await resolveUserAccess(claims);
  if (access.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await req.json();
  const { source_type, nango_connection_id, dept_id, index_mode, visibility_default } = body;
  if (!source_type || !nango_connection_id) {
    return NextResponse.json({ error: "source_type, nango_connection_id required" }, { status: 400 });
  }
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase.from("org_integrations").insert({
    org_id: claims.orgId,
    source_type,
    nango_connection_id,
    dept_id: dept_id || null,
    index_mode: index_mode || "index_live_fetch",
    visibility_default: visibility_default || "department",
    sync_status: "idle",
    is_active: true,
  }).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const claims = await verifyClerkJWT(authHeader);
  const access = await resolveUserAccess(claims);
  if (access.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { searchParams } = new URL(req.url);
  const integrationId = searchParams.get("integration_id");
  if (!integrationId) return NextResponse.json({ error: "integration_id required" }, { status: 400 });
  const supabase = createSupabaseServerClient();
  await supabase.from("org_integrations").update({ is_active: false }).eq("id", integrationId).eq("org_id", claims.orgId);
  return NextResponse.json({ status: "disabled" });
}
