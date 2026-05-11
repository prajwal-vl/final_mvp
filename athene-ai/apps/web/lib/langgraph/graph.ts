import { StateGraph, END } from "@langchain/langgraph";
import { AIMessage, HumanMessage } from "@langchain/core/messages";
import type { AtheneState } from "./state";
import { supervisorNode } from "./nodes/supervisor";
import { retrievalAgent } from "./nodes/retrieval-agent";
import { crossDeptRetrievalAgent } from "./nodes/cross-dept-retrieval";
import { synthesisAgent } from "./nodes/synthesis-agent";

const routeEdges = (state: AtheneState) => {
  const agent = state.active_agent;
  if (state.run_status === "awaiting_approval" || state.run_status === "awaiting_tool") {
    return END;
  }
  if (state.run_status === "complete" || state.run_status === "error") {
    return END;
  }
  if (!agent) return END;
  return agent;
};

const workflow = new StateGraph<AtheneState>({
  channels: {
    thread_id: null,
    org_id: null,
    user_id: null,
    user_role: null,
    user_dept_id: null,
    accessible_dept_ids: null,
    bi_grant_id: null,
    messages: null,
    active_agent: null,
    task_type: null,
    complexity: null,
    is_cross_dept_query: null,
    retrieved_context: null,
    pending_tool_calls: null,
    run_status: null,
    awaiting_approval: null,
    pending_write_action: null,
    final_answer: null,
    cited_sources: null,
  },
})
  .addNode("supervisor", supervisorNode)
  .addNode("retrieval_agent", retrievalAgent)
  .addNode("cross_dept_agent", crossDeptRetrievalAgent)
  .addNode("synthesis_agent", synthesisAgent)
  .addConditionalEdges("supervisor", routeEdges, {
    retrieval_agent: "retrieval_agent",
    cross_dept_agent: "cross_dept_agent",
    synthesis_agent: "synthesis_agent",
  })
  .addEdge("retrieval_agent", "synthesis_agent")
  .addEdge("cross_dept_agent", "synthesis_agent")
  .addEdge("synthesis_agent", END)
  .setEntryPoint("supervisor");

export const graph = workflow.compile();
