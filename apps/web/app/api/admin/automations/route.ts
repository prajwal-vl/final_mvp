import { NextRequest, NextResponse } from "next/server";
import { verifyClerkJWT } from "@/lib/auth/clerk";
import { resolveUserAccess } from "@/lib/auth/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const claims = await verifyClerkJWT(authHeader);
  const access = await resolveUserAccess(claims);
  const supabase = createSupabaseServerClient();
  const { data } = await supabase.from("user_automations").select("*").eq("org_id", claims.orgId).eq("user_id", access.role === "admin" ? undefined : claims.userId);
  return NextResponse.json(data || []);
}

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const claims = await verifyClerkJWT(authHeader);
  const body = await req.json();
  const { automation_type, cron_expression, timezone, config } = body;
  if (!automation_type || !cron_expression || !timezone) {
    return NextResponse.json({ error: "automation_type, cron_expression, timezone required" }, { status: 400 });
  }
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase.from("user_automations").insert({
    user_id: claims.userId,
    org_id: claims.orgId,
    automation_type,
    cron_expression,
    timezone,
    config: config || {},
    is_active: true,
  }).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const claims = await verifyClerkJWT(authHeader);
  const { searchParams } = new URL(req.url);
  const automationId = searchParams.get("automation_id");
  if (!automationId) return NextResponse.json({ error: "automation_id required" }, { status: 400 });
  const supabase = createSupabaseServerClient();
  await supabase.from("user_automations").delete().eq("id", automationId).eq("user_id", claims.userId).eq("org_id", claims.orgId);
  return NextResponse.json({ status: "deleted" });
}
