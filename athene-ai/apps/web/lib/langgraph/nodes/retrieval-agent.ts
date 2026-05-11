import { AIMessage, HumanMessage } from "@langchain/core/messages";
import type { AtheneState } from "../state";
import { createVectorSearchTool } from "../tools/vector-search";
import type { UserAccess } from "@/lib/auth/rbac";

export async function retrievalAgent(
  state: AtheneState
): Promise<Partial<AtheneState>> {
  const userAccess: UserAccess = {
    userId: state.user_id,
    orgId: state.org_id,
    role: state.user_role,
    deptId: state.user_dept_id,
    accessibleDeptIds: state.accessible_dept_ids,
    biGrantId: state.bi_grant_id,
  };

  const tool = createVectorSearchTool(userAccess);
  const lastUserMsg = state.messages[state.messages.length - 1];
  const query = lastUserMsg?.content as string || "";

  const rawResults = await tool.invoke({ query, topK: 10 });
  let docs: Array<{
    chunk_id: string;
    source_url: string;
    title: string;
    score: number;
    content?: string;
  }>;

  try {
    docs = JSON.parse(rawResults);
  } catch {
    docs = [];
  }

  const retrieved_context = docs.map((d) => ({
    chunk_id: d.chunk_id,
    dept_id: "",
    source_url: d.source_url,
    title: d.title,
    score: d.score,
    content: d.content || "",
  }));

  const cited_sources = docs.map((d) => ({
    chunk_id: d.chunk_id,
    source_url: d.source_url,
    title: d.title,
  }));

  return {
    retrieved_context,
    cited_sources,
    active_agent: "synthesis_agent",
  };
}
