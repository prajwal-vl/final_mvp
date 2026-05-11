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
  const { searchParams } = new URL(req.url);
  const limit = parseInt(searchParams.get("limit") || "100");
  const { data } = await supabase
    .from("cross_dept_audit_log")
    .select("*")
    .eq("org_id", claims.orgId)
    .order("accessed_at", { ascending: false })
    .limit(limit);
  return NextResponse.json(data || []);
}
