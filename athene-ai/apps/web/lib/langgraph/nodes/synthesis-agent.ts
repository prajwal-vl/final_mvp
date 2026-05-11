import Anthropic from "@anthropic-ai/sdk";
import type { AtheneState } from "../state";

const SYNTHESIS_SYSTEM = `You are the Athene AI synthesis agent. Your job is to produce a clear, cited answer from the retrieved context.

Rules:
- Use citations from the sources provided (format: [Title])
- If the retrieved context is empty or unhelpful, say you couldn't find relevant information
- NEVER make up facts. Only use what is in the retrieved context.
- Keep the answer concise and well-structured
- For cross-dept queries, note which departments were accessed`;

export async function synthesisAgent(state: AtheneState): Promise<Partial<AtheneState>> {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const msgs = state.messages;
  const lastUserMsg = msgs[msgs.length - 1];
  const query = lastUserMsg?.content as string || "";

  const ctxLines: string[] = [];
  for (const r of state.retrieved_context) {
    ctxLines.push(`[${r.title}] ${r.content}`);
  }
  const ctxText = ctxLines.join("\n\n");
  const citationNote = state.is_cross_dept_query
    ? "\nNote: This answer used data from departments outside your own. Access has been logged."
    : "";

  const response = await client.messages.create({
    model: state.complexity === "complex" ? "claude-opus-4-6" : "claude-sonnet-4-6",
    max_tokens: 1024,
    system: SYNTHESIS_SYSTEM,
    messages: [
      {
        role: "user",
        content: `Query: ${query}\n\nRetrieved context:\n${ctxText}${citationNote}`,
      },
    ],
  });

  const answer =
    response.content[0].type === "text" ? response.content[0].text : "No answer generated.";

  return {
    final_answer: answer,
    run_status: "complete",
    active_agent: "synthesis_agent",
  };
}
