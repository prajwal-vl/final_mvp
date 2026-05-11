import { StateGraph, END, AnnotationRoot } from "@langchain/langgraph";
import type { AtheneStateType } from "./state";
import { supervisorNode } from "./nodes/supervisor";
import { retrievalAgent } from "./nodes/retrieval-agent";
import { crossDeptRetrievalAgent } from "./nodes/cross-dept-retrieval";
import { synthesisAgent } from "./nodes/synthesis-agent";

function routeEdges(state: AtheneStateType) {
  if (state.run_status === "awaiting_approval" || state.run_status === "awaiting_tool") {
    return END;
  }
  if (state.run_status === "complete" || state.run_status === "error") {
    return END;
  }
  const agent = state.active_agent;
  if (!agent) return END;
  return agent;
}

const builder = new StateGraph(AtheneState)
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
  .addEdge("synthesis_agent", END);

export const graph = builder.compile();