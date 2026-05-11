import { Annotation, BaseMessage } from "@langchain/core/messages";

export const AtheneState = Annotation.Root({
  thread_id: Annotation<string>(),
  org_id: Annotation<string>(),
  user_id: Annotation<string>(),
  user_role: Annotation<string>(),
  user_dept_id: Annotation<string>(),
  accessible_dept_ids: Annotation<string[]>(),
  bi_grant_id: Annotation<string | null>(),
  messages: Annotation<BaseMessage[]>({
    reducer: (current: BaseMessage[], update: BaseMessage[]) => [...current, ...update],
    default: () => [],
  }),
  active_agent: Annotation<string | null>(),
  task_type: Annotation<string>(),
  complexity: Annotation<string>(),
  is_cross_dept_query: Annotation<boolean>(),
  retrieved_context: Annotation<Array<{
    chunk_id: string;
    dept_id: string;
    source_url: string;
    title: string;
    score: number;
    content: string;
  }>>({
    reducer: (current, update) => [...current, ...update],
    default: () => [],
  }),
  pending_tool_calls: Annotation<Array<{
    tool_call_id: string;
    tool_name: string;
    qstash_message_id: string;
    dispatched_at: string;
  }>>({
    reducer: (current, update) => [...current, ...update],
    default: () => [],
  }),
  run_status: Annotation<string>(),
  awaiting_approval: Annotation<{
    tool_call_id: string;
    tool_name: string;
    tool_args: Record<string, unknown>;
    description: string;
    requested_at: string;
  } | null>(),
  pending_write_action: Annotation<{
    action_type: "send_email" | "create_event" | "update_event";
    preview: string;
    payload: unknown;
  } | null>(),
  final_answer: Annotation<string | null>(),
  cited_sources: Annotation<Array<{ chunk_id: string; source_url: string; title: string }>>({
    reducer: (current, update) => [...current, ...update],
    default: () => [],
  }),
});

export type AtheneStateType = typeof AtheneState.State;