import Anthropic from "@anthropic-ai/sdk";
import type { AtheneStateType } from "../state";

function extractTextFromContent(
  content: Anthropic.MessageContentBlock[]
): string {
  return content
    .filter((block) => block.type === "text")
    .map((block) => (block.type === "text" ? block.text : ""))
    .join("\n");
}

const SUPERVISOR_SYSTEM = `You are the Athene AI supervisor. Your job is to classify the user's query and route it to the correct specialist agent.

CLASSIFICATION RULES:
- If the user asks about documents, policies, specifications, technical knowledge → ROUTE TO: retrieval_agent
- If the user asks about cross-departmental analysis, data from multiple depts → ROUTE TO: cross_dept_agent (admin or bi_analyst only)
- If the user asks about email, wants to read/draft/send → ROUTE TO: email_agent
- If the user asks about calendar, scheduling, meetings → ROUTE TO: calendar_agent
- If the user asks for a report, summary, or multi-source synthesis → ROUTE TO: report_agent
- If the user asks to index or sync documents → ROUTE TO: data_index_agent (admin only)
- If the user just wants an answer and no other agent fits → ROUTE TO: synthesis_agent

Respond ONLY with a JSON object:
{
  "agent": "retrieval_agent|cross_dept_agent|email_agent|calendar_agent|report_agent|data_index_agent|synthesis_agent",
  "complexity": "simple|medium|complex",
  "reasoning": "why you chose this route"
}`;

export async function supervisorNode(
  state: AtheneStateType
): Promise<Partial<AtheneStateType>> {
  const msgs = state.messages;
  const lastUserMsg = msgs[msgs.length - 1];

  // Strip non-text content blocks — haiku doesn't support images
  let userText = "";
  if (lastUserMsg && Array.isArray((lastUserMsg.content as unknown[]))) {
    userText = extractTextFromContent(lastUserMsg.content as unknown as Anthropic.MessageContentBlock[]);
  } else {
    userText = (lastUserMsg?.content as string) || "";
  }

  if (!userText.trim()) {
    return {
      active_agent: "synthesis_agent",
      complexity: "simple",
      is_cross_dept_query: false,
      run_status: "complete",
      final_answer: "I can only process text messages. Please type your question instead of uploading an image.",
    };
  }

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || "" });
  const response = await client.messages.create({
    model: "claude-haiku-4-5",
    max_tokens: 200,
    system: SUPERVISOR_SYSTEM,
    messages: [{ role: "user", content: userText }],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "{}";
  let parsed: { agent: string; complexity: string };
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = { agent: "synthesis_agent", complexity: "simple" };
  }

  const isCrossDept = parsed.agent === "cross_dept_agent";
  if (isCrossDept && state.user_role !== "admin" && state.user_role !== "bi_analyst") {
    return {
      active_agent: "synthesis_agent",
      complexity: "simple",
      is_cross_dept_query: false,
      run_status: "complete",
      final_answer: "Cross-department queries require admin or bi_analyst access.",
    };
  }

  return {
    active_agent: parsed.agent,
    complexity: parsed.complexity,
    is_cross_dept_query: isCrossDept,
    task_type: parsed.agent,
    run_status: "running",
  };
}