import { NextRequest, NextResponse } from "next/server";
import { verifyClerkJWT } from "@/lib/auth/clerk";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const claims = await verifyClerkJWT(authHeader);
    const body = await req.json();
    const { tool_call_id, action, thread_id } = body as {
      tool_call_id: string;
      action: "approve" | "reject";
      thread_id: string;
    };

    if (!tool_call_id || !action || !thread_id) {
      return NextResponse.json({ error: "tool_call_id, action, thread_id required" }, { status: 400 });
    }

    if (action === "reject") {
      const supabase = createSupabaseServerClient();
      await supabase
        .from("conversations")
        .update({ run_status: "complete", completed_at: new Date().toISOString() })
        .eq("thread_id", thread_id)
        .eq("org_id", claims.orgId);
      return NextResponse.json({ status: "rejected" });
    }

    return NextResponse.json({ status: "approved — resuming agent" });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Error" }, { status: 401 });
  }
}
