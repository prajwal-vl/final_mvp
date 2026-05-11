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
  const { data } = await supabase
    .from("bi_access_grants")
    .select("*")
    .eq("org_id", claims.orgId)
    .eq("is_active", true);
  return NextResponse.json(data || []);
}

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const claims = await verifyClerkJWT(authHeader);
  const access = await resolveUserAccess(claims);
  if (access.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await req.json();
  const { user_id, granted_dept_ids, expires_at } = body;
  if (!user_id || !granted_dept_ids?.length) {
    return NextResponse.json({ error: "user_id and granted_dept_ids required" }, { status: 400 });
  }
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase.from("bi_access_grants").insert({
    user_id,
    org_id: claims.orgId,
    granted_dept_ids,
    granted_by: claims.userId,
    expires_at: expires_at || null,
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
  const grantId = searchParams.get("grant_id");
  if (!grantId) return NextResponse.json({ error: "grant_id required" }, { status: 400 });
  const supabase = createSupabaseServerClient();
  await supabase.from("bi_access_grants").update({ is_active: false }).eq("id", grantId);
  return NextResponse.json({ status: "revoked" });
}
