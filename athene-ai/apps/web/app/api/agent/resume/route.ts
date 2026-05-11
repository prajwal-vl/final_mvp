import { NextRequest, NextResponse } from "next/server";
import { verifyQStashSignature } from "@/lib/qstash/verify";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { graph } from "@/lib/langgraph/graph";
import type { AtheneState } from "@/lib/langgraph/state";

export async function POST(req: NextRequest) {
  const signature = req.headers.get("upstash-signature") || req.headers.get("x-qstash-signature") || "";
  const body = await req.text();

  try {
    verifyQStashSignature({ headers: { "x-qstash-signature": signature }, body });
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  try {
    const payload = JSON.parse(body);
    const { thread_id, result, org_id, user_id } = payload;

    if (!thread_id) {
      return NextResponse.json({ error: "thread_id required" }, { status: 400 });
    }

    const supabase = createSupabaseServerClient();
    const { data: checkpointRows } = await supabase
      .from("langgraph_checkpoints")
      .select("checkpoint, metadata")
      .eq("thread_id", thread_id)
      .order("created_at", { ascending: false })
      .limit(1);

    if (!checkpointRows || checkpointRows.length === 0) {
      return NextResponse.json({ error: "Checkpoint not found" }, { status: 404 });
    }

    const checkpoint = checkpointRows[0].checkpoint as AtheneState;
    if (checkpoint.org_id !== org_id || checkpoint.user_id !== user_id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    checkpoint.run_status = "running";
    if (result) {
      checkpoint.retrieved_context = result;
    }

    for await (const event of await graph.stream(checkpoint)) {
      for (const [, nodeState] of Object.entries(event)) {
        const s = nodeState as AtheneState;
        if (s.final_answer) {
          await supabase
            .from("conversations")
            .update({ final_answer: s.final_answer, run_status: "complete", completed_at: new Date().toISOString() })
            .eq("thread_id", thread_id);
        }
      }
    }

    return NextResponse.json({ status: "resumed" });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Resume failed" }, { status: 500 });
  }
}
