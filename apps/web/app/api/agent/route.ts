import { NextRequest, NextResponse } from "next/server";
import { verifyClerkJWT } from "@/lib/auth/clerk";
import { resolveUserAccess } from "@/lib/auth/rbac";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { graph } from "@/lib/langgraph/graph";
import type { AtheneStateType } from "@/lib/langgraph/state";
import { AIMessage, HumanMessage, BaseMessage } from "@langchain/core/messages";

function createEventStream() {
  const encoder = new TextEncoder();
  return new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };
      const sendToken = (token: string) => send({ type: "token", content: token });
      const sendDone = (state: AtheneStateType) =>
        send({ type: "done", thread_id: state.thread_id, cited_sources: state.cited_sources });
      const sendError = (msg: string) => send({ type: "error", message: msg });
      const sendApproval = (state: AtheneStateType) => {
        const approval = state.awaiting_approval;
        if (approval) {
          send({
            type: "approval_required",
            tool: approval.tool_name,
            description: approval.description,
            tool_call_id: approval.tool_call_id,
          });
        }
      };
      const sendBgJob = (toolName: string) =>
        send({ type: "background_job_queued", message: `Background job for ${toolName} queued.` });

      return { send, sendToken, sendDone, sendError, sendApproval, sendBgJob };
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const claims = await verifyClerkJWT(authHeader);
    const userAccess = await resolveUserAccess(claims);

    const body = await req.json();
    const { prompt, threadId } = body as { prompt: string; threadId?: string };

    if (!prompt?.trim()) {
      return NextResponse.json({ error: "prompt is required" }, { status: 400 });
    }

    const thread_id = threadId || crypto.randomUUID();
    const supabase = createSupabaseServerClient();

    await supabase.from("conversations").upsert(
      {
        thread_id,
        org_id: claims.orgId,
        user_id: claims.userId,
        dept_id: userAccess.deptId,
        prompt,
        run_status: "running",
      },
      { onConflict: "thread_id" }
    );

    const initialState: AtheneStateType = {
      thread_id,
      org_id: claims.orgId,
      user_id: claims.userId,
      user_role: userAccess.role,
      user_dept_id: userAccess.deptId || "",
      accessible_dept_ids: userAccess.accessibleDeptIds,
      bi_grant_id: userAccess.biGrantId,
      messages: [new HumanMessage({ content: prompt })],
      active_agent: null,
      task_type: "",
      complexity: "simple",
      is_cross_dept_query: false,
      retrieved_context: [],
      pending_tool_calls: [],
      run_status: "running",
      awaiting_approval: null,
      pending_write_action: null,
      final_answer: null,
      cited_sources: [],
    };

    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();
        const send = (data: object) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        };

        try {
          const config = { recursionLimit: 50 };
          let fullAnswer = "";

          for await (const event of await graph.stream(initialState, config)) {
            for (const [nodeName, nodeState] of Object.entries(event)) {
              const state = nodeState as AtheneStateType;
              if (state.final_answer) {
                fullAnswer = state.final_answer;
                send({ type: "token", content: state.final_answer });
              }
              if (state.awaiting_approval) {
                const a = state.awaiting_approval;
                send({ type: "approval_required", tool: a.tool_name, description: a.description, tool_call_id: a.tool_call_id });
                send({ type: "status", status: "awaiting_approval" });
              }
              if (state.run_status === "awaiting_tool") {
                send({ type: "status", status: "awaiting_tool" });
              }
            }
          }

          send({
            type: "done",
            thread_id,
            cited_sources: initialState.cited_sources,
          });

          await supabase
            .from("conversations")
            .update({
              final_answer: fullAnswer,
              cited_sources: initialState.cited_sources,
              run_status: "complete",
              completed_at: new Date().toISOString(),
            })
            .eq("thread_id", thread_id);

          controller.close();
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Graph execution failed";
          send({ type: "error", message: msg });
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Internal error";
    return NextResponse.json({ error: msg }, { status: 401 });
  }
}
