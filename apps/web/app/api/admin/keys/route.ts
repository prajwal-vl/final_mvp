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
  const { data } = await supabase.from("org_api_keys").select("id,org_id,provider,label,key_hint,custom_endpoint,is_active,last_used_at,created_at").eq("org_id", claims.orgId);
  return NextResponse.json(data || []);
}

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const claims = await verifyClerkJWT(authHeader);
  const access = await resolveUserAccess(claims);
  if (access.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await req.json();
  const { provider, label, api_key, custom_endpoint } = body;
  if (!provider || !label || !api_key) {
    return NextResponse.json({ error: "provider, label, api_key required" }, { status: 400 });
  }
  const supabase = createSupabaseServerClient();
  const { data: encrypted } = await supabase.rpc("encrypt_key", {
    p_key: api_key,
    p_secret: process.env.ENCRYPTION_SECRET!,
  });
  const { data: existing } = await supabase.from("org_api_keys").select("id").eq("org_id", claims.orgId).eq("provider", provider).eq("is_active", true).single();
  if (existing) {
    await supabase.from("org_api_keys").update({ is_active: false }).eq("id", existing.id);
  }
  const { data: newKey, error } = await supabase.from("org_api_keys").insert({
    org_id: claims.orgId,
    provider,
    label,
    encrypted_key: encrypted,
    key_hint: api_key.slice(-4),
    custom_endpoint: custom_endpoint || null,
    is_active: true,
    added_by: claims.userId,
  }).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(newKey, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const claims = await verifyClerkJWT(authHeader);
  const access = await resolveUserAccess(claims);
  if (access.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { searchParams } = new URL(req.url);
  const keyId = searchParams.get("key_id");
  if (!keyId) return NextResponse.json({ error: "key_id required" }, { status: 400 });
  const supabase = createSupabaseServerClient();
  await supabase.from("org_api_keys").update({ is_active: false }).eq("id", keyId).eq("org_id", claims.orgId);
  return NextResponse.json({ status: "revoked" });
}
