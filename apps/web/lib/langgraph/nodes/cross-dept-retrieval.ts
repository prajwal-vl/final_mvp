import type { AtheneStateType } from "../state";
import { vectorSearch } from "@/lib/supabase/vector";
import type { UserAccess } from "@/lib/auth/rbac";
import { logCrossDeptAccess } from "@/lib/supabase/audit";

export async function crossDeptRetrievalAgent(
  state: AtheneStateType
): Promise<Partial<AtheneStateType>> {
  if (state.user_role !== "admin" && state.user_role !== "bi_analyst") {
    return {
      run_status: "error",
      final_answer: "Unauthorized: Cross-department access requires bi_analyst or admin role.",
    };
  }

  const userAccess: UserAccess = {
    userId: state.user_id,
    orgId: state.org_id,
    role: state.user_role as "admin" | "member" | "bi_analyst",
    deptId: state.user_dept_id,
    accessibleDeptIds: state.accessible_dept_ids,
    biGrantId: state.bi_grant_id,
  };

  const query = (state.messages[state.messages.length - 1]?.content as string) || "";

  try {
    const { generateEmbedding } = await import("@/lib/supabase/vector");
    const embedding = await generateEmbedding(query);
    const results = await vectorSearch(embedding, userAccess, 20);

    const filtered = results.filter(
      (r) =>
        r.visibility !== "confidential" &&
        r.visibility !== "restricted" &&
        userAccess.accessibleDeptIds.includes(r.dept_id)
    );

    const chunkIds = filtered.map((r) => r.chunk_id);
    const deptIds = [...new Set(filtered.map((r) => r.dept_id))];

    if (chunkIds.length > 0) {
      await logCrossDeptAccess({
        threadId: state.thread_id,
        userId: state.user_id,
        orgId: state.org_id,
        queriedDeptIds: deptIds,
        chunkIds,
        prompt: query,
        grantId: state.bi_grant_id,
      });
    }

    return {
      retrieved_context: filtered.map((r) => ({
        chunk_id: r.chunk_id,
        dept_id: r.dept_id,
        source_url: r.source_url,
        title: r.metadata.title,
        score: r.score,
        content: "",
      })),
      cited_sources: filtered.map((r) => ({
        chunk_id: r.chunk_id,
        source_url: r.source_url,
        title: r.metadata.title,
      })),
      is_cross_dept_query: true,
      active_agent: "synthesis_agent",
    };
  } catch {
    return { retrieved_context: [], cited_sources: [], active_agent: "synthesis_agent" };
  }
}